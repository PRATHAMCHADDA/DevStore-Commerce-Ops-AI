import React, { useState } from 'react';
import axios from 'axios';
import {
  Sparkles,
  Send,
  Terminal,
  AlertTriangle,
  CheckCircle,
  Download,
  Upload,
  BarChart3,
  Package,
  ShieldAlert,
  TrendingUp,
  DollarSign
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';

const PROMPT_PRESETS = [
  { label: 'Show Low Stock (<15)', prompt: 'Show low stock items under 15', tag: 'READ' },
  { label: 'Generate Dashboard', prompt: 'Generate sales and inventory dashboard', tag: 'DASHBOARD' },
  { label: 'Revenue by Category', prompt: 'Show revenue by category', tag: 'DASHBOARD' },
  { label: 'Low Stock Chart', prompt: 'Show low stock alert chart', tag: 'DASHBOARD' },
  { label: 'Add Pegasus Product', prompt: 'Add product Nike Air Zoom Pegasus Turbo price 180 stock 25 category Footwear', tag: 'CREATE' },
  { label: 'Update Air Max Stock', prompt: 'Update stock of Nike Air Max 270 to 60', tag: 'UPDATE' },
  { label: 'Set Hoodie Price', prompt: 'Set price of Tech Fleece Hoodie to 110', tag: 'UPDATE' },
  { label: 'Load Sample Excel', prompt: 'Load sample inventory excel', tag: 'UPLOAD' },
  { label: 'Open Upload Modal', prompt: 'Upload inventory', tag: 'UPLOAD' },
  { label: 'Download Sales Report', prompt: 'Download sales report', tag: 'DOWNLOAD' }
];

export const PromptStudioTab = ({ userRole, onOpenUploadModal, onRefreshProducts, onDownloadExcel, showToast }) => {
  const [promptInput, setPromptInput] = useState('');
  const [executing, setExecuting] = useState(false);
  const [history, setHistory] = useState([]);
  const [activeResult, setActiveResult] = useState(null);

  const runPrompt = async (textToRun) => {
    const query = (textToRun ?? promptInput).trim();
    if (!query) return;

    setExecuting(true);
    const startedAt = Date.now();
    try {
      const res = await axios.post('/api/prompt/execute', { prompt: query });
      const data = res.data;
      const elapsed = Date.now() - startedAt;

      const entry = {
        id: Date.now(),
        prompt: query,
        status: 200,
        elapsed,
        data
      };
      setActiveResult(entry);
      setHistory(prev => [entry, ...prev].slice(0, 12));

      if (data.action === 'OPEN_UPLOAD_MODAL') {
        onOpenUploadModal?.();
      } else if (data.action === 'DOWNLOAD_EXCEL') {
        await onDownloadExcel?.();
      } else if (['PRODUCT_CREATED', 'PRODUCT_UPDATED', 'PRODUCT_DELETED', 'IMPORTED_SAMPLE'].includes(data.action)) {
        onRefreshProducts?.();
      }

      showToast?.(data.summary || 'Prompt executed.');
    } catch (err) {
      const status = err.response?.status || 500;
      const message = err.response?.data?.message || 'Prompt execution failed.';
      const elapsed = Date.now() - startedAt;

      const errorEntry = {
        id: Date.now(),
        prompt: query,
        status,
        elapsed,
        error: message
      };
      setActiveResult(errorEntry);
      setHistory(prev => [errorEntry, ...prev].slice(0, 12));
      showToast?.(message, 'error');
    } finally {
      setExecuting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runPrompt();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-purple-400" />
            AI Command &amp; Prompt Studio
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Execute natural-language CRUD, Excel import/export, and live KPI dashboard generation via <code className="text-blue-400">POST /api/prompt/execute</code>.
          </p>
        </div>
        <span className={`text-[10px] font-extrabold uppercase px-3 py-1.5 rounded-full border w-fit ${
          userRole === 'analyst'
            ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
            : 'bg-purple-500/10 text-purple-300 border-purple-500/30'
        }`}>
          Active RBAC: {userRole} {userRole === 'analyst' ? '(Read & Dashboards Only)' : '(Full Prompt Access)'}
        </span>
      </div>

      {/* Command Bar */}
      <form onSubmit={handleSubmit} className="glass p-4 rounded-2xl border border-slate-200/50 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Terminal className="w-4 h-4 absolute left-3.5 top-3.5 text-purple-400" />
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder='Try: "Update stock of Nike Air Max 270 to 60" or "Generate sales and inventory dashboard"'
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950/90 border border-slate-800 text-white text-xs focus:outline-none focus:border-purple-500"
            />
          </div>
          <button
            type="submit"
            disabled={executing}
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-purple-500/20 cursor-pointer border-0 disabled:opacity-50"
          >
            {executing ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span>Execute Prompt</span>
          </button>
        </div>

        {/* Preset Chips */}
        <div className="flex flex-wrap gap-2">
          {PROMPT_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setPromptInput(preset.prompt);
                runPrompt(preset.prompt);
              }}
              className="text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700/80 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-slate-900 text-blue-400">
                {preset.tag}
              </span>
              <span>{preset.label}</span>
            </button>
          ))}
        </div>
      </form>

      {/* Active Result Renderer */}
      {activeResult && (
        <div className="glass p-6 rounded-3xl border border-slate-200/50 dark:border-slate-800 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              {activeResult.error ? (
                <ShieldAlert className="h-5 w-5 text-red-400" />
              ) : (
                <CheckCircle className="h-5 w-5 text-emerald-400" />
              )}
              <div>
                <p className="text-xs font-bold text-white">
                  {activeResult.error ? activeResult.error : activeResult.data?.summary}
                </p>
                <p className="text-[11px] text-slate-400">
                  Prompt: &ldquo;{activeResult.prompt}&rdquo; · Intent: <span className="text-blue-400 font-semibold">{activeResult.data?.intent || 'BLOCKED'}</span> · {activeResult.elapsed}ms
                </p>
              </div>
            </div>
            <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full ${
              activeResult.status >= 400
                ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
            }`}>
              HTTP {activeResult.status}
            </span>
          </div>

          {/* 1. Dashboard Renderer */}
          {activeResult.data?.action === 'RENDER_DASHBOARD' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
                  <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
                    <span>Total Revenue</span>
                    <DollarSign className="h-4 w-4 text-emerald-400" />
                  </div>
                  <p className="text-xl font-extrabold text-white mt-1">
                    ${activeResult.data.kpis?.totalRevenue?.toLocaleString()}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
                  <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
                    <span>Inventory Valuation</span>
                    <TrendingUp className="h-4 w-4 text-blue-400" />
                  </div>
                  <p className="text-xl font-extrabold text-white mt-1">
                    ${activeResult.data.kpis?.inventoryValuation?.toLocaleString()}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
                  <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
                    <span>Total Stock Units</span>
                    <Package className="h-4 w-4 text-indigo-400" />
                  </div>
                  <p className="text-xl font-extrabold text-white mt-1">
                    {activeResult.data.kpis?.totalStockUnits?.toLocaleString()} ({activeResult.data.kpis?.totalProducts} SKUs)
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
                  <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
                    <span>Low Stock Alerts</span>
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                  </div>
                  <p className="text-xl font-extrabold text-amber-400 mt-1">
                    {activeResult.data.kpis?.lowStockCount}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Revenue by Category Chart */}
                <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800">
                  <h4 className="text-xs font-extrabold text-slate-200 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-blue-400" />
                    Revenue &amp; Units Sold by Category
                  </h4>
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={activeResult.data.charts?.revenueByCategory || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '12px', fontSize: '12px' }} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="revenue" name="Revenue ($)" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="stock" name="Stock Units" fill="#10b981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Low Stock Alert Progress Bars OR Top Products */}
                <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
                  <h4 className="text-xs font-extrabold text-slate-200 uppercase tracking-wider mb-2 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                    {activeResult.data.chartType === 'low_stock' ? 'Critical Low Stock Items' : 'Low Stock & Top Revenue Breakdown'}
                  </h4>
                  {(activeResult.data.charts?.lowStockItems || []).length > 0 ? (
                    <div className="space-y-3">
                      {activeResult.data.charts.lowStockItems.map((item) => {
                        const pct = Math.min(100, Math.round((item.stock / 20) * 100));
                        return (
                          <div key={item.sku || item.name} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-semibold text-slate-200 truncate max-w-[220px]">
                                {item.name} <span className="text-slate-500">({item.sku})</span>
                              </span>
                              <span className="font-extrabold text-amber-400">{item.stock} left</span>
                            </div>
                            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${item.stock <= 8 ? 'bg-red-500' : 'bg-amber-500'}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">All SKUs are healthy above the low-stock threshold.</p>
                  )}

                  {activeResult.data.chartType !== 'low_stock' && (
                    <div className="pt-3 border-t border-slate-800">
                      <p className="text-[11px] font-bold text-slate-400 uppercase mb-2">Top Products by Revenue</p>
                      <div className="space-y-1.5">
                        {(activeResult.data.charts?.topProducts || []).slice(0, 4).map((p) => (
                          <div key={p.sku || p.fullName} className="flex justify-between text-xs">
                            <span className="text-slate-300 truncate max-w-[210px]">{p.fullName}</span>
                            <span className="font-bold text-emerald-400">${p.revenue?.toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. Query Table Renderer */}
          {activeResult.data?.action === 'SHOW_TABLE' && (
            <div className="overflow-x-auto rounded-2xl border border-slate-800">
              <table className="w-full text-xs">
                <thead className="bg-slate-900 border-b border-slate-800">
                  <tr>
                    {['SKU', 'Name', 'Category', 'Price', 'Stock', 'Sold', 'Revenue'].map((h) => (
                      <th key={h} className="px-4 py-2.5 text-left text-[10px] font-extrabold text-slate-400 uppercase">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {(activeResult.data.products || []).map((p) => (
                    <tr key={p._id || p.sku} className="hover:bg-slate-900/40">
                      <td className="px-4 py-2.5 font-mono text-blue-400">{p.sku}</td>
                      <td className="px-4 py-2.5 font-semibold text-white">{p.name}</td>
                      <td className="px-4 py-2.5 text-slate-400">{p.category}</td>
                      <td className="px-4 py-2.5 font-bold text-blue-400">${p.price}</td>
                      <td className={`px-4 py-2.5 font-bold ${p.stock <= 15 ? 'text-red-400' : 'text-emerald-400'}`}>{p.stock}</td>
                      <td className="px-4 py-2.5 text-slate-300">{p.sold || 0}</td>
                      <td className="px-4 py-2.5 font-bold text-emerald-400">${Number(p.revenue ?? (p.price * (p.sold || 0))).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 3. CRUD / Upload / Download Action Feedback */}
          {['PRODUCT_CREATED', 'PRODUCT_UPDATED', 'PRODUCT_DELETED', 'IMPORTED_SAMPLE', 'DOWNLOAD_EXCEL', 'OPEN_UPLOAD_MODAL'].includes(activeResult.data?.action) && (
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 text-xs text-slate-300 space-y-2">
              {activeResult.data.product && (
                <div className="flex flex-wrap gap-4 items-center justify-between">
                  <div>
                    <span className="font-mono text-blue-400 mr-2">{activeResult.data.product.sku}</span>
                    <span className="font-bold text-white">{activeResult.data.product.name}</span>
                  </div>
                  <div className="flex gap-4">
                    <span>Price: <strong className="text-blue-400">${activeResult.data.product.price}</strong></span>
                    <span>Stock: <strong className="text-emerald-400">{activeResult.data.product.stock}</strong></span>
                    <span>Category: <strong className="text-slate-200">{activeResult.data.product.category}</strong></span>
                  </div>
                </div>
              )}
              {activeResult.data.action === 'DOWNLOAD_EXCEL' && (
                <button
                  type="button"
                  onClick={() => onDownloadExcel?.()}
                  className="btn-primary py-2 px-4 text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Re-download .xlsx Report
                </button>
              )}
              {activeResult.data.action === 'OPEN_UPLOAD_MODAL' && (
                <button
                  type="button"
                  onClick={() => onOpenUploadModal?.()}
                  className="btn-primary py-2 px-4 text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <Upload className="w-4 h-4" /> Open Excel/CSV Importer
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Recent Command History */}
      {history.length > 0 && (
        <div className="glass p-5 rounded-3xl border border-slate-200/50 dark:border-slate-800 space-y-3">
          <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">Recent Prompt Executions</h3>
          <div className="space-y-2">
            {history.map((item) => (
              <div
                key={item.id}
                onClick={() => setActiveResult(item)}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 cursor-pointer text-xs transition-colors"
              >
                <div className="truncate max-w-[70%]">
                  <span className="font-mono text-purple-400 mr-2">&gt;</span>
                  <span className="text-slate-200 font-medium">{item.prompt}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] text-slate-500">{item.elapsed}ms</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    item.status >= 400 ? 'bg-red-500/15 text-red-400' : 'bg-emerald-500/15 text-emerald-400'
                  }`}>
                    {item.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
