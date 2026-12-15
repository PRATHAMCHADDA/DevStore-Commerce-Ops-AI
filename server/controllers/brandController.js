import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { BrandConfig, Product } from '../models/index.js';
import {
  parseSpreadsheetBuffer,
  parseSpreadsheetFile,
  upsertInventoryRows
} from '../services/excelService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const getBrandConfig = async (req, res, next) => {
  try {
    const config = await BrandConfig.findOne();
    res.status(200).json(
      config || {
        brandName: 'Nike D2C',
        storeUrl: 'https://www.nike.com',
        lowStockThreshold: 15,
        catalogSource: 'seed'
      }
    );
  } catch (error) {
    next(error);
  }
};

export const setupBrandWorkflow = async (req, res, next) => {
  try {
    const { brandName, storeUrl, mode = 'merge', useSampleData, lowStockThreshold } = req.body;

    if (!brandName || !brandName.trim()) {
      return res.status(400).json({ message: 'Brand Name is required.' });
    }

    const cleanBrand = brandName.trim();
    const cleanUrl = (storeUrl || `https://www.${cleanBrand.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`).trim();
    const threshold = parseInt(lowStockThreshold, 10) || 15;
    const replaceExisting = mode === 'replace';

    let rawRows = [];
    let catalogSource = 'existing';

    if (req.file) {
      rawRows = parseSpreadsheetBuffer(req.file.buffer);
      catalogSource = req.file.originalname;
    } else if (useSampleData === 'true' || useSampleData === true) {
      const samplePath = [
        path.resolve(__dirname, '../../../sample-data/sample_inventory.xlsx'),
        path.resolve(__dirname, '../../sample-data/sample_inventory.xlsx'),
        path.resolve(__dirname, '../../../sample-data/sample_inventory.csv')
      ].find(p => fs.existsSync(p));

      if (samplePath) {
        rawRows = parseSpreadsheetFile(samplePath);
        catalogSource = path.basename(samplePath);
      }
    }

    let importSummary = { insertedCount: 0, updatedCount: 0, totalProcessed: 0 };
    if (rawRows.length > 0) {
      importSummary = await upsertInventoryRows(rawRows, {
        defaultBrand: cleanBrand,
        replaceExisting
      });
    }

    const existingConfig = await BrandConfig.findOne();
    let savedConfig;
    const nextPayload = {
      brandName: cleanBrand,
      storeUrl: cleanUrl,
      lowStockThreshold: threshold,
      catalogSource
    };

    if (existingConfig) {
      savedConfig = await BrandConfig.findByIdAndUpdate(existingConfig._id, { $set: nextPayload }, { new: true });
    } else {
      savedConfig = await BrandConfig.create(nextPayload);
    }

    const totalProducts = await Product.countDocuments();

    res.status(200).json({
      message: `Brand "${cleanBrand}" initialized and Agentic JSON endpoints provisioned.`,
      brandConfig: savedConfig,
      importSummary,
      totalProducts,
      agentEndpoints: {
        manifest: '/api/agent/manifest',
        catalog: '/api/agent/catalog',
        inventory: '/api/agent/inventory',
        sales: '/api/agent/sales',
        updateInventory: '/api/agent/inventory/update'
      }
    });
  } catch (error) {
    next(error);
  }
};
