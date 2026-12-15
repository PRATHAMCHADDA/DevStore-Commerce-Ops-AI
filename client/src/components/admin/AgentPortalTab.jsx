import React, { useState } from 'react';
import axios from 'axios';
import {
  Bot,
  KeyRound,
  Play,
  Copy,
  Check,
  ShieldCheck,
  ShieldAlert,
  Code2,
  Send
} from 'lucide-react';

const DEMO_AGENTS = [
  {
    agentId: 'agent-inventory-bot',
    apiKey: 'devstore_agent_key_2026',
    role: 'agent_operator',
    label: 'Operator Bot (Read + Write)',
    badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
  },
  {
    agentId: 'agent-auditor-bot',
    apiKey: 'devstore_readonly_key_2026',
    role: 'agent_viewer',
    label: 'Auditor Bot (Read-Only)',
    badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30'
  }
];

const AGENT_ENDPOINTS = [
  { method: 'GET', path: '/api/agent/manifest', auth: 'Public / Discovery', desc: 'Machine-readable schema & capabilities manifest' },
  { method: 'GET', path: '/api/agent/catalog', auth: 'Agent Auth', desc: 'Structured JSON product catalog with SKU, price & stock' },
  { method: 'GET', path: '/api/agent/inventory', auth: 'Agent Auth', desc: 'Valuation, low-stock alerts & category breakdown' },
  { method: 'GET', path: '/api/agent/sales', auth: 'Agent Auth', desc: 'Order & revenue metrics in clean JSON' },
  {
    method: 'POST',
    path: '/api/agent/inventory/update',
    auth: 'agent_operator only (403 for agent_viewer)',
    desc: 'Update stock or price by SKU or product name',
    defaultBody: JSON.stringify({ sku: 'NK-FTW-270', stock: 55 }, null, 2)
  },
  {
    method: 'POST',
    path: '/api/agent/products',
    auth: 'agent_operator only (403 for agent_viewer)',
    desc: 'Create a new D2C SKU via Agent JSON API',
    defaultBody: JSON.stringify({ sku: 'NK-FTW-INF', name: 'Nike InfinityRN 4', price: 160, stock: 22, category: 'Footwear', brand: 'Nike' }, null, 2)
  }
];

