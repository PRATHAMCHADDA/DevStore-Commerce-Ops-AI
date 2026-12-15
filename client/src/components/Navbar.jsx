import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import {
  Sun,
  Moon,
  User,
  LogOut,
  LayoutDashboard,
  ShieldCheck,
  Bot,
  Sparkles
} from 'lucide-react';

export const Navbar = () => {
  const { user, logout, darkMode, toggleDarkMode } = useApp();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setDropdownOpen(false);
    navigate('/login');
  };

  const roleBadgeColor = (role) => {
    if (role === 'admin') return 'bg-purple-500/15 text-purple-400 border-purple-500/30';
    if (role === 'manager') return 'bg-blue-500/15 text-blue-400 border-blue-500/30';
    return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
  };

  return (
    <nav className="sticky top-0 z-[100] w-full glass-nav transition-all border-b border-slate-200/50 dark:border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 gap-4">
          {/* Logo */}
          <Link to={user ? '/admin' : '/login'} className="flex items-center gap-3 flex-shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-lg leading-tight tracking-tight bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">
                DevStore Agentic
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                D2C Inventory & AI Control Plane
              </span>
            </div>
          </Link>

          {/* Navigation & Actions */}
          <div className="flex items-center gap-3">
            {user && (
              <div className="hidden md:flex items-center gap-2 mr-2">
                <Link
                  to="/admin"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
                >
                  <LayoutDashboard className="h-4 w-4 text-blue-400" />
                  <span>Inventory Console</span>
                </Link>
                <Link
                  to="/admin?tab=prompt"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
                >
                  <Sparkles className="h-4 w-4 text-purple-400" />
                  <span>Prompt Studio</span>
                </Link>
                <Link
                  to="/agent-portal"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
                >
                  <Bot className="h-4 w-4 text-emerald-400" />
                  <span>Agent Portal</span>
                </Link>
              </div>
            )}

            <button
              onClick={toggleDarkMode}
              title="Toggle theme"
              className="text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white p-2 rounded-xl hover:bg-slate-100/50 dark:hover:bg-slate-800 transition-all cursor-pointer border-0 bg-transparent"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user ? (
              <div className="relative">
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-100/50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <User className="h-4 w-4 text-blue-400" />
                  <span className="text-xs font-semibold max-w-[110px] truncate">
                    {user.name?.split(' ')[0] || user.email}
                  </span>
                  <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${roleBadgeColor(user.role)}`}>
                    {user.role}
                  </span>
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 glass dark:bg-slate-900/95 border border-slate-200/50 dark:border-slate-700/80 rounded-xl shadow-2xl overflow-hidden py-1 z-50">
                    <div className="px-4 py-2.5 border-b border-slate-200/50 dark:border-slate-800">
                      <p className="text-xs font-bold text-slate-800 dark:text-white truncate">{user.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
                    </div>
                    <Link
                      to="/admin"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100/50 dark:hover:bg-slate-800"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      <span>Admin Console</span>
                    </Link>
                    <Link
                      to="/agent-portal"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100/50 dark:hover:bg-slate-800"
                    >
                      <Bot className="h-4 w-4" />
                      <span>Agentic JSON Portal</span>
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-red-400 hover:bg-red-950/30 text-left border-0 border-t border-slate-200/50 dark:border-slate-800 bg-transparent cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className="btn-primary py-2 px-4 text-xs !rounded-xl">
                Admin Sign In
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};
