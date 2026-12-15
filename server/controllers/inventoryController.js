import multer from 'multer';
import {
  parseSpreadsheetBuffer,
  upsertInventoryRows,
  generateInventoryWorkbookBuffer
} from '../services/excelService.js';

export const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const name = (file.originalname || '').toLowerCase();
    if (
      name.endsWith('.xlsx') ||
      name.endsWith('.xls') ||
      name.endsWith('.csv') ||
      file.mimetype.includes('spreadsheet') ||
      file.mimetype.includes('excel') ||
      file.mimetype.includes('csv')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Please upload an .xlsx, .xls, or .csv file.'), false);
    }
  }
});

export const uploadInventoryExcel = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No Excel or CSV file uploaded. Use form field "file".' });
    }

    const rawRows = parseSpreadsheetBuffer(req.file.buffer);
    if (!rawRows || rawRows.length === 0) {
      return res.status(400).json({ message: 'Uploaded spreadsheet is empty or has invalid headers.' });
    }

    const replaceExisting = req.body?.replace === 'true' || req.body?.replace === true;
    const summary = await upsertInventoryRows(rawRows, { replaceExisting });

    res.status(200).json({
      message: `Excel/CSV processed: ${summary.insertedCount} added, ${summary.updatedCount} updated.`,
      filename: req.file.originalname,
      ...summary
    });
  } catch (error) {
    next(error);
  }
};

export const downloadInventoryExcel = async (req, res, next) => {
  try {
    const buffer = await generateInventoryWorkbookBuffer();
    const filename = `d2c_inventory_sales_${new Date().toISOString().split('T')[0]}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (error) {
    next(error);
  }
};
