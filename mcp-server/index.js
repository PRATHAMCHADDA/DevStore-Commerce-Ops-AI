import axios from 'axios';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema
} from '@modelcontextprotocol/sdk/types.js';

const API_BASE_URL = process.env.DEVSTORE_API_URL || 'http://localhost:5000';
const AGENT_API_KEY = process.env.DEVSTORE_AGENT_API_KEY || process.env.AGENT_API_KEY || '';
const EFFECTIVE_API_KEY = AGENT_API_KEY || 'devstore_agent_key_2026';

// MCP Auth Middleware: verifies API key presence and resolves agent session/role
const requireMcpAuth = async () => {
  if (!EFFECTIVE_API_KEY) {
    throw new Error('401 Unauthorized: DEVSTORE_AGENT_API_KEY is missing.');
  }
  return {
    'Content-Type': 'application/json',
    'x-agent-api-key': EFFECTIVE_API_KEY
  };
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    'x-agent-api-key': EFFECTIVE_API_KEY
  }
});

const server = new Server(
  {
    name: 'devstore-inventory-mcp',
    version: '1.0.0'
  },
  {
    capabilities: {
      tools: {}
    }
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'get_catalog',
        description: 'Fetch the structured D2C JSON product catalog with SKUs, pricing, stock, and sales metrics.',
        inputSchema: {
          type: 'object',
          properties: {
            category: { type: 'string', description: 'Optional category filter (e.g., Footwear, Apparel)' },
            search: { type: 'string', description: 'Optional keyword or SKU search filter' }
          }
        }
      },
      {
        name: 'get_inventory_metrics',
        description: 'Fetch live inventory valuation, total units in stock, low-stock alerts, and category breakdown.',
        inputSchema: {
          type: 'object',
          properties: {}
        }
      },
      {
        name: 'update_stock',
        description: 'Update stock or price for a product SKU or name. Requires agent_operator API key (403 for agent_viewer).',
        inputSchema: {
          type: 'object',
          properties: {
            sku: { type: 'string', description: 'Product SKU (e.g., NK-FTW-270)' },
            name: { type: 'string', description: 'Product name if SKU is not provided' },
            stock: { type: 'number', description: 'New stock quantity' },
            price: { type: 'number', description: 'Optional new unit price' }
          }
        }
      },
      {
        name: 'create_product',
        description: 'Create a new D2C product SKU in the inventory database. Requires agent_operator API key.',
        inputSchema: {
          type: 'object',
          required: ['name', 'price'],
          properties: {
            name: { type: 'string', description: 'Product name' },
            price: { type: 'number', description: 'Unit price in USD' },
            stock: { type: 'number', description: 'Initial stock count (default 20)' },
            category: { type: 'string', description: 'Product category (e.g., Footwear, Apparel)' },
            brand: { type: 'string', description: 'Brand name (default Nike)' },
            sku: { type: 'string', description: 'Optional unique SKU code' }
          }
        }
      },
      {
        name: 'run_prompt_command',
        description: 'Execute a natural-language inventory command or analytics query via /api/prompt/execute.',
        inputSchema: {
          type: 'object',
          required: ['prompt'],
          properties: {
            prompt: {
              type: 'string',
              description: 'Natural-language inventory command (e.g., "Show low stock items under 15" or "Update stock of Nike Air Max 270 to 60")'
            }
          }
        }
      }
    ]
  };
});

const formatResult = (data, isError = false) => ({
  isError,
  content: [
    {
      type: 'text',
      text: typeof data === 'string' ? data : JSON.stringify(data, null, 2)
    }
  ]
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;

  try {
    const headers = await requireMcpAuth();

    if (name === 'get_catalog') {
      const params = {};
      if (args.category) params.category = args.category;
      if (args.search) params.search = args.search;
      const res = await apiClient.get('/api/agent/catalog', { params, headers });
      return formatResult(res.data);
    }

    if (name === 'get_inventory_metrics') {
      const res = await apiClient.get('/api/agent/inventory', { headers });
      return formatResult(res.data);
    }

    if (name === 'update_stock') {
      const res = await apiClient.post('/api/agent/inventory/update', {
        sku: args.sku,
        name: args.name,
        stock: args.stock,
        price: args.price
      }, { headers });
      return formatResult(res.data);
    }

    if (name === 'create_product') {
      const res = await apiClient.post('/api/agent/products', {
        name: args.name,
        price: args.price,
        stock: args.stock ?? 20,
        category: args.category || 'Footwear',
        brand: args.brand || 'Nike',
        sku: args.sku
      }, { headers });
      return formatResult(res.data);
    }

    if (name === 'run_prompt_command') {
      const res = await apiClient.post('/api/prompt/execute', {
        prompt: args.prompt
      }, { headers });
      return formatResult(res.data);
    }

    return formatResult({ error: `Unknown tool: ${name}` }, true);
  } catch (err) {
    const status = err.response?.status;
    const payload = err.response?.data || { message: err.message };
    return formatResult(
      {
        error: true,
        status: status || 500,
        details: payload
      },
      true
    );
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`DevStore MCP Server connected (API: ${API_BASE_URL})`);
}

main().catch((err) => {
  console.error('Fatal MCP server error:', err);
  process.exit(1);
});
