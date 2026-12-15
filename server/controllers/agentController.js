import { Agent, Product, Order, BrandConfig } from '../models/index.js';
import { generateAgentToken } from '../utils/jwt.js';

export const agentLogin = async (req, res, next) => {
  try {
    const { agentId, apiKey } = req.body;
    if (!agentId || !apiKey) {
      return res.status(400).json({ message: 'Both agentId and apiKey are required.' });
    }

    const agent = await Agent.findOne({ agentId: agentId.trim(), active: true });
    if (!agent || agent.apiKey !== apiKey.trim()) {
      return res.status(401).json({ message: 'Invalid agentId or apiKey.' });
    }

    const token = generateAgentToken(agent);

    res.status(200).json({
      message: `Agent "${agent.agentId}" authenticated.`,
      token,
      accessToken: token,
      agent: {
        agentId: agent.agentId,
        name: agent.name,
        role: agent.role,
        permissions: agent.permissions
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getAgentManifest = async (req, res, next) => {
  try {
    const brandConfig = await BrandConfig.findOne();
    const productsCount = await Product.countDocuments();

    res.status(200).json({
      schemaVersion: '2026.1',
      system: 'DevStore Agentic D2C Inventory Engine',
      brand: {
        name: brandConfig?.brandName || 'Nike D2C',
        storeUrl: brandConfig?.storeUrl || 'https://www.nike.com',
        lowStockThreshold: brandConfig?.lowStockThreshold || 15,
        catalogSize: productsCount
      },
      authentication: {
        methods: ['x-agent-api-key header', 'Authorization: Bearer <scoped_jwt>'],
        loginEndpoint: '/api/agent/login',
        roles: {
          agent_operator: ['read', 'write', 'prompt_execute'],
          agent_viewer: ['read']
        }
      },
      endpoints: [
        {
          method: 'POST',
          path: '/api/agent/login',
          authRequired: false,
          description: 'Exchange agentId + apiKey for a scoped agent JWT',
          bodySchema: { agentId: 'string', apiKey: 'string' }
        },
        {
          method: 'GET',
          path: '/api/agent/manifest',
          authRequired: false,
          description: 'Machine-readable capability & schema manifest'
        },
        {
          method: 'GET',
          path: '/api/agent/catalog',
          authRequired: true,
          roles: ['agent_operator', 'agent_viewer'],
          queryParams: ['category', 'search'],
          description: 'Structured JSON product catalog with SKUs, pricing, and stock'
        },
        {
          method: 'GET',
          path: '/api/agent/inventory',
          authRequired: true,
          roles: ['agent_operator', 'agent_viewer'],
          description: 'Live inventory valuation, low-stock alerts, and category breakdown'
        },
        {
          method: 'GET',
          path: '/api/agent/sales',
          authRequired: true,
          roles: ['agent_operator', 'agent_viewer'],
          description: 'Structured order and sales revenue metrics'
        },
        {
          method: 'POST',
          path: '/api/agent/inventory/update',
          authRequired: true,
          roles: ['agent_operator'],
          description: 'Update stock or price by sku, productId, or name (403 for agent_viewer)',
          bodySchema: { sku: 'string?', productId: 'string?', name: 'string?', stock: 'number?', price: 'number?' }
        },
        {
          method: 'POST',
          path: '/api/agent/products',
          authRequired: true,
          roles: ['agent_operator'],
          description: 'Create a new D2C SKU in the catalog (403 for agent_viewer)',
          bodySchema: { name: 'string', price: 'number', stock: 'number', category: 'string', brand: 'string?', sku: 'string?' }
        },
        {
          method: 'POST',
          path: '/api/prompt/execute',
          authRequired: true,
          roles: ['agent_operator', 'agent_viewer (read/dashboard only)'],
          description: 'Execute natural-language inventory command or dashboard query'
        }
      ]
    });
  } catch (error) {
    next(error);
  }
};

export const getAgentCatalog = async (req, res, next) => {
  try {
    const { category, search } = req.query;
    const brandConfig = await BrandConfig.findOne();
    const threshold = brandConfig?.lowStockThreshold || 15;
    let products = await Product.find();

    if (category) {
      products = products.filter(p => (p.category || '').toLowerCase() === category.toLowerCase());
    }
    if (search) {
      const q = search.toLowerCase();
      products = products.filter(p =>
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q)
      );
    }

    res.status(200).json({
      brand: brandConfig?.brandName || 'Nike D2C',
      storeUrl: brandConfig?.storeUrl || 'https://www.nike.com',
      requestedBy: req.agent.agentId,
      role: req.agent.role,
      totalProducts: products.length,
      products: products.map(p => ({
        id: p._id,
        sku: p.sku,
        name: p.name,
        brand: p.brand,
        category: p.category,
        price: Number(p.price || 0),
        stock: Number(p.stock || 0),
        sold: Number(p.sold || 0),
        revenue: Number(p.revenue ?? (p.price * (p.sold || 0))),
        status: Number(p.stock || 0) <= threshold ? 'LOW_STOCK' : 'IN_STOCK'
      }))
    });
  } catch (error) {
    next(error);
  }
};

export const getAgentInventory = async (req, res, next) => {
  try {
    const products = await Product.find();
    const brandConfig = await BrandConfig.findOne();
    const lowStockThreshold = brandConfig?.lowStockThreshold || 15;

    const totalUnitsInStock = products.reduce((sum, p) => sum + Number(p.stock || 0), 0);
    const totalInventoryValuation = products.reduce(
      (sum, p) => sum + Number(p.price || 0) * Number(p.stock || 0),
      0
    );
    const lowStockItems = products
      .filter(p => Number(p.stock || 0) <= lowStockThreshold)
      .map(p => ({
        id: p._id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        stock: Number(p.stock || 0),
        price: Number(p.price || 0)
      }));

    const categoryBreakdown = {};
    for (const p of products) {
      const cat = p.category || 'Uncategorized';
      if (!categoryBreakdown[cat]) {
        categoryBreakdown[cat] = { skus: 0, totalStock: 0, valuation: 0 };
      }
      categoryBreakdown[cat].skus += 1;
      categoryBreakdown[cat].totalStock += Number(p.stock || 0);
      categoryBreakdown[cat].valuation += Number(p.price || 0) * Number(p.stock || 0);
    }

    res.status(200).json({
      brand: brandConfig?.brandName || 'Nike D2C',
      requestedBy: req.agent.agentId,
      role: req.agent.role,
      totalSkus: products.length,
      totalUnitsInStock,
      totalInventoryValuation: Number(totalInventoryValuation.toFixed(2)),
      lowStockThreshold,
      lowStockCount: lowStockItems.length,
      lowStockItems,
      categoryBreakdown
    });
  } catch (error) {
    next(error);
  }
};

export const getAgentSales = async (req, res, next) => {
  try {
    const orders = await Order.find();
    const products = await Product.find();

    const paidOrders = orders.filter(o => o.paymentStatus === 'paid');
    const orderRevenue = paidOrders.reduce((s, o) => s + Number(o.prices?.grandTotal || 0), 0);
    const catalogRevenue = products.reduce((s, p) => s + Number(p.revenue ?? (p.price * (p.sold || 0))), 0);
    const totalUnitsSold = products.reduce((s, p) => s + Number(p.sold || 0), 0);

    const topSellingProducts = [...products]
      .map(p => ({
        sku: p.sku,
        name: p.name,
        category: p.category,
        sold: Number(p.sold || 0),
        revenue: Number(p.revenue ?? (p.price * (p.sold || 0)))
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    res.status(200).json({
      requestedBy: req.agent.agentId,
      role: req.agent.role,
      totalOrders: orders.length,
      paidOrders: paidOrders.length,
      totalUnitsSold,
      catalogRevenue: Number(catalogRevenue.toFixed(2)),
      recentOrdersRevenue: Number(orderRevenue.toFixed(2)),
      topSellingProducts,
      recentOrders: orders.slice(0, 10).map(o => ({
        orderId: o.orderId,
        customerName: o.customerName || o.userId,
        grandTotal: Number(o.prices?.grandTotal || 0),
        paymentStatus: o.paymentStatus,
        deliveryStatus: o.deliveryStatus,
        createdAt: o.createdAt
      }))
    });
  } catch (error) {
    next(error);
  }
};

export const agentUpdateInventory = async (req, res, next) => {
  try {
    const { productId, sku, name, stock, price, deltaStock } = req.body;
    const products = await Product.find();

    let target = null;
    if (productId) {
      target = products.find(p => p._id === productId);
    } else if (sku) {
      target = products.find(p => p.sku && p.sku.toLowerCase() === sku.toLowerCase().trim());
    } else if (name) {
      const q = name.toLowerCase().trim();
      target = products.find(p => p.name.toLowerCase() === q) ||
        products.find(p => p.name.toLowerCase().includes(q));
    }

    if (!target) {
      return res.status(404).json({
        message: 'Target product not found. Provide valid sku, productId, or name.'
      });
    }

    const updates = {};
    if (stock !== undefined && stock !== null && stock !== '') {
      updates.stock = Math.max(0, parseInt(stock, 10));
    } else if (deltaStock !== undefined && deltaStock !== null) {
      updates.stock = Math.max(0, Number(target.stock || 0) + parseInt(deltaStock, 10));
    }

    if (price !== undefined && price !== null && price !== '') {
      const parsedPrice = parseFloat(price);
      updates.price = parsedPrice;
      updates.discountedPrice = parsedPrice;
      updates.revenue = parsedPrice * Number(target.sold || 0);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'Provide stock, deltaStock, or price to update.' });
    }

    const updated = await Product.findByIdAndUpdate(target._id, { $set: updates }, { new: true });

    res.status(200).json({
      message: `Inventory updated by ${req.agent.agentId}.`,
      updatedBy: req.agent.agentId,
      product: {
        id: updated._id,
        sku: updated.sku,
        name: updated.name,
        price: updated.price,
        stock: updated.stock,
        sold: updated.sold,
        revenue: updated.revenue
      }
    });
  } catch (error) {
    next(error);
  }
};

export const agentCreateProduct = async (req, res, next) => {
  try {
    const { sku, name, price, stock = 20, category = 'Footwear', brand = 'Nike', description } = req.body;
    if (!name || price === undefined) {
      return res.status(400).json({ message: 'Product name and price are required.' });
    }

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const parsedPrice = parseFloat(price);
    const parsedStock = parseInt(stock, 10) || 0;
    const computedSku = (sku || `NK-${category.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`).toUpperCase();

    const created = await Product.create({
      sku: computedSku,
      name: name.trim(),
      slug,
      category,
      brand,
      price: parsedPrice,
      discountedPrice: parsedPrice,
      stock: parsedStock,
      sold: 0,
      revenue: 0,
      description: description || `${brand} ${name} (${category})`,
      images: ['https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=800'],
      ratings: 4.8,
      reviewsCount: 0,
      isFeatured: false
    });

    res.status(201).json({
      message: `Product created by ${req.agent.agentId}.`,
      createdBy: req.agent.agentId,
      product: created
    });
  } catch (error) {
    next(error);
  }
};
