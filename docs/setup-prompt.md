# Reusable Brand Setup Prompt & Workflow (`setup-prompt.md`)

Use this prompt and automated workflow to onboard any D2C brand (e.g., **Nike**, **Blackberrys**) from its storefront URL and Excel/CSV inventory spreadsheet into both the **Admin-Only E-Commerce Inventory System** and its **Agentic JSON + MCP Layer**.

---

## Reusable Generation / Provisioning Prompt

> **"Initialize an Admin-Only D2C E-Commerce Inventory & Agentic Control Plane for brand `<BRAND_NAME>` (`<STORE_URL>`) using `<EXCEL_OR_CSV_PATH>`:**
> 1. **Parse and upsert all SKUs (`sku`, `name`, `category`, `brand`, `price`, `stock`, `sold`, `revenue`) into `server/utils/jsonDb.js`.**
> 2. **Provision 3 Human RBAC roles (`admin`, `manager`, `analyst`) and 2 AI Agent identities (`agent_operator`, `agent_viewer`).**
> 3. **Expose Admin-Only UI (`/login` → `/admin`) with Excel Import/Export, AI Prompt Studio (`POST /api/prompt/execute`), and live KPI dashboards.**
> 4. **Publish Agentic JSON endpoints (`/api/agent/manifest`, `/api/agent/catalog`, `/api/agent/inventory`, `/api/agent/sales`, `/api/agent/inventory/update`) and connect the 5-tool MCP Server (`mcp-server/index.js`)."**

---

## Step-by-Step Automated Workflow

### Option A: Automated CLI Script (`scripts/setup-brand.js`)
Run from the repository root to initialize any D2C brand and ingest an Excel/CSV file directly into `jsonDb.js`:

```bash
node scripts/setup-brand.js \
  --brand "Nike D2C" \
  --url "https://www.nike.com" \
  --file "./sample-data/sample_inventory.xlsx"
```

Add `--replace` if you want to wipe the previous catalog before importing the new brand's spreadsheet:

```bash
node scripts/setup-brand.js \
  --brand "Blackberrys" \
  --url "https://blackberrys.com" \
  --file "./sample-data/sample_inventory.csv" \
  --replace
```

### Option B: Interactive UI Brand Setup Wizard
1. Sign in at `http://localhost:5173/login` as `admin@devstore.com` / `Admin@123` (or `manager@devstore.com`).
2. Click **Brand Setup Wizard** in the top header bar.
3. Enter **Brand Name**, **Store URL**, choose **Merge** or **Replace**, and upload an `.xlsx`/`.csv` file (or check **Use sample_inventory.xlsx**).
4. Click **Provision Brand & JSON API** — the backend executes `POST /api/brand/setup` and immediately updates `/api/agent/manifest` and `/api/agent/catalog`.
