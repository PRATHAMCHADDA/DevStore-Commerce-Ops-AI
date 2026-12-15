import bcrypt from 'bcryptjs';
import {
  Product,
  Category,
  Brand,
  User,
  Order,
  Agent,
  BrandConfig,
  Revenue
} from '../models/index.js';
import {
  D2C_CATEGORIES,
  D2C_BRANDS,
  D2C_PRODUCTS,
  D2C_AGENTS,
  D2C_BRAND_CONFIG
} from '../utils/jsonDb.js';

const buildSampleOrders = (products) => {
  const bySku = Object.fromEntries(products.map(p => [p.sku, p]));
  const pick = (sku, qty) => {
    const p = bySku[sku] || products[0];
    return {
      productId: p._id,
      sku: p.sku,
      name: p.name,
      image: p.images?.[0] || '',
      quantity: qty,
      price: p.price
    };
  };

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  return [
    {
      orderId: 'NKE-2026-1001',
      userId: 'admin-super-id-001',
      customerName: 'Aarav Sharma',
      items: [pick('NK-FTW-270', 2), pick('NK-APP-TFH', 1)],
      paymentMethod: 'stripe',
      paymentStatus: 'paid',
      deliveryStatus: 'delivered',
      prices: { subtotal: 450, shipping: 0, tax: 36, discount: 0, grandTotal: 486 },
      dates: {
        placed: new Date(now - 5 * dayMs).toISOString(),
        shipped: new Date(now - 4 * dayMs).toISOString(),
        delivered: new Date(now - 2 * dayMs).toISOString()
      },
      createdAt: new Date(now - 5 * dayMs).toISOString()
    },
    {
      orderId: 'NKE-2026-1002',
      userId: 'manager-rbac-id-002',
      customerName: 'Maya Lin',
      items: [pick('NK-FTW-AJ1', 1), pick('NK-ACC-SCK', 3)],
      paymentMethod: 'razorpay',
      paymentStatus: 'paid',
      deliveryStatus: 'shipped',
      prices: { subtotal: 264, shipping: 0, tax: 21.12, discount: 0, grandTotal: 285.12 },
      dates: {
        placed: new Date(now - 3 * dayMs).toISOString(),
        shipped: new Date(now - 2 * dayMs).toISOString()
      },
      createdAt: new Date(now - 3 * dayMs).toISOString()
    },
    {
      orderId: 'NKE-2026-1003',
      userId: 'analyst-rbac-id-003',
      customerName: 'Devon Brooks',
      items: [pick('NK-FTW-VPF', 1), pick('NK-APP-DFT', 2)],
      paymentMethod: 'stripe',
      paymentStatus: 'paid',
      deliveryStatus: 'delivered',
      prices: { subtotal: 330, shipping: 0, tax: 26.4, discount: 20, grandTotal: 336.4 },
      dates: {
        placed: new Date(now - 2 * dayMs).toISOString(),
        shipped: new Date(now - 1 * dayMs).toISOString(),
        delivered: new Date(now - 12 * 60 * 60 * 1000).toISOString()
      },
      createdAt: new Date(now - 2 * dayMs).toISOString()
    },
    {
      orderId: 'NKE-2026-1004',
      userId: 'admin-super-id-001',
      customerName: 'Elena Vance',
      items: [pick('NK-FTW-P41', 2), pick('NK-ACC-DUF', 1)],
      paymentMethod: 'paypal',
      paymentStatus: 'paid',
      deliveryStatus: 'processing',
      prices: { subtotal: 325, shipping: 0, tax: 26, discount: 0, grandTotal: 351 },
      dates: { placed: new Date(now - 6 * 60 * 60 * 1000).toISOString() },
      createdAt: new Date(now - 6 * 60 * 60 * 1000).toISOString()
    },
    {
      orderId: 'NKE-2026-1005',
      userId: 'manager-rbac-id-002',
      customerName: 'Rohan Patel',
      items: [pick('NK-FTW-DNK', 2), pick('NK-APP-JOG', 2)],
      paymentMethod: 'stripe',
      paymentStatus: 'paid',
      deliveryStatus: 'delivered',
      prices: { subtotal: 360, shipping: 0, tax: 28.8, discount: 0, grandTotal: 388.8 },
      dates: {
        placed: new Date(now - 1 * dayMs).toISOString(),
        shipped: new Date(now - 18 * 60 * 60 * 1000).toISOString(),
        delivered: new Date(now - 4 * 60 * 60 * 1000).toISOString()
      },
      createdAt: new Date(now - 1 * dayMs).toISOString()
    }
  ];
};

