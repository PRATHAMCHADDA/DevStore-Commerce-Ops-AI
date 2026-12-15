import { Revenue, Analytics, Payment } from '../models/index.js';
import { Op } from 'sequelize';

export const getSalesAnalytics = async (req, res, next) => {
  try {
    // Allow admin, manager, and analyst roles to view sales analytics
    if (!['admin', 'manager', 'analyst'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    // Fetch last 7 days of revenue entries
    const today = new Date();
    const pastDate = new Date();
    pastDate.setDate(today.getDate() - 7);

    let revenueRecords = [];
    let viewsCount = 0;
    let searchesCount = 0;

    try {
      revenueRecords = await Revenue.findAll({
        where: {
          date: {
            [Op.gte]: pastDate.toISOString().split('T')[0]
          }
        },
        order: [['date', 'ASC']]
      });

      viewsCount = await Analytics.count({
        where: { eventType: 'view_item' }
      });

      searchesCount = await Analytics.count({
        where: { eventType: 'search' }
      });
    } catch (sqlErr) {
      // Fallback gracefully if SQLite is unavailable in serverless
    }

    // Format analytics response
    res.status(200).json({
      revenueRecords: revenueRecords.map(r => ({
        date: r.date,
        orders: r.ordersCount,
        gross: parseFloat(r.grossRevenue),
        net: parseFloat(r.netRevenue),
        discounts: parseFloat(r.discountsApplied)
      })),
      clicks: {
        viewItem: viewsCount,
        searchQuery: searchesCount
      }
    });
  } catch (error) {
    next(error);
  }
};
