import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BUNDLED_DATA_DIR = path.join(__dirname, '../data/collections');
const DATA_DIR = process.env.VERCEL
  ? '/tmp/devstore-collections'
  : BUNDLED_DATA_DIR;

// Ensure collection directory exists (and seed /tmp from bundled collections on Vercel)
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (process.env.VERCEL && fs.existsSync(BUNDLED_DATA_DIR)) {
  for (const file of fs.readdirSync(BUNDLED_DATA_DIR)) {
    if (file.endsWith('.json')) {
      const target = path.join(DATA_DIR, file);
      if (!fs.existsSync(target)) {
        fs.copyFileSync(path.join(BUNDLED_DATA_DIR, file), target);
      }
    }
  }
}

class JsonCollection {
  constructor(collectionName) {
    this.filePath = path.join(DATA_DIR, `${collectionName.toLowerCase()}.json`);
    this.name = collectionName;
  }

  _read() {
    if (!fs.existsSync(this.filePath)) {
      this._write([]);
      return [];
    }
    try {
      const content = fs.readFileSync(this.filePath, 'utf-8');
      return JSON.parse(content || '[]');
    } catch (err) {
      console.error(`Error reading database file: ${this.filePath}`, err);
      return [];
    }
  }

  _write(data) {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.error(`Error writing database file: ${this.filePath}`, err);
    }
  }

  _evaluateMathOperator(docVal, op, filterVal) {
    switch (op) {
      case '$gt': return docVal > filterVal;
      case '$gte': return docVal >= filterVal;
      case '$lt': return docVal < filterVal;
      case '$lte': return docVal <= filterVal;
      case '$ne': return docVal !== filterVal;
      case '$in': return Array.isArray(filterVal) && filterVal.includes(docVal);
      case '$nin': return Array.isArray(filterVal) && !filterVal.includes(docVal);
      case '$regex': {
        const regex = filterVal instanceof RegExp ? filterVal : new RegExp(filterVal, 'i');
        return regex.test(docVal);
      }
      default: return false;
    }
  }

  _matches(doc, filter) {
    if (!filter || Object.keys(filter).length === 0) return true;

    for (const key in filter) {
      const filterValue = filter[key];

      // Handle logic operators $or, $and
      if (key === '$or' && Array.isArray(filterValue)) {
        if (!filterValue.some(subFilter => this._matches(doc, subFilter))) return false;
        continue;
      }
      if (key === '$and' && Array.isArray(filterValue)) {
        if (!filterValue.every(subFilter => this._matches(doc, subFilter))) return false;
        continue;
      }

      // Standard fields mapping
      const docValue = doc[key];

      if (filterValue && typeof filterValue === 'object' && !(filterValue instanceof RegExp) && !Array.isArray(filterValue)) {
        // Query operators like $gt, $in, $regex
        for (const op in filterValue) {
          if (op.startsWith('$')) {
            if (!this._evaluateMathOperator(docValue, op, filterValue[op])) {
              return false;
            }
          } else {
            // Nested object comparison
            if (JSON.stringify(docValue[op]) !== JSON.stringify(filterValue[op])) {
              return false;
            }
          }
        }
      } else if (filterValue instanceof RegExp) {
        if (!filterValue.test(docValue)) return false;
      } else {
        // Direct match
        if (docValue !== filterValue) return false;
      }
    }
    return true;
  }

  async find(filter = {}) {
    const list = this._read();
    let results = list.filter(item => this._matches(item, filter));

    // Support sorting and chain mock
    const chain = {
      data: results,
      sort: (sortObj) => {
        if (!sortObj) return chain;
        const key = Object.keys(sortObj)[0];
        const dir = sortObj[key]; // 1 or -1, or 'asc'/'desc'
        chain.data.sort((a, b) => {
          const valA = a[key];
          const valB = b[key];
          if (valA < valB) return dir === 1 || dir === 'asc' ? -1 : 1;
          if (valA > valB) return dir === 1 || dir === 'asc' ? 1 : -1;
          return 0;
        });
        return chain;
      },
      limit: (num) => {
        if (num) chain.data = chain.data.slice(0, num);
        return chain;
      },
      skip: (num) => {
        if (num) chain.data = chain.data.slice(num);
        return chain;
      },
      exec: async () => chain.data,
      then: (resolve) => resolve(chain.data)
    };

    return chain;
  }

  async findOne(filter = {}) {
    const list = this._read();
    return list.find(item => this._matches(item, filter)) || null;
  }

  async findById(id) {
    if (!id) return null;
    const list = this._read();
    const idStr = id.toString();
    return list.find(item => item._id === idStr || item.id === idStr || item._id === id || item.id === id) || null;
  }

  async create(data) {
    const list = this._read();
    const newDoc = {
      _id: uuidv4(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...data
    };
    list.push(newDoc);
    this._write(list);
    return newDoc;
  }

  async insertMany(docs) {
    const list = this._read();
    const newDocs = docs.map(doc => ({
      _id: uuidv4(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...doc
    }));
    list.push(...newDocs);
    this._write(list);
    return newDocs;
  }

  async findByIdAndUpdate(id, update, options = { new: true }) {
    if (!id) return null;
    const list = this._read();
    const idStr = id.toString();
    const idx = list.findIndex(item => item._id === idStr || item.id === idStr || item._id === id || item.id === id);
    if (idx === -1) return null;

    // Handle Mongoose-like atomic operators or plain object updates
    let updatedDoc = { ...list[idx] };
    
    if (update.$set) {
      updatedDoc = { ...updatedDoc, ...update.$set, updatedAt: new Date().toISOString() };
    } else if (update.$push) {
      for (const key in update.$push) {
        if (!Array.isArray(updatedDoc[key])) updatedDoc[key] = [];
        updatedDoc[key].push(update.$push[key]);
      }
      updatedDoc.updatedAt = new Date().toISOString();
    } else if (update.$pull) {
      for (const key in update.$pull) {
        if (Array.isArray(updatedDoc[key])) {
          const valToRemove = update.$pull[key];
          updatedDoc[key] = updatedDoc[key].filter(v => 
            typeof valToRemove === 'object' && valToRemove._id 
              ? v._id !== valToRemove._id 
              : v !== valToRemove
          );
        }
      }
      updatedDoc.updatedAt = new Date().toISOString();
    } else {
      updatedDoc = { ...updatedDoc, ...update, updatedAt: new Date().toISOString() };
    }

    list[idx] = updatedDoc;
    this._write(list);
    return updatedDoc;
  }

  async findOneAndUpdate(filter, update, options = { new: true }) {
    const list = this._read();
    const idx = list.findIndex(item => this._matches(item, filter));
    if (idx === -1) return null;
    return this.findByIdAndUpdate(list[idx]._id, update, options);
  }

  async deleteOne(filter = {}) {
    const list = this._read();
    const initialLen = list.length;
    const newList = list.filter(item => !this._matches(item, filter));
    this._write(newList);
    return { deletedCount: initialLen - newList.length };
  }

  async deleteMany(filter = {}) {
    if (!filter || Object.keys(filter).length === 0) {
      const len = this._read().length;
      this._write([]);
      return { deletedCount: len };
    }
    return this.deleteOne(filter);
  }

  async replaceAll(docs = []) {
    const now = new Date().toISOString();
    const prepared = docs.map(doc => ({
      _id: doc._id || uuidv4(),
      createdAt: doc.createdAt || now,
      updatedAt: now,
      ...doc
    }));
    this._write(prepared);
    return prepared;
  }

  async findByIdAndDelete(id) {
    const list = this._read();
    const idx = list.findIndex(item => item._id === id.toString());
    if (idx === -1) return null;
    const deleted = list[idx];
    list.splice(idx, 1);
    this._write(list);
    return deleted;
  }

  async countDocuments(filter = {}) {
    const list = this._read();
    return list.filter(item => this._matches(item, filter)).length;
  }
}

export const getCollection = (name) => {
  return new JsonCollection(name);
};

// --- D2C Brand Seed Data (Nike Catalog) ---
export const D2C_CATEGORIES = [
  { name: 'Footwear', slug: 'footwear', description: 'Performance running, lifestyle, and basketball sneakers', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=400' },
  { name: 'Apparel', slug: 'apparel', description: 'Tech Fleece, Dri-FIT training wear, and outerwear', image: 'https://images.unsplash.com/photo-1556906781-9a412961c28c?auto=format&fit=crop&q=80&w=400' },
  { name: 'Accessories', slug: 'accessories', description: 'Training bags, socks, caps, and everyday carry', image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&q=80&w=400' },
  { name: 'Equipment', slug: 'equipment', description: 'Match balls, training gear, and athletic essentials', image: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&q=80&w=400' }
];

export const D2C_BRANDS = [
  { name: 'Nike', slug: 'nike', description: 'Just Do It — D2C Athletic Footwear, Apparel & Gear' },
  { name: 'Jordan', slug: 'jordan', description: 'Iconic basketball heritage and street footwear' },
  { name: 'Nike Pro', slug: 'nike-pro', description: 'High-compression athletic performance essentials' }
];

export const D2C_PRODUCTS = [
  {
    sku: 'NK-FTW-270',
    name: 'Nike Air Max 270',
    slug: 'nike-air-max-270',
    category: 'Footwear',
    brand: 'Nike',
    price: 160,
    discountedPrice: 149,
    stock: 42,
    sold: 138,
    revenue: 22080,
    description: 'Featuring Nike\'s biggest heel Air unit yet for a super-soft ride that feels as impossible as it looks.',
    images: ['https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.9,
    reviewsCount: 84,
    isFeatured: true,
    isTrending: true
  },
  {
    sku: 'NK-FTW-P41',
    name: 'Nike Air Zoom Pegasus 41',
    slug: 'nike-air-zoom-pegasus-41',
    category: 'Footwear',
    brand: 'Nike',
    price: 140,
    discountedPrice: 140,
    stock: 35,
    sold: 112,
    revenue: 15680,
    description: 'Responsive cushioning in the Pegasus provides an energized ride for everyday road running with dual Air Zoom units.',
    images: ['https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.8,
    reviewsCount: 65,
    isFeatured: true,
    isTrending: true
  },
  {
    sku: 'NK-FTW-AJ1',
    name: 'Air Jordan 1 Retro High OG',
    slug: 'air-jordan-1-retro-high-og',
    category: 'Footwear',
    brand: 'Jordan',
    price: 180,
    discountedPrice: 180,
    stock: 8,
    sold: 195,
    revenue: 35100,
    description: 'Classic leather construction, Nike Air cushioning, and iconic Wings branding for timeless court-to-street style.',
    images: ['https://images.unsplash.com/photo-1556906781-9a412961c28c?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.9,
    reviewsCount: 142,
    isFeatured: true,
    isTrending: true
  },
  {
    sku: 'NK-FTW-DNK',
    name: 'Nike Dunk Low Retro',
    slug: 'nike-dunk-low-retro',
    category: 'Footwear',
    brand: 'Nike',
    price: 115,
    discountedPrice: 115,
    stock: 28,
    sold: 210,
    revenue: 24150,
    description: 'Created for the hardwood but taken to the streets, the 80s basketball icon returns with crisp leather overlays.',
    images: ['https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.8,
    reviewsCount: 118,
    isFeatured: true,
    isTrending: false
  },
  {
    sku: 'NK-FTW-MET',
    name: 'Nike Metcon 9 Training Shoes',
    slug: 'nike-metcon-9-training-shoes',
    category: 'Footwear',
    brand: 'Nike',
    price: 150,
    discountedPrice: 139,
    stock: 11,
    sold: 76,
    revenue: 11400,
    description: 'Larger Hyperlift plate, rope wrap reinforcement, and dual-density midsole built for heavy lifting and HIIT.',
    images: ['https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.7,
    reviewsCount: 47,
    isFeatured: false,
    isTrending: true
  },
  {
    sku: 'NK-FTW-VPF',
    name: 'Nike Vaporfly 3 Race Day',
    slug: 'nike-vaporfly-3-race-day',
    category: 'Footwear',
    brand: 'Nike',
    price: 260,
    discountedPrice: 260,
    stock: 6,
    sold: 54,
    revenue: 14040,
    description: 'Carbon-fiber Flyplate and ZoomX foam engineered for marathon PRs from 10K to 26.2 miles.',
    images: ['https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.9,
    reviewsCount: 39,
    isFeatured: true,
    isTrending: true
  },
  {
    sku: 'NK-APP-TFH',
    name: 'Nike Sportswear Tech Fleece Hoodie',
    slug: 'nike-sportswear-tech-fleece-hoodie',
    category: 'Apparel',
    brand: 'Nike',
    price: 130,
    discountedPrice: 119,
    stock: 48,
    sold: 164,
    revenue: 21320,
    description: 'Smooth on both sides, Tech Fleece offers impressive warmth and an elevated look without adding weight or bulk.',
    images: ['https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.8,
    reviewsCount: 91,
    isFeatured: true,
    isTrending: true
  },
  {
    sku: 'NK-APP-DFT',
    name: 'Nike Dri-FIT Legend Training Tee',
    slug: 'nike-dri-fit-legend-training-tee',
    category: 'Apparel',
    brand: 'Nike',
    price: 35,
    discountedPrice: 30,
    stock: 95,
    sold: 320,
    revenue: 11200,
    description: 'Sweat-wicking Dri-FIT jersey fabric with odor-resistant finish keeps you dry and comfortable through every rep.',
    images: ['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.6,
    reviewsCount: 150,
    isFeatured: false,
    isTrending: false
  },
  {
    sku: 'NK-APP-JOG',
    name: 'Nike Club Fleece Joggers',
    slug: 'nike-club-fleece-joggers',
    category: 'Apparel',
    brand: 'Nike',
    price: 65,
    discountedPrice: 60,
    stock: 58,
    sold: 185,
    revenue: 12025,
    description: 'Brushed-back fleece joggers with ribbed ankle cuffs and elastic waistband for everyday comfort.',
    images: ['https://images.unsplash.com/photo-1552902865-b72c031ac5ea?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.7,
    reviewsCount: 77,
    isFeatured: false,
    isTrending: true
  },
  {
    sku: 'NK-APP-WND',
    name: 'Nike Windrunner Hooded Jacket',
    slug: 'nike-windrunner-hooded-jacket',
    category: 'Apparel',
    brand: 'Nike',
    price: 110,
    discountedPrice: 99,
    stock: 9,
    sold: 88,
    revenue: 9680,
    description: 'Water-repellent woven shell with iconic 26-degree chevron chest design and packable hood.',
    images: ['https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.7,
    reviewsCount: 53,
    isFeatured: false,
    isTrending: false
  },
  {
    sku: 'NK-APP-PRO',
    name: 'Nike Pro Dri-FIT Compression Shorts',
    slug: 'nike-pro-dri-fit-compression-shorts',
    category: 'Apparel',
    brand: 'Nike Pro',
    price: 38,
    discountedPrice: 38,
    stock: 64,
    sold: 142,
    revenue: 5396,
    description: 'Lightweight stretchy support with mesh gusset ventilation for high-output training sessions.',
    images: ['https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.6,
    reviewsCount: 64,
    isFeatured: false,
    isTrending: false
  },
  {
    sku: 'NK-ACC-DUF',
    name: 'Nike Brasilia 9.5 Training Duffel Bag',
    slug: 'nike-brasilia-9-5-training-duffel',
    category: 'Accessories',
    brand: 'Nike',
    price: 45,
    discountedPrice: 42,
    stock: 31,
    sold: 96,
    revenue: 4320,
    description: 'Spacious 60L gym duffel with ventilated shoe compartment, coated water-resistant bottom, and padded shoulder strap.',
    images: ['https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.8,
    reviewsCount: 83,
    isFeatured: false,
    isTrending: false
  },
  {
    sku: 'NK-ACC-SCK',
    name: 'Nike Everyday Plus Cushioned Socks (6-Pack)',
    slug: 'nike-everyday-plus-cushioned-socks',
    category: 'Accessories',
    brand: 'Nike',
    price: 28,
    discountedPrice: 28,
    stock: 120,
    sold: 410,
    revenue: 11480,
    description: 'Extra cushioning under heel and forefoot with snug arch band and breathable Dri-FIT knit.',
    images: ['https://images.unsplash.com/photo-1586350977771-b3b0abd50c82?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.9,
    reviewsCount: 215,
    isFeatured: false,
    isTrending: true
  },
  {
    sku: 'NK-EQP-SOC',
    name: 'Nike Premier League Flight Soccer Ball',
    slug: 'nike-premier-league-flight-soccer-ball',
    category: 'Equipment',
    brand: 'Nike',
    price: 165,
    discountedPrice: 155,
    stock: 13,
    sold: 49,
    revenue: 8085,
    description: 'Molded Aerowsculpt grooves disrupt airflow for truer flight with All Conditions Control (ACC) grip texture.',
    images: ['https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&q=80&w=800'],
    ratings: 4.8,
    reviewsCount: 31,
    isFeatured: true,
    isTrending: false
  }
];

export const D2C_AGENTS = [
  {
    agentId: 'agent-inventory-bot',
    name: 'Inventory Operator Bot',
    apiKey: 'devstore_agent_key_2026',
    role: 'agent_operator',
    permissions: ['read', 'write', 'prompt_execute'],
    active: true
  },
  {
    agentId: 'agent-auditor-bot',
    name: 'Inventory Auditor Bot',
    apiKey: 'devstore_readonly_key_2026',
    role: 'agent_viewer',
    permissions: ['read'],
    active: true
  }
];

export const D2C_BRAND_CONFIG = {
  brandName: 'Nike D2C',
  storeUrl: 'https://www.nike.com',
  lowStockThreshold: 15,
  catalogSource: 'seed'
};
