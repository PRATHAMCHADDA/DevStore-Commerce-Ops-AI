# System Architecture — DevStore Agentic D2C Inventory System

![Architecture Diagram](./architecture.svg)

## Overview

DevStore transforms a traditional D2C e-commerce backend into an **Admin-Only Inventory Control Plane** with three synchronized access surfaces:

1. **Human Admin UI (`client/`)** — React + Vite + Tailwind (`#0F172A` dark slate) with RBAC login (`/login`), Inventory & Excel Import/Export (`/admin`), **AI Command & Prompt Studio**, **Brand Setup Wizard**, and **Agentic Portal** (`/agent-portal`).
2. **Express RBAC & Prompt Engine (`server/`)** — Enforces human (`admin`, `manager`, `analyst`) and AI agent (`agent_operator`, `agent_viewer`) permissions, parses spreadsheets with `xlsx` + `multer`, executes deterministic NLP commands (with optional `LLM_API_KEY` enhancement), and persists data to local JSON collections (`server/utils/jsonDb.js`) and SQLite analytics (`server/models/sqlModels.js`).
3. **Agentic JSON Layer & MCP Server (`mcp-server/`)** — Serves machine-readable JSON (`/api/agent/manifest`, `/api/agent/catalog`, `/api/agent/inventory`, `/api/agent/sales`, `/api/agent/inventory/update`) and exposes 5 Model Context Protocol (MCP) tools over stdio (`@modelcontextprotocol/sdk`).

## Mermaid Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["1. Human & AI Consumers"]
        UI["Admin-Only React UI\n(Inventory, Prompt Studio, Agent Portal)"]
        MCPClient["External AI / MCP Client\n(Claude, Cursor, Antigravity)"]
        CurlAgent["Automated Agent / cURL\n(x-agent-api-key or Agent JWT)"]
    end

    subgraph MCP["2. MCP Server Layer (mcp-server/)"]
        MCPServer["MCP Stdio Server\nget_catalog | get_inventory_metrics\nupdate_stock | create_product | run_prompt_command"]
    end

    subgraph API["3. Express API & RBAC Gateway (server/)"]
        HumanAuth["Human RBAC Middleware\n(admin | manager | analyst)"]
        AgentAuth["Agent Auth Middleware\n(agent_operator | agent_viewer)"]
        PromptEngine["AI Prompt Engine\nDeterministic NLP + Optional LLM"]
        ExcelSvc["Excel/CSV Engine\n(xlsx + multer)"]
        BrandWizard["Brand Setup Workflow\n(/api/brand/setup & scripts/setup-brand.js)"]
        AgentRoutes["Agentic JSON Endpoints\n/api/agent/{manifest,catalog,inventory,sales,update}"]
    end

    subgraph Storage["4. Zero-Setup Local Storage"]
        JsonDB["jsonDb.js Collections\n(product, user, agent, order, brandconfig)"]
        SQLite["SQLite Analytics\n(Revenue, Analytics, Payments)"]
    end

    UI -->|Cookie / Bearer JWT| HumanAuth
    MCPClient -->|MCP Stdio| MCPServer
    MCPServer -->|x-agent-api-key| AgentAuth
    CurlAgent -->|x-agent-api-key / Agent JWT| AgentAuth

    HumanAuth --> PromptEngine
    HumanAuth --> ExcelSvc
    HumanAuth --> BrandWizard
    AgentAuth --> AgentRoutes
    AgentAuth --> PromptEngine

    PromptEngine --> JsonDB
    ExcelSvc --> JsonDB
    BrandWizard --> JsonDB
    AgentRoutes --> JsonDB
    HumanAuth --> SQLite
```