export const AgentPortalTab = ({ showToast }) => {
  const [agentId, setAgentId] = useState('agent-inventory-bot');
  const [apiKey, setApiKey] = useState('devstore_agent_key_2026');
  const [authMode, setAuthMode] = useState('apiKey'); // 'apiKey' or 'jwt'
  const [agentJwt, setAgentJwt] = useState('');
  const [loggedInAgent, setLoggedInAgent] = useState(null);

  const [selectedEndpoint, setSelectedEndpoint] = useState(AGENT_ENDPOINTS[1]);
  const [requestBody, setRequestBody] = useState(
    JSON.stringify({ sku: 'NK-FTW-270', stock: 55 }, null, 2)
  );
  const [simLoading, setSimLoading] = useState(false);
  const [simResponse, setSimResponse] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5000';

  const copyText = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast?.('Copied to clipboard.');
    setTimeout(() => setCopiedId(''), 1800);
  };

  const handleAgentLogin = async () => {
    setSimLoading(true);
    try {
      const res = await axios.post('/api/agent/login', { agentId, apiKey });
      setAgentJwt(res.data.token);
      setLoggedInAgent(res.data.agent);
      setAuthMode('jwt');
      setSimResponse({
        status: res.status,
        endpoint: 'POST /api/agent/login',
        body: res.data
      });
      showToast?.(`Authenticated as ${res.data.agent.agentId} (${res.data.agent.role})`);
    } catch (err) {
      setSimResponse({
        status: err.response?.status || 401,
        endpoint: 'POST /api/agent/login',
        body: err.response?.data || { message: err.message }
      });
      showToast?.(err.response?.data?.message || 'Agent login failed.', 'error');
    } finally {
      setSimLoading(false);
    }
  };

  const handleExecuteEndpoint = async () => {
    setSimLoading(true);
    try {
      const headers = {};
      if (authMode === 'jwt' && agentJwt) {
        headers.Authorization = `Bearer ${agentJwt}`;
      } else {
        headers['x-agent-api-key'] = apiKey;
      }

      let res;
      if (selectedEndpoint.method === 'GET') {
        res = await axios.get(selectedEndpoint.path, { headers });
      } else {
        const parsed = requestBody.trim() ? JSON.parse(requestBody) : {};
        res = await axios.post(selectedEndpoint.path, parsed, { headers });
      }

      setSimResponse({
        status: res.status,
        endpoint: `${selectedEndpoint.method} ${selectedEndpoint.path}`,
        body: res.data
      });
      showToast?.(`${selectedEndpoint.method} ${selectedEndpoint.path} → ${res.status}`);
    } catch (err) {
      const status = err.response?.status || 500;
      setSimResponse({
        status,
        endpoint: `${selectedEndpoint.method} ${selectedEndpoint.path}`,
        body: err.response?.data || { message: err.message }
      });
      showToast?.(err.response?.data?.message || `HTTP ${status}`, 'error');
    } finally {
      setSimLoading(false);
    }
  };

  const curlCatalog = `curl -s ${origin.replace(':5173', ':5000')}/api/agent/catalog \\\n  -H "x-agent-api-key: ${apiKey}"`;
  const curlUpdate = `curl -X POST ${origin.replace(':5173', ':5000')}/api/agent/inventory/update \\\n  -H "Content-Type: application/json" \\\n  -H "x-agent-api-key: ${apiKey}" \\\n  -d '{"sku":"NK-FTW-270","stock":60}'`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Bot className="h-5 w-5 text-emerald-400" />
            Agentic JSON Portal &amp; Live Simulator
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Machine-readable JSON API layer for AI agents &amp; MCP servers with scoped JWT + <code className="text-emerald-400">x-agent-api-key</code> RBAC.
          </p>
        </div>
        {loggedInAgent && (
          <span className="text-[11px] font-bold px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            JWT Active: {loggedInAgent.agentId} ({loggedInAgent.role})
          </span>
        )}
      </div>

      {/* Live Endpoint Directory + Curl Snippets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass p-5 rounded-3xl border border-slate-800 space-y-3">
          <h3 className="text-xs font-extrabold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <Code2 className="h-4 w-4 text-blue-400" />
            Agentic JSON Endpoints
          </h3>
          <div className="space-y-2">
            {AGENT_ENDPOINTS.map((ep) => (
              <div
                key={ep.path}
                onClick={() => {
                  setSelectedEndpoint(ep);
                  if (ep.defaultBody) setRequestBody(ep.defaultBody);
                }}
                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                  selectedEndpoint.path === ep.path
                    ? 'bg-blue-600/10 border-blue-500/50'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${
                      ep.method === 'GET' ? 'bg-blue-500/15 text-blue-400' : 'bg-purple-500/15 text-purple-400'
                    }`}>
                      {ep.method}
                    </span>
                    <code className="text-xs font-mono text-white">{ep.path}</code>
                  </div>
                  <span className="text-[10px] text-slate-400">{ep.auth}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">{ep.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Copyable cURL Snippets */}
        <div className="glass p-5 rounded-3xl border border-slate-800 space-y-4">
          <h3 className="text-xs font-extrabold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-emerald-400" />
            Copyable Agent cURL Commands
          </h3>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-400">Read Structured Catalog</span>
              <button
                type="button"
                onClick={() => copyText('curl1', curlCatalog)}
                className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1 bg-transparent border-0 cursor-pointer"
              >
                {copiedId === 'curl1' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                Copy
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-emerald-300 font-mono overflow-x-auto">
              {curlCatalog}
            </pre>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-400">Update Stock (Operator Only / 403 for Viewer)</span>
              <button
                type="button"
                onClick={() => copyText('curl2', curlUpdate)}
                className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1 bg-transparent border-0 cursor-pointer"
              >
                {copiedId === 'curl2' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                Copy
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-blue-300 font-mono overflow-x-auto">
              {curlUpdate}
            </pre>
          </div>
        </div>
      </div>

      {/* Interactive Agent Simulator */}
      <div className="glass p-6 rounded-3xl border border-slate-800 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-sm font-extrabold text-white">Interactive Agent Simulator</h3>
            <p className="text-xs text-slate-400">
              Switch between <code className="text-emerald-400">agent_operator</code> and <code className="text-amber-400">agent_viewer</code> to verify live RBAC enforcement.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {DEMO_AGENTS.map((ag) => (
              <button
                key={ag.agentId}
                type="button"
                onClick={() => {
                  setAgentId(ag.agentId);
                  setApiKey(ag.apiKey);
                  setAgentJwt('');
                  setLoggedInAgent(null);
                  setAuthMode('apiKey');
                }}
                className={`text-[11px] font-bold px-3 py-1.5 rounded-xl border cursor-pointer transition-all ${
                  agentId === ag.agentId ? ag.badge : 'bg-slate-900 text-slate-400 border-slate-800'
                }`}
              >
                {ag.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase">Agent ID</label>
            <input
              type="text"
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase">x-agent-api-key</label>
            <input
              type="text"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase">Auth Mode</label>
            <select
              value={authMode}
              onChange={(e) => setAuthMode(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none cursor-pointer"
            >
              <option value="apiKey">Header: x-agent-api-key</option>
              <option value="jwt" disabled={!agentJwt}>Bearer JWT {agentJwt ? '(Ready)' : '(Login first)'}</option>
            </select>
          </div>
          <button
            type="button"
            onClick={handleAgentLogin}
            disabled={simLoading}
            className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Agent Login (Get JWT)</span>
          </button>
        </div>

        {selectedEndpoint.method === 'POST' && (
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase">JSON Request Payload</label>
            <textarea
              rows={4}
              value={requestBody}
              onChange={(e) => setRequestBody(e.target.value)}
              className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-blue-300 focus:outline-none focus:border-blue-500"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            Selected Call: <span className="font-mono font-bold text-blue-400">{selectedEndpoint.method} {selectedEndpoint.path}</span>
          </div>
          <button
            type="button"
            onClick={handleExecuteEndpoint}
            disabled={simLoading}
            className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold flex items-center gap-2 border-0 cursor-pointer shadow-lg shadow-emerald-500/20"
          >
            {simLoading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Play className="w-4 h-4" />}
            <span>Execute Live Request</span>
          </button>
        </div>

        {simResponse && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-slate-400">{simResponse.endpoint}</span>
              <span className={`text-[11px] font-extrabold px-3 py-1 rounded-full flex items-center gap-1.5 ${
                simResponse.status >= 400
                  ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                  : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              }`}>
                {simResponse.status >= 400 ? <ShieldAlert className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                HTTP {simResponse.status}
              </span>
            </div>
            <pre className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 max-h-80 overflow-auto">
              {JSON.stringify(simResponse.body, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
