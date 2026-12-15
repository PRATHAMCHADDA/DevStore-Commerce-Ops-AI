import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Product, Order, BrandConfig } from '../models/index.js';
import { parseSpreadsheetFile, upsertInventoryRows } from './excelService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CATEGORY_DEFAULT_IMAGES = {
  footwear: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=800',
  apparel: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&q=80&w=800',
  accessories: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&q=80&w=800',
  equipment: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&q=80&w=800'
};

const findMatchingProduct = (products, queryText) => {
  const q = queryText.toLowerCase().trim();
  if (!q) return null;

  // 1. Exact SKU match
  const bySku = products.find(p => p.sku && p.sku.toLowerCase() === q);
  if (bySku) return bySku;

  // 2. Exact name match
  const byExactName = products.find(p => p.name.toLowerCase() === q);
  if (byExactName) return byExactName;

  // 3. SKU contained in query
  const bySkuInQuery = products.find(p => p.sku && q.includes(p.sku.toLowerCase()));
  if (bySkuInQuery) return bySkuInQuery;

  // 4. Product name contains query or query contains product name
  const byPartial = products.find(p =>
    p.name.toLowerCase().includes(q) || q.includes(p.name.toLowerCase())
  );
  if (byPartial) return byPartial;

  // 5. Token overlap scoring
  const qTokens = q.split(/\s+/).filter(t => t.length > 2);
  let bestMatch = null;
  let bestScore = 0;
  for (const p of products) {
    const pName = p.name.toLowerCase();
    const score = qTokens.reduce((acc, tok) => acc + (pName.includes(tok) ? 1 : 0), 0);
    if (score > bestScore && score >= Math.min(2, qTokens.length)) {
      bestScore = score;
      bestMatch = p;
    }
  }
  return bestMatch;
};

const buildDashboardPayload = async (promptLower) => {
  const products = await Product.find();
  const orders = await Order.find();
  const brandConfig = await BrandConfig.findOne();
  const threshold = brandConfig?.lowStockThreshold || 15;

  const totalProducts = products.length;
  const totalStockUnits = products.reduce((s, p) => s + Number(p.stock || 0), 0);
  const inventoryValuation = products.reduce((s, p) => s + Number(p.price || 0) * Number(p.stock || 0), 0);
  const totalSold = products.reduce((s, p) => s + Number(p.sold || 0), 0);
  const totalRevenue = products.reduce((s, p) => s + Number(p.revenue ?? (p.price * (p.sold || 0))), 0);
  const lowStockItems = products
    .filter(p => Number(p.stock || 0) <= threshold)
    .sort((a, b) => a.stock - b.stock);

  const categoryMap = {};
  for (const p of products) {
    const cat = p.category || 'Uncategorized';
    if (!categoryMap[cat]) {
      categoryMap[cat] = { category: cat, revenue: 0, stock: 0, sold: 0, skuCount: 0 };
    }
    categoryMap[cat].revenue += Number(p.revenue ?? (p.price * (p.sold || 0)));
    categoryMap[cat].stock += Number(p.stock || 0);
    categoryMap[cat].sold += Number(p.sold || 0);
    categoryMap[cat].skuCount += 1;
  }

  const revenueByCategory = Object.values(categoryMap).sort((a, b) => b.revenue - a.revenue);
  const topProducts = [...products]
    .map(p => ({
      name: p.name.length > 22 ? p.name.slice(0, 22) + '…' : p.name,
      fullName: p.name,
      sku: p.sku,
      sold: Number(p.sold || 0),
      stock: Number(p.stock || 0),
      revenue: Number(p.revenue ?? (p.price * (p.sold || 0)))
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  let chartType = 'full_dashboard';
  if (promptLower.includes('category') && promptLower.includes('revenue')) {
    chartType = 'category_revenue';
  } else if (promptLower.includes('low stock')) {
    chartType = 'low_stock';
  }

  return {
    intent: 'DASHBOARD',
    action: 'RENDER_DASHBOARD',
    chartType,
    summary: `Generated live ${brandConfig?.brandName || 'Nike D2C'} analytics dashboard across ${totalProducts} SKUs ($${totalRevenue.toLocaleString()} total revenue, ${lowStockItems.length} low-stock alerts).`,
    kpis: {
      totalProducts,
      totalStockUnits,
      inventoryValuation: Number(inventoryValuation.toFixed(2)),
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalSold,
      lowStockCount: lowStockItems.length,
      ordersCount: orders.length
    },
    charts: {
      revenueByCategory,
      lowStockItems: lowStockItems.map(p => ({
        sku: p.sku,
        name: p.name,
        category: p.category,
        stock: p.stock,
        price: p.price
      })),
      topProducts
    }
  };
};

// Optional LLM normalization fallback when LLM_API_KEY is configured
const tryOptionalLlmParse = async (prompt) => {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey || apiKey === 'your_optional_openai_or_gemini_key') return null;

  try {
    // Attempt OpenAI-compatible JSON intent extraction if user supplied an OpenAI key
    if (apiKey.startsWith('sk-')) {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Extract inventory command intent as JSON: { "intent": "CREATE|READ|UPDATE|DELETE|UPLOAD|DOWNLOAD|DASHBOARD", "name": string?, "sku": string?, "price": number?, "stock": number?, "category": string?, "brand": string?, "threshold": number? }.'
            },
            { role: 'user', content: prompt }
          ]
        }),
        signal: AbortSignal.timeout(4000)
      });
      if (!resp.ok) return null;
      const json = await resp.json();
      const text = json?.choices?.[0]?.message?.content;
      return text ? JSON.parse(text) : null;
    }
  } catch (err) {
    // Gracefully fall back to deterministic parser
    return null;
  }
  return null;
};

