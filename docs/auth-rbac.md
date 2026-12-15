# Authentication & Role-Based Access Control (RBAC)

DevStore enforces strict separation between **Human Operators** and **AI Agents**, ensuring read-only roles cannot mutate inventory data across UI, Prompt Studio, REST APIs, or MCP tools.

---

## 1. Human RBAC Roles

Authenticated via `POST /api/auth/login` using `bcryptjs` password verification and HTTP-only JWT cookies (`accessToken` + `refreshToken`) or `Authorization: Bearer <token>`.

| Role | Demo Credentials | Inventory Read &amp; Dashboards | Excel Download | Excel Upload | Create / Update SKUs | Delete SKUs &amp; User/Agent Mgmt |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **`admin`** | `admin@devstore.com` / `Admin@123` | Allowed | Allowed | Allowed | Allowed | Allowed |
| **`manager`** | `manager@devstore.com` / `Manager@123` | Allowed | Allowed | Allowed | Allowed | Blocked (`403`) |
| **`analyst`** | `analyst@devstore.com` / `Analyst@123` | Allowed | Allowed | Blocked (`403`) | Blocked (`403`) | Blocked (`403`) |

### Enforcement Details
- `requireAuth`: Verifies JWT cookie or Bearer header and hydrates `req.user.role` from `jsonDb.js` (`user.json`).
- `requireInventoryRead`: Allows `admin`, `manager`, `analyst` (and agent roles when using agent endpoints).
- `requireInventoryWrite`: Allows `admin` and `manager`. Returns `403 Forbidden: Analyst role has read-only permissions` for `analyst`.
- `requireAdmin`: Restricts destructive deletes (`DELETE /api/admin/products/:id`) and user/role mutations (`DELETE /api/admin/users/:id`, `PUT /api/admin/users/:id/role`) to `admin`.
- **Prompt Studio RBAC (`POST /api/prompt/execute`):** Classifies prompt intent before execution; `analyst` is strictly blocked from `CREATE`, `UPDATE`, `DELETE`, and `UPLOAD` intents with `HTTP 403 Forbidden`.

---

## 2. AI Agent Authentication & Roles

AI Agents authenticate via either:
1. **`x-agent-api-key` HTTP header** (stateless service-to-service or MCP server calls), OR
2. **`POST /api/agent/login`** exchanging `{ agentId, apiKey }` for a scoped Agent JWT (`type: 'agent'`).

| Agent ID | API Key | Role | Allowed Endpoints | Blocked Endpoints |
| :--- | :--- | :--- | :--- | :--- |
| `agent-inventory-bot` | `devstore_agent_key_2026` | `agent_operator` | All `GET` + `POST /api/agent/inventory/update`, `POST /api/agent/products`, `POST /api/prompt/execute` | None |
| `agent-auditor-bot` | `devstore_readonly_key_2026` | `agent_viewer` | `GET /api/agent/manifest`, `/catalog`, `/inventory`, `/sales`, read/dashboard prompts | All writes (`POST /api/agent/inventory/update`, `POST /api/agent/products`, write prompts) return **`403 Forbidden`** |

---

## 3. MCP Server Security (`mcp-server/index.js`)

The standalone MCP server communicates with the Express backend over HTTP using `DEVSTORE_AGENT_API_KEY` in the `x-agent-api-key` header:
- Read tools (`get_catalog`, `get_inventory_metrics`) work with either `agent_operator` or `agent_viewer`.
- Write tools (`update_stock`, `create_product`) and mutating `run_prompt_command` calls are validated by `requireAgentOperator` / `requireHumanOrAgentAuth` on the backend; using a viewer key automatically returns a structured `403 Forbidden` MCP tool error.
