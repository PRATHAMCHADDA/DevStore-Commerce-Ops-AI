# DevStore — Agentic D2C E-Commerce Admin & Inventory Management System

An **Admin-Only D2C Inventory Control Plane** (seeded with a **Nike D2C** catalog) combining Human RBAC, Excel/CSV workflows, an AI Command & Prompt Studio, an Agentic JSON API layer, and a standalone 5-tool **Model Context Protocol (MCP)** server — all running **zero-setup** locally via `jsonDb.js` and SQLite.

---

## Live Deployed Links & Repository Structure

| Component | Live URL / Path | Description |
| :--- | :--- | :--- |
| **Live Admin Web App** | **https://devstore-commerce-ops-ai.vercel.app** (`client/`) | Admin-only React UI (`/login`, `/admin`, `/agent-portal`) |
| **Live Agentic JSON Base URL** | **https://devstore-commerce-ops-ai.vercel.app/api/agent** (`server/`) | Express RBAC API, Prompt Engine, Excel & Agentic JSON endpoints |
| **MCP Server (Local Stdio)** | `mcp-server/index.js` ([`mcp-server/mcp.json`](mcp-server/mcp.json)) | Runs locally via stdio (point `DEVSTORE_API_URL` to `https://devstore-commerce-ops-ai.vercel.app` or `http://localhost:5000`) |
| **Sample Spreadsheets** | [`sample-data/`](sample-data/) | Pre-built `sample_inventory.xlsx` & `sample_inventory.csv` |
| **Architecture & RBAC Docs** | [`docs/`](docs/) | `architecture.md`, `architecture.svg`, `auth-rbac.md`, `setup-prompt.md` |

---

## Tech Stack
- **Backend (`server/`):** Node.js, Express, `jsonDb.js` (JSON collection persistence), SQLite (Sequelize analytics), JWT + `bcryptjs`, `xlsx`, `multer`
- **Frontend (`client/`):** React 19, Vite, Tailwind CSS (`#0F172A` dark slate), Recharts, Lucide Icons, Axios
- **MCP Server (`mcp-server/`):** `@modelcontextprotocol/sdk` (Stdio transport), Axios
- **Docs & Automation:** [`docs/architecture.md`](docs/architecture.md), [`docs/auth-rbac.md`](docs/auth-rbac.md), [`docs/setup-prompt.md`](docs/setup-prompt.md), [`scripts/setup-brand.js`](scripts/setup-brand.js)

---

## Step-by-Step Local Setup

### 1. Install Dependencies
```bash
# Root monorepo + server + client
npm run install-all

# MCP server
npm install --prefix mcp-server
```

### 2. Run Backend & Frontend Together (Zero-Config)
```bash
npm run dev
```
- **Admin UI:** `http://localhost:5173` (root `/` redirects directly to `/login`, or `/admin` when authenticated)
- **Backend API:** `http://localhost:5000`

### 3. Run Standalone MCP Server (Local Stdio)
The MCP server runs locally over stdio (no separate remote MCP URL required) and authenticates against the backend via `x-agent-api-key`:

```bash
# Start MCP stdio server directly
npm start --prefix mcp-server

# Or inspect/test all 5 tools interactively in the browser via MCP Inspector against the live Vercel backend:
DEVSTORE_API_URL=https://devstore-commerce-ops-ai.vercel.app DEVSTORE_AGENT_API_KEY=devstore_agent_key_2026 npx @modelcontextprotocol/inspector node mcp-server/index.js
```

Or point any MCP client (Claude Desktop, Cursor, Antigravity) to [`mcp-server/mcp.json`](mcp-server/mcp.json).

**Exposed MCP Tools (5):**
1. `get_catalog` — Filter/fetch structured JSON products (`category`, `search`)
2. `get_inventory_metrics` — Fetch inventory valuation, low-stock alerts, and category totals
3. `update_stock` — Update SKU stock/price (requires `agent_operator` key; `403` for `agent_viewer`)
4. `create_product` — Create a new D2C SKU (requires `agent_operator` key; `403` for `agent_viewer`)
5. `run_prompt_command` — Execute natural-language inventory/dashboard commands via `/api/prompt/execute`

### 4. Automated Brand Setup CLI (Optional)
```bash
node scripts/setup-brand.js --brand "Nike D2C" --url "https://www.nike.com" --file "./sample-data/sample_inventory.xlsx"
```

---

## Test Credentials Table

### Human RBAC Accounts (`/login`)
| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **`admin`** | `admin@devstore.com` | `Admin@123` | Full CRUD, user/agent management, Excel import/export, Prompt CRUD, Brand Setup |
| **`manager`** | `manager@devstore.com` | `Manager@123` | Inventory & stock updates, Excel import/export, Prompt inventory commands |
| **`analyst`** | `analyst@devstore.com` | `Analyst@123` | Read-only inventory/sales access, Excel download, Prompt dashboards (`403` on writes) |

### AI Agent Accounts (`/api/agent/...` & `/agent-portal`)
| Agent ID | API Key (`x-agent-api-key`) | Role | Permissions |
| :--- | :--- | :--- | :--- |
| `agent-inventory-bot` | `devstore_agent_key_2026` | `agent_operator` | Read catalog/inventory/sales + write stock/prices/products + Prompt execute |
| `agent-auditor-bot` | `devstore_readonly_key_2026` | `agent_viewer` | Read-only JSON endpoints (`403 Forbidden` on write requests) |

---

## Example AI Prompt Studio Commands (`POST /api/prompt/execute`)

| Category | Example Prompt |
| :--- | :--- |
| **Create** | `Add product Nike Air Zoom Pegasus price 140 stock 30 category Footwear` |
| **Read** | `Show low stock items under 15` |
| **Update** | `Update stock of Nike Air Max 270 to 60` or `Set price of Tech Fleece Hoodie to 110` |
| **Delete** | `Delete product Nike Air Max 270` |
| **Prompt Upload** | `Upload inventory` (opens upload modal) or `Load sample inventory excel` (imports `sample-data/sample_inventory.xlsx`) |
| **Prompt Download** | `Export inventory to excel` or `Download sales report` |
| **Dashboards** | `Generate sales and inventory dashboard` / `Show revenue by category` / `Show low stock alert chart` |

---

## Sample `curl` Commands for Agentic JSON API

### 1. Discover Agent Manifest
```bash
curl -s http://localhost:5000/api/agent/manifest
```

### 2. Agent Login (Scoped JWT)
```bash
curl -s -X POST http://localhost:5000/api/agent/login \
  -H "Content-Type: application/json" \
  -d '{"agentId":"agent-inventory-bot","apiKey":"devstore_agent_key_2026"}'
```

### 3. Read Structured Catalog (`x-agent-api-key`)
```bash
curl -s http://localhost:5000/api/agent/catalog \
  -H "x-agent-api-key: devstore_agent_key_2026"
```

### 4. Update Inventory Stock (`agent_operator` -> `200 OK`)
```bash
curl -s -X POST http://localhost:5000/api/agent/inventory/update \
  -H "Content-Type: application/json" \
  -H "x-agent-api-key: devstore_agent_key_2026" \
  -d '{"sku":"NK-FTW-270","stock":60}'
```

### 5. Verify Read-Only Agent Enforcement (`agent_viewer` -> `403 Forbidden`)
```bash
curl -i -X POST http://localhost:5000/api/agent/inventory/update \
  -H "Content-Type: application/json" \
  -H "x-agent-api-key: devstore_readonly_key_2026" \
  -d '{"sku":"NK-FTW-270","stock":99}'
```