const classifyIntentDeterministic = (prompt) => {
  const lower = prompt.toLowerCase().trim();

  if (
    (lower.includes('download') || lower.includes('export')) &&
    (lower.includes('excel') || lower.includes('xlsx') || lower.includes('csv') || lower.includes('inventory') || lower.includes('sales') || lower.includes('report'))
  ) {
    return 'DOWNLOAD';
  }

  if (
    (lower.includes('upload') || lower.includes('import') || lower.includes('load sample') || lower.includes('load inventory')) &&
    (lower.includes('inventory') || lower.includes('excel') || lower.includes('csv') || lower.includes('sample') || lower.includes('file') || lower.includes('sheet'))
  ) {
    return 'UPLOAD';
  }

  if (
    lower.includes('dashboard') ||
    lower.includes('chart') ||
    lower.includes('graph') ||
    lower.includes('revenue by category') ||
    lower.includes('sales summary') ||
    lower.includes('top selling') ||
    lower.includes('analytics') ||
    lower.includes('kpi') ||
    lower.includes('breakdown')
  ) {
    return 'DASHBOARD';
  }

  if (/^(add|create|new|insert)\b/i.test(lower)) {
    return 'CREATE';
  }

  if (/^(update|set|change|modify|adjust|restock|increase|decrease)\b/i.test(lower)) {
    return 'UPDATE';
  }

  if (/^(delete|remove|drop)\b/i.test(lower)) {
    return 'DELETE';
  }

  return 'READ';
};

