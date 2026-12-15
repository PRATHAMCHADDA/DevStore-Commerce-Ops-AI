import express from 'express';
import {
  getDashboardStats,
  adminAddProduct,
  adminUpdateProduct,
  adminDeleteProduct,
  adminGetOrders,
  adminUpdateOrderStatus,
  adminRefundOrder,
  adminGetUsers,
  adminDeleteUser,
  adminPromoteUser,
  adminGetCoupons,
  adminAddCoupon,
  adminDeleteCoupon
} from '../controllers/adminController.js';
import {
  requireAuth,
  requireAdmin,
  requireInventoryRead,
  requireInventoryWrite
} from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { Agent } from '../models/index.js';

const router = express.Router();

router.use(requireAuth);

// Stats & read-only access for admin, manager, and analyst
router.get('/stats', requireInventoryRead, getDashboardStats);

// Product CRUD (manager + admin can create/update; admin + manager can delete or admin only? Allow admin & manager for inventory CRUD, analyst strictly 403)
router.post('/products', requireInventoryWrite, upload.array('images', 5), adminAddProduct);
router.put('/products/:id', requireInventoryWrite, upload.array('images', 5), adminUpdateProduct);
router.delete('/products/:id', requireAdmin, adminDeleteProduct);

// Orders Management
router.get('/orders', requireInventoryRead, adminGetOrders);
router.put('/orders/:orderId/status', requireInventoryWrite, adminUpdateOrderStatus);
router.put('/orders/:orderId/refund', requireAdmin, adminRefundOrder);

// Users & Agents Management (Admin only for mutations; admin/manager/analyst can view or admin only)
router.get('/users', requireInventoryRead, adminGetUsers);
router.delete('/users/:id', requireAdmin, adminDeleteUser);
router.put('/users/:id/role', requireAdmin, adminPromoteUser);
router.post('/users/:id/role', requireAdmin, adminPromoteUser);
router.get('/agents', requireInventoryRead, async (req, res, next) => {
  try {
    const agents = await Agent.find();
    res.status(200).json(agents);
  } catch (err) {
    next(err);
  }
});

// Coupons CRUD
router.get('/coupons', requireInventoryRead, adminGetCoupons);
router.post('/coupons', requireInventoryWrite, adminAddCoupon);
router.delete('/coupons/:id', requireAdmin, adminDeleteCoupon);

export default router;
