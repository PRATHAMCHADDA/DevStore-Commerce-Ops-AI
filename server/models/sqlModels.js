import { DataTypes, Op } from 'sequelize';
import { sequelize } from '../config/db.js';
import { getCollection } from '../utils/jsonDb.js';

const createJsonSqlModel = (name) => {
  const col = getCollection(`sql_${name.toLowerCase()}`);

  const matchesWhere = (row, where = {}) => {
    for (const key of Object.keys(where)) {
      const cond = where[key];
      if (cond && typeof cond === 'object') {
        const gteVal = cond[Op.gte] ?? cond['$gte'];
        if (gteVal !== undefined && row[key] < gteVal) return false;
      } else if (row[key] !== cond) {
        return false;
      }
    }
    return true;
  };

  return {
    async count({ where = {} } = {}) {
      const rows = await col.find();
      return rows.filter(r => matchesWhere(r, where)).length;
    },
    async findAll({ where = {}, order = [], limit } = {}) {
      let rows = (await col.find()).filter(r => matchesWhere(r, where));
      if (order.length > 0) {
        const [field, dir = 'ASC'] = order[0];
        rows = [...rows].sort((a, b) => {
          if (a[field] < b[field]) return dir.toUpperCase() === 'DESC' ? 1 : -1;
          if (a[field] > b[field]) return dir.toUpperCase() === 'DESC' ? -1 : 1;
          return 0;
        });
      }
      if (limit) rows = rows.slice(0, limit);
      return rows;
    },
    async create(data) {
      return col.create(data);
    },
    async findOrCreate({ where = {}, defaults = {} } = {}) {
      const rows = await col.find();
      const existing = rows.find(r => matchesWhere(r, where));
      if (existing) return [existing, false];
      const created = await col.create({ ...where, ...defaults });
      return [created, true];
    }
  };
};

// 1. Payment Model
export const Payment = sequelize
  ? sequelize.define('Payment', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      orderId: { type: DataTypes.STRING, allowNull: false },
      amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
      currency: { type: DataTypes.STRING, defaultValue: 'USD' },
      status: { type: DataTypes.ENUM('pending', 'completed', 'failed', 'refunded'), defaultValue: 'pending' },
      paymentMethod: { type: DataTypes.STRING, allowNull: false },
      gateway: { type: DataTypes.STRING, allowNull: false },
      rawResponse: { type: DataTypes.TEXT, allowNull: true }
    })
  : createJsonSqlModel('Payment');

// 2. Transaction Model
export const Transaction = sequelize
  ? sequelize.define('Transaction', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      paymentId: { type: DataTypes.STRING, allowNull: false },
      refNumber: { type: DataTypes.STRING, allowNull: false },
      type: { type: DataTypes.STRING, allowNull: false },
      amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
      description: { type: DataTypes.STRING, allowNull: true }
    })
  : createJsonSqlModel('Transaction');

// 3. Analytics Model
export const Analytics = sequelize
  ? sequelize.define('Analytics', {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      eventType: { type: DataTypes.STRING, allowNull: false },
      userId: { type: DataTypes.STRING, allowNull: true },
      productId: { type: DataTypes.STRING, allowNull: true },
      meta: { type: DataTypes.TEXT, allowNull: true },
      ipAddress: { type: DataTypes.STRING, allowNull: true }
    })
  : createJsonSqlModel('Analytics');

// 4. Revenue Model
export const Revenue = sequelize
  ? sequelize.define('Revenue', {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      date: { type: DataTypes.DATEONLY, allowNull: false, unique: true },
      ordersCount: { type: DataTypes.INTEGER, defaultValue: 0 },
      grossRevenue: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0.00 },
      netRevenue: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0.00 },
      discountsApplied: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0.00 }
    })
  : createJsonSqlModel('Revenue');

// 5. Report Model
export const Report = sequelize
  ? sequelize.define('Report', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      name: { type: DataTypes.STRING, allowNull: false },
      type: { type: DataTypes.STRING, allowNull: false },
      path: { type: DataTypes.STRING, allowNull: false },
      stats: { type: DataTypes.TEXT, allowNull: true }
    })
  : createJsonSqlModel('Report');

// 6. Log Model
export const Log = sequelize
  ? sequelize.define('Log', {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      level: { type: DataTypes.STRING, defaultValue: 'info' },
      message: { type: DataTypes.TEXT, allowNull: false },
      meta: { type: DataTypes.TEXT, allowNull: true }
    })
  : createJsonSqlModel('Log');

// 7. Invoice Model
export const Invoice = sequelize
  ? sequelize.define('Invoice', {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      orderId: { type: DataTypes.STRING, allowNull: false },
      invoiceNumber: { type: DataTypes.STRING, allowNull: false, unique: true },
      pdfPath: { type: DataTypes.STRING, allowNull: false },
      amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false }
    })
  : createJsonSqlModel('Invoice');

export const syncSQLModels = async () => {
  if (!sequelize) return;
  await sequelize.sync({ alter: true });
};