export const executeInventoryPrompt = async (prompt, actor) => {
  if (!prompt || !prompt.trim()) {
    const err = new Error('Prompt text is required.');
    err.status = 400;
    throw err;
  }

  const trimmed = prompt.trim();
  const lower = trimmed.toLowerCase();
  const llmHint = await tryOptionalLlmParse(trimmed);
  const intent = llmHint?.intent || classifyIntentDeterministic(trimmed);

  const actorRole = actor?.role || 'analyst';
  const isReadOnly = actorRole === 'analyst' || actorRole === 'agent_viewer';

  if (isReadOnly && ['CREATE', 'UPDATE', 'DELETE', 'UPLOAD'].includes(intent)) {
    const err = new Error(
      actorRole === 'analyst'
        ? '403 Forbidden: Analyst role has read-only permissions'
        : '403 Forbidden: agent_viewer role has read-only permissions'
    );
    err.status = 403;
    throw err;
  }

  // 1. DASHBOARD
  if (intent === 'DASHBOARD') {
    return buildDashboardPayload(lower);
  }

  // 2. DOWNLOAD
  if (intent === 'DOWNLOAD') {
    return {
      intent: 'DOWNLOAD',
      action: 'DOWNLOAD_EXCEL',
      downloadUrl: '/api/inventory/download-excel',
      summary: 'Prepared live inventory & sales Excel report (.xlsx) for immediate download.'
    };
  }

  // 3. UPLOAD
  if (intent === 'UPLOAD') {
    const wantsSample =
      lower.includes('sample') ||
      lower.includes('demo') ||
      lower.includes('load') ||
      lower.includes('seed');

    if (wantsSample) {
      const sampleXlsxPath = path.resolve(__dirname, '../../../sample-data/sample_inventory.xlsx');
      const altXlsxPath = path.resolve(__dirname, '../../sample-data/sample_inventory.xlsx');
      const sampleCsvPath = path.resolve(__dirname, '../../../sample-data/sample_inventory.csv');
      const targetPath = [sampleXlsxPath, altXlsxPath, sampleCsvPath].find(p => fs.existsSync(p));

      if (!targetPath) {
        return {
          intent: 'UPLOAD',
          action: 'OPEN_UPLOAD_MODAL',
          summary: 'Sample spreadsheet not found on disk; opening manual Excel/CSV upload modal instead.'
        };
      }

      const rows = parseSpreadsheetFile(targetPath);
      const summary = await upsertInventoryRows(rows);
      return {
        intent: 'UPLOAD',
        action: 'IMPORTED_SAMPLE',
        filename: path.basename(targetPath),
        summary: `Imported ${path.basename(targetPath)}: ${summary.insertedCount} new items added, ${summary.updatedCount} existing items updated.`,
        ...summary
      };
    }

    return {
      intent: 'UPLOAD',
      action: 'OPEN_UPLOAD_MODAL',
      summary: 'Opening Excel/CSV inventory upload dialog.'
    };
  }

  // 4. CREATE
  if (intent === 'CREATE') {
    const priceMatch = trimmed.match(/(?:price|cost|\$)\s*[:=]?\s*\$?(\d+(?:\.\d+)?)/i);
    const stockMatch = trimmed.match(/(?:stock|qty|quantity|units)\s*[:=]?\s*(\d+)/i);
    const catMatch = trimmed.match(/(?:category|cat|in)\s*[:=]?\s*([A-Za-z0-9 &_-]+?)(?=\s+(?:price|stock|qty|brand|sku|sold|$))/i)
      || trimmed.match(/(?:category|cat)\s*[:=]?\s*([A-Za-z0-9 &_-]+)$/i);
    const brandMatch = trimmed.match(/(?:brand)\s*[:=]?\s*([A-Za-z0-9 &_-]+?)(?=\s+(?:price|stock|qty|category|sku|sold|$))/i);
    const skuMatch = trimmed.match(/(?:sku)\s*[:=]?\s*([A-Za-z0-9_-]+)/i);

    let namePart = trimmed
      .replace(/^(?:add|create|new|insert)\s+(?:product|item)?\s*/i, '')
      .replace(/\s+(?:price|cost|\$|stock|qty|quantity|units|category|cat|brand|sku|sold)\b[\s\S]*$/i, '')
      .trim();

    if (!namePart && llmHint?.name) namePart = llmHint.name;
    if (!namePart) {
      const err = new Error('Could not determine product name. Example: "Add product Nike Air Zoom Pegasus price 140 stock 30 category Footwear"');
      err.status = 400;
      throw err;
    }

    const brandConfig = await BrandConfig.findOne();
    const category = (catMatch?.[1] || llmHint?.category || 'Footwear').trim();
    const brand = (brandMatch?.[1] || llmHint?.brand || (namePart.toLowerCase().includes('jordan') ? 'Jordan' : (brandConfig?.brandName?.split(' ')[0] || 'Nike'))).trim();
    const price = parseFloat(priceMatch?.[1] ?? llmHint?.price ?? 99);
    const stock = parseInt(stockMatch?.[1] ?? llmHint?.stock ?? 20, 10);
    const sku = (skuMatch?.[1] || llmHint?.sku || `NK-${category.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`).toUpperCase();
    const slug = namePart.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const imgKey = Object.keys(CATEGORY_DEFAULT_IMAGES).find(k => category.toLowerCase().includes(k)) || 'footwear';

    const existing = await Product.findOne({ slug });
    if (existing) {
      const updated = await Product.findByIdAndUpdate(
        existing._id,
        { $set: { price, discountedPrice: price, stock, category, brand } },
        { new: true }
      );
      return {
        intent: 'CREATE',
        action: 'PRODUCT_UPDATED',
        product: updated,
        summary: `Product "${updated.name}" already existed and was updated (Price: $${updated.price}, Stock: ${updated.stock}).`
      };
    }

    const created = await Product.create({
      sku,
      name: namePart,
      slug,
      category,
      brand,
      price,
      discountedPrice: price,
      stock,
      sold: 0,
      revenue: 0,
      description: `${brand} ${namePart} — added via AI Prompt Studio.`,
      images: [CATEGORY_DEFAULT_IMAGES[imgKey]],
      ratings: 4.8,
      reviewsCount: 0,
      isFeatured: false
    });

    return {
      intent: 'CREATE',
      action: 'PRODUCT_CREATED',
      product: created,
      summary: `Created "${created.name}" (SKU: ${created.sku}, Category: ${created.category}, Price: $${created.price}, Stock: ${created.stock}).`
    };
  }

  // 5. UPDATE
  if (intent === 'UPDATE') {
    const products = await Product.find();
    const isPriceUpdate = lower.includes('price') || lower.includes('$');
    const isIncrease = lower.includes('increase') || lower.includes('add ') || lower.includes('by ');
    const isDecrease = lower.includes('decrease') || lower.includes('reduce ');

    const valueMatch = trimmed.match(/(?:to|by|=)\s*\$?(\d+(?:\.\d+)?)\s*$/i)
      || trimmed.match(/\$?(\d+(?:\.\d+)?)\s*$/);

    if (!valueMatch) {
      const err = new Error('Could not parse target numeric value. Example: "Update stock of Nike Air Max 270 to 60"');
      err.status = 400;
      throw err;
    }

    const targetValue = parseFloat(valueMatch[1]);

    // Extract product name/SKU between field/of and to/by
    let targetQuery = trimmed
      .replace(/^(?:update|set|change|modify|adjust|restock|increase|decrease)\s+/i, '')
      .replace(/^(?:the\s+)?(?:stock|inventory|quantity|qty|price)\s+(?:of|for)\s+/i, '')
      .replace(/\s+(?:stock|inventory|quantity|qty|price)?\s*(?:to|by|=)\s*\$?\d+(?:\.\d+)?\s*$/i, '')
      .trim();

    const matched = findMatchingProduct(products, targetQuery) || findMatchingProduct(products, trimmed);
    if (!matched) {
      const err = new Error(`No matching product found for "${targetQuery || trimmed}".`);
      err.status = 404;
      throw err;
    }

    const before = { price: matched.price, stock: matched.stock };
    const updates = {};
    if (isPriceUpdate) {
      updates.price = targetValue;
      updates.discountedPrice = targetValue;
      updates.revenue = targetValue * Number(matched.sold || 0);
    } else {
      let nextStock = parseInt(targetValue, 10);
      if (isIncrease && lower.includes(' by ')) {
        nextStock = Number(matched.stock || 0) + parseInt(targetValue, 10);
      } else if (isDecrease && lower.includes(' by ')) {
        nextStock = Math.max(0, Number(matched.stock || 0) - parseInt(targetValue, 10));
      }
      updates.stock = nextStock;
    }

    const updated = await Product.findByIdAndUpdate(matched._id, { $set: updates }, { new: true });
    return {
      intent: 'UPDATE',
      action: 'PRODUCT_UPDATED',
      product: updated,
      before,
      after: { price: updated.price, stock: updated.stock },
      summary: isPriceUpdate
        ? `Updated price of "${updated.name}" (${updated.sku}) from $${before.price} to $${updated.price}.`
        : `Updated stock of "${updated.name}" (${updated.sku}) from ${before.stock} to ${updated.stock} units.`
    };
  }

  // 6. DELETE
  if (intent === 'DELETE') {
    const products = await Product.find();
    const targetQuery = trimmed
      .replace(/^(?:delete|remove|drop)\s+(?:product|item|sku)?\s*/i, '')
      .trim();

    const matched = findMatchingProduct(products, targetQuery);
    if (!matched) {
      const err = new Error(`No matching product found to delete for "${targetQuery}".`);
      err.status = 404;
      throw err;
    }

    await Product.findByIdAndDelete(matched._id);
    return {
      intent: 'DELETE',
      action: 'PRODUCT_DELETED',
      deletedProduct: matched,
      summary: `Deleted product "${matched.name}" (SKU: ${matched.sku}).`
    };
  }

  // 7. READ / QUERY
  const allProducts = await Product.find();
  let filtered = allProducts;

  const lowMatch = lower.match(/(?:under|below|less than|<=|<)\s*(\d+)/i);
  if (lower.includes('low stock') || lowMatch) {
    const threshold = lowMatch ? parseInt(lowMatch[1], 10) : 15;
    filtered = filtered.filter(p => Number(p.stock || 0) <= threshold);
    return {
      intent: 'READ',
      action: 'SHOW_TABLE',
      count: filtered.length,
      products: filtered,
      summary: `Found ${filtered.length} low-stock product(s) with stock ≤ ${threshold} units.`
    };
  }

  const knownCategories = [...new Set(allProducts.map(p => p.category).filter(Boolean))];
  const matchedCat = knownCategories.find(c => lower.includes(c.toLowerCase()));
  if (matchedCat) {
    filtered = filtered.filter(p => (p.category || '').toLowerCase() === matchedCat.toLowerCase());
    return {
      intent: 'READ',
      action: 'SHOW_TABLE',
      count: filtered.length,
      products: filtered,
      summary: `Showing ${filtered.length} product(s) in category "${matchedCat}".`
    };
  }

  const searchTerms = trimmed
    .replace(/^(?:show|list|find|get|search|view|check|all|products|items|inventory)\s+/gi, '')
    .trim();

  if (searchTerms && !['all', 'products', 'inventory', 'items', 'catalog'].includes(searchTerms.toLowerCase())) {
    const q = searchTerms.toLowerCase();
    const searched = filtered.filter(p =>
      p.name.toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q) ||
      (p.brand || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q)
    );
    if (searched.length > 0) filtered = searched;
  }

  return {
    intent: 'READ',
    action: 'SHOW_TABLE',
    count: filtered.length,
    products: filtered,
    summary: `Retrieved ${filtered.length} inventory item(s).`
  };
};
