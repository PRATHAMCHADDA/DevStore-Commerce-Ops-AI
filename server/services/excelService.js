import * as XLSX from 'xlsx';
import fs from 'fs';
import { Product, Category, Brand, Order } from '../models/index.js';

const DEFAULT_IMAGES_BY_CATEGORY = {
  footwear: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=800',
  apparel: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&q=80&w=800',
  accessories: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&q=80&w=800',
  equipment: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&q=80&w=800'
};

const pickFallbackImage = (category = '') => {
  const key = category.toLowerCase();
  for (const [k, url] of Object.entries(DEFAULT_IMAGES_BY_CATEGORY)) {
    if (key.includes(k)) return url;
  }
  return DEFAULT_IMAGES_BY_CATEGORY.footwear;
};

const normalizeRow = (rawRow, defaultBrand = 'Nike') => {
  const normalized = {};
  for (const [key, val] of Object.entries(rawRow)) {
    normalized[key.toString().trim().toLowerCase().replace(/\s+/g, '_')] = val;
  }

  const name = (normalized.name || normalized.product_name || normalized.title || '').toString().trim();
  const sku = (normalized.sku || normalized.product_sku || normalized.code || '').toString().trim().toUpperCase();
  const category = (normalized.category || normalized.type || 'Footwear').toString().trim();
  const brand = (normalized.brand || defaultBrand || 'Nike').toString().trim();
  const price = parseFloat(normalized.price ?? normalized.unit_price ?? 0) || 0;
  const stock = parseInt(normalized.stock ?? normalized.qty ?? normalized.quantity ?? 0, 10) || 0;
  const sold = parseInt(normalized.sold ?? normalized.units_sold ?? 0, 10) || 0;
  const revenue = normalized.revenue !== undefined && normalized.revenue !== ''
    ? parseFloat(normalized.revenue) || (price * sold)
    : price * sold;
  const description = (normalized.description || `${brand} ${name} (${category})`).toString().trim();

  return {
    sku,
    name,
    category,
    brand,
    price,
    stock,
    sold,
    revenue,
    description
  };
};

export const parseSpreadsheetBuffer = (buffer) => {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const worksheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json(worksheet, { defval: '' });
};

export const parseSpreadsheetFile = (filePath) => {
  const buffer = fs.readFileSync(filePath);
  return parseSpreadsheetBuffer(buffer);
};

export const upsertInventoryRows = async (rawRows, { defaultBrand = 'Nike', replaceExisting = false } = {}) => {
  const normalizedRows = rawRows
    .map(r => normalizeRow(r, defaultBrand))
    .filter(r => r.name);

  if (normalizedRows.length === 0) {
    return { insertedCount: 0, updatedCount: 0, totalProcessed: 0, products: [] };
  }

  if (replaceExisting && typeof Product.replaceAll === 'function') {
    await Product.replaceAll([]);
  }

  const existingProducts = await Product.find();
  let insertedCount = 0;
  let updatedCount = 0;
  const affectedProducts = [];

  for (const row of normalizedRows) {
    const slug = row.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const generatedSku = row.sku || `NK-${row.category.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const match = existingProducts.find(p =>
      (row.sku && p.sku && p.sku.toLowerCase() === row.sku.toLowerCase()) ||
      (p.slug && p.slug === slug) ||
      (p.name && p.name.toLowerCase() === row.name.toLowerCase())
    );

    if (match) {
      const updated = await Product.findByIdAndUpdate(
        match._id,
        {
          $set: {
            sku: row.sku || match.sku || generatedSku,
            name: row.name,
            category: row.category || match.category,
            brand: row.brand || match.brand,
            price: row.price || match.price,
            discountedPrice: row.price || match.discountedPrice,
            stock: row.stock,
            sold: row.sold || match.sold || 0,
            revenue: (row.price || match.price) * (row.sold || match.sold || 0),
            description: row.description || match.description
          }
        },
        { new: true }
      );
      updatedCount++;
      affectedProducts.push(updated);
    } else {
      const created = await Product.create({
        sku: generatedSku,
        name: row.name,
        slug,
        category: row.category,
        brand: row.brand,
        price: row.price,
        discountedPrice: row.price,
        stock: row.stock,
        sold: row.sold,
        revenue: row.revenue,
        description: row.description,
        images: [pickFallbackImage(row.category)],
        ratings: 4.8,
        reviewsCount: 0,
        isFeatured: false,
        isTrending: false
      });
      existingProducts.push(created);
      insertedCount++;
      affectedProducts.push(created);
    }

    // Ensure Category & Brand metadata records exist
    const catSlug = row.category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const existingCat = await Category.findOne({ slug: catSlug });
    if (!existingCat) {
      await Category.create({
        name: row.category,
        slug: catSlug,
        description: `${row.category} collection`,
        image: pickFallbackImage(row.category)
      });
    }

    const brandSlug = row.brand.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const existingBrand = await Brand.findOne({ slug: brandSlug });
    if (!existingBrand) {
      await Brand.create({
        name: row.brand,
        slug: brandSlug,
        description: `${row.brand} D2C Catalog`
      });
    }
  }

  return {
    insertedCount,
    updatedCount,
    totalProcessed: normalizedRows.length,
    products: affectedProducts
  };
};

export const generateInventoryWorkbookBuffer = async () => {
  const products = await Product.find();
  const orders = await Order.find();

  const inventorySheetRows = products.map(p => {
    const sold = Number(p.sold || 0);
    const revenue = Number(p.revenue ?? (p.price * sold));
    const stock = Number(p.stock || 0);
    return {
      SKU: p.sku || p._id?.slice(0, 8)?.toUpperCase(),
      Name: p.name,
      Brand: p.brand,
      Category: p.category,
      Price: Number(p.price || 0),
      Stock: stock,
      Sold: sold,
      Revenue: Number(revenue.toFixed(2)),
      Status: stock <= 15 ? 'LOW_STOCK' : 'IN_STOCK'
    };
  });

  const ordersSheetRows = orders.map(o => ({
    Order_ID: o.orderId,
    Customer: o.customerName || o.userId,
    Items_Count: (o.items || []).reduce((sum, i) => sum + (i.quantity || 1), 0),
    Grand_Total: Number(o.prices?.grandTotal || 0),
    Payment_Status: o.paymentStatus,
    Delivery_Status: o.deliveryStatus,
    Created_At: o.createdAt
  }));

  const workbook = XLSX.utils.book_new();
  const invSheet = XLSX.utils.json_to_sheet(inventorySheetRows);
  const ordSheet = XLSX.utils.json_to_sheet(ordersSheetRows);

  XLSX.utils.book_append_sheet(workbook, invSheet, 'Inventory');
  XLSX.utils.book_append_sheet(workbook, ordSheet, 'Sales_Orders');

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
};