const ensureRbacUsers = async () => {
  const rbacAccounts = [
    {
      _id: 'admin-super-id-001',
      name: 'Super Admin',
      username: 'admin',
      email: 'admin@devstore.com',
      phone: '9999999999',
      plainPassword: process.env.ADMIN_PASSWORD || 'Admin@123',
      role: 'admin',
      verified: true
    },
    {
      _id: 'manager-rbac-id-002',
      name: 'Inventory Manager',
      username: 'manager',
      email: 'manager@devstore.com',
      phone: '8888888888',
      plainPassword: process.env.MANAGER_PASSWORD || 'Manager@123',
      role: 'manager',
      verified: true
    },
    {
      _id: 'analyst-rbac-id-003',
      name: 'Business Analyst',
      username: 'analyst',
      email: 'analyst@devstore.com',
      phone: '7777777777',
      plainPassword: process.env.ANALYST_PASSWORD || 'Analyst@123',
      role: 'analyst',
      verified: true
    }
  ];

  const salt = await bcrypt.genSalt(10);

  for (const acc of rbacAccounts) {
    const existing = await User.findOne({ email: acc.email });
    const hashedPassword = await bcrypt.hash(acc.plainPassword, salt);

    if (!existing) {
      await User.create({
        _id: acc._id,
        name: acc.name,
        username: acc.username,
        email: acc.email,
        phone: acc.phone,
        password: hashedPassword,
        role: acc.role,
        verified: true,
        loginHistory: []
      });
      console.log(`✅ Seeded RBAC user: ${acc.email} (${acc.role})`);
    } else {
      // Ensure role & assessment demo credentials stay active and valid
      const passwordMatches = await bcrypt.compare(acc.plainPassword, existing.password || '');
      if (existing.role !== acc.role || !passwordMatches) {
        await User.findByIdAndUpdate(existing._id, {
          $set: {
            role: acc.role,
            password: hashedPassword,
            verified: true
          }
        });
        console.log(`✅ Synced RBAC credentials for ${acc.email} (${acc.role})`);
      }
    }
  }
};

const ensureAgentsAndBrandConfig = async () => {
  for (const ag of D2C_AGENTS) {
    const existing = await Agent.findOne({ agentId: ag.agentId });
    if (!existing) {
      await Agent.create(ag);
      console.log(`✅ Seeded AI Agent: ${ag.agentId} (${ag.role})`);
    }
  }

  const brandConfigCount = await BrandConfig.countDocuments();
  if (brandConfigCount === 0) {
    await BrandConfig.create(D2C_BRAND_CONFIG);
    console.log(`✅ Seeded Brand Config: ${D2C_BRAND_CONFIG.brandName}`);
  }
};

const ensureRecentRevenueRecords = async () => {
  try {
    const existingCount = await Revenue.count();
    if (existingCount > 0) return;

    const today = new Date();
    const dailySamples = [
      { offset: 6, orders: 12, gross: 2140, net: 1926, discounts: 120 },
      { offset: 5, orders: 18, gross: 3290, net: 2961, discounts: 185 },
      { offset: 4, orders: 15, gross: 2780, net: 2502, discounts: 110 },
      { offset: 3, orders: 22, gross: 4120, net: 3708, discounts: 240 },
      { offset: 2, orders: 19, gross: 3650, net: 3285, discounts: 160 },
      { offset: 1, orders: 26, gross: 4890, net: 4401, discounts: 215 },
      { offset: 0, orders: 14, gross: 2940, net: 2646, discounts: 95 }
    ];

    for (const row of dailySamples) {
      const d = new Date(today);
      d.setDate(today.getDate() - row.offset);
      const dateStr = d.toISOString().split('T')[0];
      await Revenue.findOrCreate({
        where: { date: dateStr },
        defaults: {
          date: dateStr,
          ordersCount: row.orders,
          grossRevenue: row.gross,
          netRevenue: row.net,
          discountsApplied: row.discounts
        }
      });
    }
    console.log('✅ Seeded 7-day SQL Revenue analytics metrics.');
  } catch (err) {
    console.warn('Revenue seed notice:', err.message);
  }
};

export const seedDatabase = async () => {
  try {
    await ensureRbacUsers();
    await ensureAgentsAndBrandConfig();

    const existingProducts = await Product.find();
    const hasLegacyNonD2C =
      existingProducts.length === 0 ||
      !existingProducts.some(p => Boolean(p.sku));

    if (hasLegacyNonD2C) {
      console.log('Migrating catalog to Nike D2C Brand Inventory...');

      if (typeof Category.replaceAll === 'function') {
        await Category.replaceAll(D2C_CATEGORIES);
      } else if ((await Category.countDocuments()) === 0) {
        await Category.insertMany(D2C_CATEGORIES);
      }

      if (typeof Brand.replaceAll === 'function') {
        await Brand.replaceAll(D2C_BRANDS);
      } else if ((await Brand.countDocuments()) === 0) {
        await Brand.insertMany(D2C_BRANDS);
      }

      let seededProducts;
      if (typeof Product.replaceAll === 'function') {
        seededProducts = await Product.replaceAll(D2C_PRODUCTS);
      } else {
        seededProducts = await Product.insertMany(D2C_PRODUCTS);
      }

      const sampleOrders = buildSampleOrders(seededProducts);
      if (typeof Order.replaceAll === 'function') {
        await Order.replaceAll(sampleOrders);
      } else if ((await Order.countDocuments()) === 0) {
        await Order.insertMany(sampleOrders);
      }

      console.log(`✅ Seeded ${seededProducts.length} Nike D2C products and ${sampleOrders.length} orders.`);
    }

    await ensureRecentRevenueRecords();
  } catch (error) {
    console.error('❌ Error seeding data:', error);
  }
};
