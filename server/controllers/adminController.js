import { Product, Order, User, Category, Brand, Coupon, Review, Payment, RefreshToken } from '../models/index.js';
import { v4 as uuidv4 } from 'uuid';

export const getDashboardStats = async (req, res, next) => {
  try {
    // 1. Core aggregates
    const products = await Product.find();
    const productsCount = products.length;
    const ordersCount = await Order.countDocuments();
    const customersCount = await User.countDocuments({ role: { $in: ['customer', 'user', 'analyst', 'manager'] } });

    // 2. Compute sales totals from paid orders & product revenue metrics
    const orders = await Order.find();
    const orderRevenue = orders
      .filter(o => o.paymentStatus === 'paid')
      .reduce((sum, o) => sum + (o.prices?.grandTotal || 0), 0);
    const catalogRevenue = products.reduce((sum, p) => sum + Number(p.revenue ?? (p.price * (p.sold || 0))), 0);
    const grossRevenue = catalogRevenue > 0 ? catalogRevenue : orderRevenue;

    const pendingOrders = orders.filter(o => o.deliveryStatus === 'processing').length;
    const completedOrders = orders.filter(o => o.deliveryStatus === 'delivered').length;

    // 3. Stock Level warning alerts
    const lowStockThreshold = 15;
    const lowStockAlerts = await Product.countDocuments({ stock: { $lte: lowStockThreshold } });

    // 4. Sales performance logs (by top products)
    const topProducts = [...products]
      .map(p => ({
        name: p.name,
        sku: p.sku,
        quantity: Number(p.sold || 0),
        revenue: Number(p.revenue ?? (p.price * (p.sold || 0)))
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    res.status(200).json({
      productsCount,
      ordersCount,
      customersCount,
      grossRevenue,
      orderRevenue,
      pendingOrders,
      completedOrders,
      lowStockAlerts,
      topProducts
    });
  } catch (error) {
    next(error);
  }
};

// --- Product CRUD ---
export const adminAddProduct = async (req, res, next) => {
  try {
    const { sku, name, price, description, category, brand, stock, sold, isFeatured } = req.body;
    let images = [];
    
    if (req.files && req.files.length > 0) {
      images = req.files.map(file => `/uploads/${file.filename}`);
    } else if (req.body.images) {
      images = Array.isArray(req.body.images) ? req.body.images : [req.body.images];
    }

    if (images.length === 0) {
      images.push('https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=800');
    }

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const parsedPrice = parseFloat(price) || 0;
    const parsedStock = parseInt(stock) || 0;
    const parsedSold = parseInt(sold) || 0;
    const computedSku = (sku && sku.trim()) || `NK-${(category || 'GEN').slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const product = await Product.create({
      sku: computedSku,
      name,
      slug,
      price: parsedPrice,
      discountedPrice: parsedPrice,
      description: description || `${brand || 'Nike'} ${name} (${category || 'Footwear'})`,
      category: category || 'Footwear',
      brand: brand || 'Nike',
      stock: parsedStock,
      sold: parsedSold,
      revenue: parsedPrice * parsedSold,
      images,
      isFeatured: isFeatured === 'true' || isFeatured === true,
      ratings: 4.8,
      reviewsCount: 0
    });

    res.status(201).json({ message: 'Product added.', product });
  } catch (error) {
    next(error);
  }
};

export const adminUpdateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await Product.findById(id);
    if (!existing) {
      return res.status(404).json({ message: 'Product not found.' });
    }
    const updateData = { ...req.body };

    if (updateData.price !== undefined) updateData.price = parseFloat(updateData.price);
    if (updateData.stock !== undefined) updateData.stock = parseInt(updateData.stock);
    if (updateData.sold !== undefined) updateData.sold = parseInt(updateData.sold);
    if (updateData.isFeatured !== undefined) updateData.isFeatured = updateData.isFeatured === 'true' || updateData.isFeatured === true;

    const nextPrice = updateData.price ?? existing.price;
    const nextSold = updateData.sold ?? (existing.sold || 0);
    updateData.revenue = nextPrice * nextSold;

    if (req.files && req.files.length > 0) {
      updateData.images = req.files.map(file => `/uploads/${file.filename}`);
    }

    const updated = await Product.findByIdAndUpdate(id, { $set: updateData }, { new: true });
    res.status(200).json({ message: 'Product updated.', product: updated });
  } catch (error) {
    next(error);
  }
};

export const adminDeleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    await Product.findByIdAndDelete(id);
    res.status(200).json({ message: 'Product deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

// --- Order Status moderation ---
export const adminGetOrders = async (req, res, next) => {
  try {
    const orders = await Order.find();
    const now = Date.now();
    const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

    const updatedOrders = [];

    for (const order of orders) {
      const createdAtMs = new Date(order.createdAt || Date.now()).getTime();
      const isProcessing = (order.deliveryStatus || 'processing').toLowerCase() === 'processing';

      if (isProcessing && (now - createdAtMs >= TWENTY_FOUR_HOURS)) {
        const updates = {
          deliveryStatus: 'shipped',
          'dates.shipped': new Date().toISOString()
        };
        const updated = await Order.findByIdAndUpdate(order._id, { $set: updates }, { new: true });
        updatedOrders.push(updated || order);
      } else {
        updatedOrders.push(order);
      }
    }

    // Deduplicate orders by orderId or _id
    const seenOrderIds = new Set();
    const uniqueOrders = [];
    for (const ord of updatedOrders) {
      const idKey = ord.orderId || ord._id;
      if (!seenOrderIds.has(idKey)) {
        seenOrderIds.add(idKey);
        uniqueOrders.push(ord);
      }
    }

    uniqueOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.status(200).json(uniqueOrders);
  } catch (error) {
    next(error);
  }
};

export const adminUpdateOrderStatus = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body; // processing, shipped, delivered, cancelled

    const order = await Order.findOne({ orderId });
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    const updates = { deliveryStatus: status };
    if (status === 'shipped') updates['dates.shipped'] = new Date().toISOString();
    if (status === 'delivered') updates['dates.delivered'] = new Date().toISOString();

    const updated = await Order.findByIdAndUpdate(order._id, { $set: updates }, { new: true });
    res.status(200).json({ message: 'Order delivery status modified.', order: updated });
  } catch (error) {
    next(error);
  }
};

export const adminRefundOrder = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { approve } = req.body; // boolean

    const order = await Order.findOne({ orderId });
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    const valStatus = approve ? 'approved' : 'rejected';
    const deliveryUpdates = approve ? 'returned' : order.deliveryStatus;

    const updated = await Order.findByIdAndUpdate(order._id, {
      'returnRequest.status': valStatus,
      deliveryStatus: deliveryUpdates
    }, { new: true });

    res.status(200).json({ message: `Return request ${valStatus}.`, order: updated });
  } catch (error) {
    next(error);
  }
};

// --- Users Management ---
export const adminGetUsers = async (req, res, next) => {
  try {
    const allUsers = await User.find();

    const seenEmails = new Set();
    const sanitised = [];

    for (const u of allUsers) {
      const copy = { ...u };
      delete copy.password;
      if (!copy.role) copy.role = 'user';

      const emailKey = (copy.email || '').toLowerCase().trim();
      if (!emailKey || seenEmails.has(emailKey)) {
        continue;
      }
      seenEmails.add(emailKey);
      sanitised.push(copy);
    }

    res.status(200).json(sanitised);
  } catch (error) {
    next(error);
  }
};

export const adminDeleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userToDelete = await User.findById(id);

    if (!userToDelete) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const userEmail = (userToDelete.email || '').toLowerCase().trim();

    if (userToDelete.role === 'admin' || userEmail === 'admin@devstore.com') {
      return res.status(403).json({ message: 'Protected admin accounts cannot be deleted.' });
    }

    await User.findByIdAndDelete(id);
    await RefreshToken.deleteOne({ userId: id.toString() });
    res.status(200).json({ message: 'User deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

export const adminPromoteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    const targetRole = role || 'admin';
    const updated = await User.findByIdAndUpdate(id, { $set: { role: targetRole } }, { new: true });
    if (!updated) {
      return res.status(404).json({ message: 'User not found.' });
    }
    const sanitised = { ...updated };
    delete sanitised.password;
    res.status(200).json({ message: 'User role altered.', user: sanitised });
  } catch (error) {
    next(error);
  }
};

// --- Coupon CRUD ---
export const adminGetCoupons = async (req, res, next) => {
  try {
    const coupons = await Coupon.find();
    res.status(200).json(coupons);
  } catch (error) {
    next(error);
  }
};

export const adminAddCoupon = async (req, res, next) => {
  try {
    const { code, discountType, discountValue, minPurchase, expiryDate, usageLimit } = req.body;

    const coupon = await Coupon.create({
      code: code.toUpperCase(),
      discountType,
      discountValue: parseFloat(discountValue),
      minPurchase: parseFloat(minPurchase) || 0,
      expiryDate: new Date(expiryDate),
      usageLimit: parseInt(usageLimit) || 100,
      usageCount: 0,
      active: true
    });

    res.status(201).json({ message: 'Coupon created.', coupon });
  } catch (error) {
    next(error);
  }
};

export const adminDeleteCoupon = async (req, res, next) => {
  try {
    const { id } = req.params;
    await Coupon.findByIdAndDelete(id);
    res.status(200).json({ message: 'Coupon deleted.' });
  } catch (error) {
    next(error);
  }
};
