import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const parseArgs = (argv) => {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--brand' && argv[i + 1]) args.brand = argv[++i];
    else if (token === '--url' && argv[i + 1]) args.url = argv[++i];
    else if (token === '--file' && argv[i + 1]) args.file = argv[++i];
    else if (token === '--replace') args.replace = true;
    else if (token === '--help' || token === '-h') args.help = true;
  }
  return args;
};

const run = async () => {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(`
DevStore Automated Brand Setup CLI
Usage:
  node scripts/setup-brand.js --brand "Nike D2C" --url "https://www.nike.com" --file "./sample-data/sample_inventory.xlsx" [--replace]
`);
    process.exit(0);
  }

  const { BrandConfig, Product } = await import('../server/models/index.js');
  const { parseSpreadsheetFile, upsertInventoryRows } = await import('../server/services/excelService.js');
  const { seedDatabase } = await import('../server/config/seed.js');

  const brandName = opts.brand || 'Nike D2C';
  const storeUrl = opts.url || `https://www.${brandName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
  const inputFile = opts.file
    ? path.resolve(ROOT_DIR, opts.file)
    : path.resolve(ROOT_DIR, 'sample-data/sample_inventory.xlsx');

  console.log(`\n🚀 Initializing D2C Brand: ${brandName} (${storeUrl})`);

  await seedDatabase();

  let importSummary = { insertedCount: 0, updatedCount: 0, totalProcessed: 0 };
  if (fs.existsSync(inputFile)) {
    console.log(`📄 Reading inventory file: ${inputFile}`);
    const rows = parseSpreadsheetFile(inputFile);
    importSummary = await upsertInventoryRows(rows, {
      defaultBrand: brandName.split(' ')[0],
      replaceExisting: Boolean(opts.replace)
    });
    console.log(`✅ Imported ${importSummary.totalProcessed} row(s): ${importSummary.insertedCount} added, ${importSummary.updatedCount} updated.`);
  } else {
    console.warn(`⚠️  File not found (${inputFile}). Keeping existing seeded catalog.`);
  }

  const existingConfig = await BrandConfig.findOne();
  const nextConfig = {
    brandName,
    storeUrl,
    lowStockThreshold: 15,
    catalogSource: fs.existsSync(inputFile) ? path.basename(inputFile) : 'seed'
  };

  if (existingConfig) {
    await BrandConfig.findByIdAndUpdate(existingConfig._id, { $set: nextConfig }, { new: true });
  } else {
    await BrandConfig.create(nextConfig);
  }

  const totalProducts = await Product.countDocuments();
  console.log(`\n✨ Brand "${brandName}" provisioned! Total SKUs in DB: ${totalProducts}`);
  console.log(`📡 Live Agentic JSON Endpoints (once server runs on http://localhost:5000):`);
  console.log(`   - GET  http://localhost:5000/api/agent/manifest`);
  console.log(`   - GET  http://localhost:5000/api/agent/catalog    (Header: x-agent-api-key: devstore_agent_key_2026)`);
  console.log(`   - GET  http://localhost:5000/api/agent/inventory`);
  console.log(`   - GET  http://localhost:5000/api/agent/sales`);
  console.log(`   - POST http://localhost:5000/api/agent/inventory/update\n`);
  process.exit(0);
};

run().catch((err) => {
  console.error('❌ Brand setup failed:', err);
  process.exit(1);
});
