import React from 'react';
import { ShieldCheck } from 'lucide-react';

export const Footer = () => {
  return (
    <footer className="bg-slate-900/80 text-slate-400 border-t border-slate-800/80 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-300 font-semibold">
          <ShieldCheck className="h-4 w-4 text-blue-400" />
          <span>DevStore Agentic D2C Inventory &amp; RBAC Control Plane</span>
        </div>
        <div className="flex items-center gap-4 text-slate-500">
          <span>Human RBAC · Prompt Studio · Agentic JSON API · MCP Server</span>
          <span>&copy; {new Date().getFullYear()}</span>
        </div>
      </div>
    </footer>
  );
};
