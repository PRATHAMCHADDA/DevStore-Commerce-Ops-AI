import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';

import { Login } from './pages/Login';
import { ForgotPassword } from './pages/ForgotPassword';
import { ResetPassword } from './pages/ResetPassword';
import { AdminPanel } from './pages/AdminPanel';

const ALLOWED_ROLES = ['admin', 'manager', 'analyst'];

const RootRedirect = () => {
  const { user, authLoading } = useApp();
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (user && ALLOWED_ROLES.includes(user.role)) {
    return <Navigate to="/admin" replace />;
  }
  return <Navigate to="/login" replace />;
};

const AdminPortalRoute = ({ children }) => {
  const { user, authLoading } = useApp();
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!user || !ALLOWED_ROLES.includes(user.role)) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

const GuestRoute = ({ children }) => {
  const { user, authLoading } = useApp();
  if (authLoading) return null;
  if (user && ALLOWED_ROLES.includes(user.role)) {
    return <Navigate to="/admin" replace />;
  }
  return children;
};

function AppRoutes() {
  return (
    <Router>
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-dark-bg transition-colors duration-300">
        <Navbar />
        <main className="flex-1">
          <Routes>
            {/* Strict Admin-Only Entry: / redirects directly to /login or /admin */}
            <Route path="/" element={<RootRedirect />} />

            {/* Auth routes */}
            <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
            <Route path="/forgot-password" element={<GuestRoute><ForgotPassword /></GuestRoute>} />
            <Route path="/reset-password" element={<GuestRoute><ResetPassword /></GuestRoute>} />

            {/* Admin & Agentic Portal routes */}
            <Route path="/admin" element={<AdminPortalRoute><AdminPanel /></AdminPortalRoute>} />
            <Route path="/admin/*" element={<AdminPortalRoute><AdminPanel /></AdminPortalRoute>} />
            <Route path="/agent-portal" element={<AdminPortalRoute><AdminPanel initialTab="agent-portal" /></AdminPortalRoute>} />

            {/* Eliminate public storefront routes by redirecting to admin entry */}
            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </Router>
  );
}

function App() {
  return (
    <AppProvider>
      <AppRoutes />
    </AppProvider>
  );
}

export default App;
