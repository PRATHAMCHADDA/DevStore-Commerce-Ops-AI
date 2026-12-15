import React, { useState } from 'react';
import axios from 'axios';
import { X, Wand2, Upload, Globe, CheckCircle } from 'lucide-react';

export const BrandSetupModal = ({ isOpen, onClose, currentConfig, onSuccess, onOpenAgentPortal, showToast }) => {
  const [brandName, setBrandName] = useState(currentConfig?.brandName || 'Nike D2C');
  const [storeUrl, setStoreUrl] = useState(currentConfig?.storeUrl || 'https://www.nike.com');
  const [mode, setMode] = useState('merge');
  const [useSampleData, setUseSampleData] = useState(false);
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append('brandName', brandName);
      formData.append('storeUrl', storeUrl);
      formData.append('mode', mode);
      formData.append('useSampleData', String(useSampleData));
      if (file) {
        formData.append('file', file);
      }

      const res = await axios.post('/api/brand/setup', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setResult(res.data);
      showToast?.(res.data.message || 'Brand setup completed!');
      onSuccess?.(res.data.brandConfig);
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Brand setup failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[999] flex items-center justify-center p-4">
      <div className="max-w-lg w-full rounded-3xl p-7 border border-slate-700/80 bg-slate-900 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Wand2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-white text-base">Brand Setup Wizard</h3>
              <p className="text-[11px] text-slate-400">Provision D2C Admin Store &amp; Live Agentic JSON Endpoints</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white border-0 bg-transparent cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-300 uppercase">Brand Name</label>
            <input
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="e.g., Nike or Blackberrys"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-300 uppercase">D2C Store URL</label>
            <div className="relative">
              <Globe className="w-4 h-4 absolute left-3.5 top-3 text-slate-500" />
              <input
                type="url"
                value={storeUrl}
                onChange={(e) => setStoreUrl(e.target.value)}
                placeholder="https://www.nike.com"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-300 uppercase">Catalog Mode</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none cursor-pointer"
              >
                <option value="merge">Merge / Upsert SKUs</option>
                <option value="replace">Replace Entire Catalog</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-300 uppercase">Sample Data</label>
              <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useSampleData}
                  onChange={(e) => setUseSampleData(e.target.checked)}
                  className="accent-blue-500"
                />
                <span>Use sample_inventory.xlsx</span>
              </label>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-300 uppercase">Upload Brand Excel / CSV (Optional)</label>
            <label className="flex items-center justify-center gap-2 p-4 rounded-2xl border border-dashed border-slate-700 bg-slate-950/60 hover:border-blue-500/60 cursor-pointer text-xs text-slate-300">
              <Upload className="w-4 h-4 text-blue-400" />
              <span>{file ? file.name : 'Choose .xlsx or .csv inventory spreadsheet'}</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary flex-1 py-2.5 text-xs cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary flex-1 py-2.5 text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Wand2 className="w-4 h-4" />
              <span>{submitting ? 'Provisioning...' : 'Provision Brand & JSON API'}</span>
            </button>
          </div>
        </form>

        {result && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-400 font-bold">
              <CheckCircle className="w-4 h-4" />
              <span>{result.message}</span>
            </div>
            <div className="text-slate-300 font-mono text-[11px] space-y-1">
              <div>Catalog Endpoint: {result.agentEndpoints?.catalog}</div>
              <div>Manifest Endpoint: {result.agentEndpoints?.manifest}</div>
              <div>Total SKUs Live: {result.totalProducts}</div>
            </div>
            {onOpenAgentPortal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAgentPortal();
                }}
                className="mt-2 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold border-0 cursor-pointer"
              >
                Open Live Agentic Portal &rarr;
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
