import { Sequelize } from 'sequelize';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import fs from 'fs';

dotenv.config();

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = process.env.VERCEL
  ? '/tmp/devstore-data'
  : path.join(__dirname, '../data');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const dbStatus = {
  mongo: 'local',
  sql: 'local'
};

// 1. Initialize Sequelize (SQL database) with safe serverless fallback
let sequelize = null;

if (process.env.DB_DIALECT === 'mysql' && process.env.DB_NAME && process.env.DB_USER) {
  console.log('Attempting MySQL Cloud Connection...');
  sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASS || '',
    {
      host: process.env.DB_HOST || '127.0.0.1',
      port: process.env.DB_PORT || 3306,
      dialect: 'mysql',
      logging: false,
      pool: {
        max: 5,
        min: 0,
        acquire: 30000,
        idle: 10000
      }
    }
  );
} else {
  try {
    // Check that native sqlite3 addon is actually loadable before instantiating Sequelize
    require('sqlite3');
    sequelize = new Sequelize({
      dialect: 'sqlite',
      storage: path.join(DATA_DIR, 'devstore.sqlite'),
      logging: false
    });
  } catch (err) {
    console.warn('⚠️ Native sqlite3 unavailable in this runtime. Using JSON SQL fallback:', err.message);
    sequelize = null;
    dbStatus.sql = 'json-fallback';
  }
}

const connectSQL = async () => {
  if (!sequelize) {
    dbStatus.sql = 'json-fallback';
    return;
  }

  try {
    await sequelize.authenticate();
    if (sequelize.options.dialect === 'mysql') {
      dbStatus.sql = 'production';
      console.log('✅ MySQL Cloud Connected successfully.');
    } else {
      dbStatus.sql = 'local';
      console.log('✅ SQLite Local Database (devstore.sqlite) Initialized.');
    }
  } catch (error) {
    console.warn('⚠️ SQL connection failed, continuing with JSON storage:', error.message);
    sequelize = null;
    dbStatus.sql = 'json-fallback';
  }
};

// 2. Initialize Mongoose (MongoDB)
const connectMongo = async () => {
  if (!process.env.MONGO_URI) {
    console.log('⚠️  No MONGO_URI provided in environmental settings. Using local JSON collection mode.');
    dbStatus.mongo = 'local';
    return;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 5000
    });
    dbStatus.mongo = 'production';
    console.log('✅ MongoDB Cloud Connected successfully.');
  } catch (error) {
    console.error('❌ MongoDB Connection failed! Falling back to local JSON collection mode...', error.message);
    dbStatus.mongo = 'local';
  }
};

export const connectDB = async () => {
  await connectSQL();
  await connectMongo();
  return { sequelize, dbStatus };
};

export { sequelize };
export default connectDB;
