import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import {
  LayoutDashboard,
  Package,
  Users,
  ShoppingBag,
  Tag,
  TrendingUp,
  AlertTriangle,
  Plus,
  Pencil,
  Trash2,
  X,
  Save,
  Sparkles,
  Bot,
  Upload,
  Download,
  Wand2,
  Globe,
  ShieldCheck,
  Lock
} from 'lucide-react';
import axios from 'axios';
import {
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Legend
} from 'recharts';
import { PromptStudioTab } from '../components/admin/PromptStudioTab';
import { AgentPortalTab } from '../components/admin/AgentPortalTab';
import { BrandSetupModal } from '../components/admin/BrandSetupModal';

const TABS = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'products', label: 'Inventory', icon: Package },
  { key: 'prompt', label: 'AI Prompt Studio', icon: Sparkles },
  { key: 'agent-portal', label: 'Agentic Portal', icon: Bot },
  { key: 'orders', label: 'Orders', icon: ShoppingBag },
  { key: 'users', label: 'Users & Agents', icon: Users },
  { key: 'coupons', label: 'Coupons', icon: Tag }
];

export const AdminPanel = ({ initialTab }) => {
  const { user, showToast } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(initialTab || urlTab || 'dashboard');
  const [loading, setLoading] = useState(false);

  // Sync tab when route or query changes
  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
    else if (urlTab && TABS.some((t) => t.key === urlTab)) setActiveTab(urlTab);
  }, [initialTab, urlTab]);

  const handleSelectTab = (tabKey) => {
    setActiveTab(tabKey);
    if (!initialTab) {
      setSearchParams({ tab: tabKey });
    }
  };

  // Brand config
  const [brandConfig, setBrandConfig] = useState({
    brandName: 'Nike D2C',
    storeUrl: 'https://www.nike.com',
    lowStockThreshold: 15
  });
  const [brandModalOpen, setBrandModalOpen] = useState(false);

  // Stats & Analytics
  const [stats, setStats] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);

  // CRUD data
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [coupons, setCoupons] = useState([]);

  // Product modal
  const [productModal, setProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState({
    sku: '',
    name: '',
    price: '',
    description: '',
    category: 'Footwear',
    brand: 'Nike',
    stock: '',
    sold: '0',
    isFeatured: false,
    images: ''
  });

  // Excel upload modal
  const [excelModalOpen, setExcelModalOpen] = useState(false);
  const [excelFile, setExcelFile] = useState(null);
  const [excelUploading, setExcelUploading] = useState(false);

  // Coupon modal
  const [couponModal, setCouponModal] = useState(false);
  const [couponForm, setCouponForm] = useState({
    code: '',
    discountType: 'percentage',
    discountValue: '',
    minPurchase: '0',
    expiryDate: '',
    usageLimit: '100'
  });

  const userId = user?.id || user?._id;
  const userRole = user?.role || 'analyst';
  const canWriteInventory = userRole === 'admin' || userRole === 'manager';
  const isAdmin = userRole === 'admin';

  useEffect(() => {
    if (!user) return;
    fetchBrandConfig();
  }, [userId]);

  useEffect(() => {
    if (!user) return;
    if (activeTab === 'products') fetchProducts();
    if (activeTab === 'orders') fetchOrders();
    if (activeTab === 'users') {
      fetchUsers();
      fetchAgents();
    }
    if (activeTab === 'coupons') fetchCoupons();
    if (activeTab === 'dashboard') {
      fetchStats();
      fetchAnalytics();
    }
  }, [activeTab, userRole, userId]);

  const fetchBrandConfig = async () => {
    try {
      const r = await axios.get('/api/brand/config');
      if (r.data) setBrandConfig(r.data);
    } catch (e) {}
  };
  const fetchStats = async () => {
    try {
      const r = await axios.get('/api/admin/stats');
      setStats(r.data);
    } catch (e) {}
  };
  const fetchAnalytics = async () => {
    try {
      const r = await axios.get('/api/analytics');
      setAnalyticsData(r.data);
    } catch (e) {}
  };
  const fetchProducts = async () => {
    if (products.length === 0) setLoading(true);
    try {
      const r = await axios.get('/api/products?limit=100');
      setProducts(r.data.products || []);
    } catch (e) {}
    setLoading(false);
  };
  const fetchOrders = async () => {
    if (orders.length === 0) setLoading(true);
    try {
      const r = await axios.get('/api/admin/orders');
      setOrders(r.data);
    } catch (e) {}
    setLoading(false);
  };
  const fetchUsers = async () => {
    if (users.length === 0) setLoading(true);
    try {
      const r = await axios.get('/api/admin/users');
      setUsers(r.data);
    } catch (e) {}
    setLoading(false);
  };
  const fetchAgents = async () => {
    try {
      const r = await axios.get('/api/admin/agents');
      setAgents(r.data || []);
    } catch (e) {}
  };
  const fetchCoupons = async () => {
    if (coupons.length === 0) setLoading(true);
    try {
      const r = await axios.get('/api/admin/coupons');
      setCoupons(r.data);
    } catch (e) {}
    setLoading(false);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...productForm,
        images: productForm.images
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      };
      if (editingProduct) {
        await axios.put(`/api/admin/products/${editingProduct._id}`, payload);
        showToast('Product updated.');
      } else {
        await axios.post('/api/admin/products', payload);
        showToast('Product created.');
      }
      setProductModal(false);
      setEditingProduct(null);
      setProductForm({
        sku: '',
        name: '',
        price: '',
        description: '',
        category: 'Footwear',
        brand: 'Nike',
        stock: '',
        sold: '0',
        isFeatured: false,
        images: ''
      });
      fetchProducts();
      fetchStats();
    } catch (e) {
      showToast(e.response?.data?.message || 'Action denied or failed.', 'error');
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!confirm('Delete this product?')) return;
    try {
      await axios.delete(`/api/admin/products/${id}`);
      fetchProducts();
      fetchStats();
      showToast('Product deleted.');
    } catch (e) {
      showToast(e.response?.data?.message || 'Delete failed (Admin required).', 'error');
    }
  };

  const handleExcelUpload = async (e) => {
    e.preventDefault();
    if (!excelFile) {
      showToast('Please select an .xlsx or .csv file first.', 'error');
      return;
    }
    setExcelUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', excelFile);
      const res = await axios.post('/api/inventory/upload-excel', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      showToast(res.data.message || 'Excel imported successfully!');
      setExcelModalOpen(false);
      setExcelFile(null);
      fetchProducts();
      fetchStats();
    } catch (err) {
      showToast(err.response?.data?.message || 'Excel import failed.', 'error');
    } finally {
      setExcelUploading(false);
    }
  };

  const handleDownloadExcel = async () => {
    try {
      const res = await axios.get('/api/inventory/download-excel', {
        responseType: 'blob'
      });
      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `d2c_inventory_sales_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast('Excel inventory & sales report downloaded!');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to download Excel report.', 'error');
    }
  };

  const handleOrderStatus = async (orderId, status) => {
    try {
      await axios.put(`/api/admin/orders/${orderId}/status`, { status });
      fetchOrders();
      showToast('Order status updated.');
    } catch (e) {
      showToast(e.response?.data?.message || 'Failed to update order status.', 'error');
    }
  };

  const handleUserRole = async (id, role) => {
    try {
      await axios.put(`/api/admin/users/${id}/role`, { role });
      fetchUsers();
      showToast('Role updated.');
    } catch (e) {
      showToast(e.response?.data?.message || 'Failed to update role.', 'error');
    }
  };

  const handleDeleteUser = async (id) => {
    if (!confirm('Are you sure you want to delete this user?')) return;
    try {
      await axios.delete(`/api/admin/users/${id}`);
      setUsers((prev) => prev.filter((u) => (u._id || u.id) !== id));
      showToast('User deleted successfully', 'success');
    } catch (e) {
      showToast(e.response?.data?.message || 'Failed to delete user.', 'error');
    }
  };

  const handleSaveCoupon = async (e) => {
    e.preventDefault();
    try {
      await axios.post('/api/admin/coupons', couponForm);
      showToast('Coupon created.');
      setCouponModal(false);
      setCouponForm({
        code: '',
        discountType: 'percentage',
        discountValue: '',
        minPurchase: '0',
        expiryDate: '',
        usageLimit: '100'
      });
      fetchCoupons();
    } catch (e) {
      showToast(e.response?.data?.message || 'Failed.', 'error');
    }
  };

  const handleDeleteCoupon = async (id) => {
    try {
      await axios.delete(`/api/admin/coupons/${id}`);
      fetchCoupons();
      showToast('Coupon deleted.');
    } catch (e) {
      showToast(e.response?.data?.message || 'Admin required.', 'error');
    }
  };

  const statCard = (label, value, icon, color) => (
    <div className="glass p-5 rounded-3xl border border-slate-200/50 dark:border-slate-800/80 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-2xl ${color} flex items-center justify-center flex-shrink-0`}>{icon}</div>
      <div>
        <p className="text-xs text-slate-400 font-semibold">{label}</p>
        <p className="text-2xl font-extrabold text-slate-900 dark:text-white">{value ?? '—'}</p>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Top Active Brand & RBAC Banner */}
      <div className="glass p-4 rounded-2xl border border-slate-800 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-extrabold text-white">{brandConfig.brandName || 'Nike D2C'}</h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                Agentic Ready
              </span>
            </div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Globe className="w-3 h-3 text-blue-400" />
              <span>{brandConfig.storeUrl}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {userRole === 'analyst' && (
            <span className="text-[11px] font-bold px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Read-Only Analyst Mode
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              if (!canWriteInventory) {
                showToast('403 Forbidden: Analyst role has read-only permissions.', 'error');
                return;
              }
              setBrandModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-slate-700 flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Wand2 className="w-3.5 h-3.5 text-blue-400" />
            <span>Brand Setup Wizard</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar */}
        <aside className="w-full md:w-56 flex-shrink-0 space-y-1.5">
          <div className="glass p-3.5 rounded-2xl border border-slate-800 mb-3 text-center">
            <span className={`text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full ${
              userRole === 'admin'
                ? 'text-purple-300 bg-purple-900/40'
                : userRole === 'manager'
                ? 'text-blue-300 bg-blue-900/40'
                : 'text-amber-300 bg-amber-900/40'
            }`}>
              {userRole} Console
            </span>
          </div>
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                onClick={() => handleSelectTab(tab.key)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all border-0 cursor-pointer ${
                  activeTab === tab.key
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 bg-transparent'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 space-y-6">
          {/* ─ Dashboard ─ */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">D2C Inventory &amp; Sales Overview</h2>
                <div className="flex gap-2">
                  <button
                    onClick={handleDownloadExcel}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-slate-700 flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Export Excel</span>
                  </button>
                  <button
                    onClick={() => handleSelectTab('prompt')}
                    className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white border-0 flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Open Prompt Studio</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {statCard('Catalog Revenue', stats ? `$${Number(stats.grossRevenue || 0).toLocaleString()}` : '—', <TrendingUp className="h-6 w-6 text-green-400" />, 'bg-green-900/30')}
                {statCard('Total Orders', stats?.ordersCount, <ShoppingBag className="h-6 w-6 text-blue-400" />, 'bg-blue-900/30')}
                {statCard('Total SKUs', stats?.productsCount, <Package className="h-6 w-6 text-indigo-400" />, 'bg-indigo-900/30')}
                {statCard('Low Stock Alerts', stats?.lowStockAlerts, <AlertTriangle className="h-6 w-6 text-amber-400" />, 'bg-amber-900/30')}
              </div>

              {stats?.lowStockAlerts > 0 && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-amber-900/20 border border-amber-800 text-amber-300">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="h-5 w-5 flex-shrink-0" />
                    <p className="text-xs font-bold">
                      {stats.lowStockAlerts} SKU(s) are at or below {brandConfig.lowStockThreshold || 15} units. Restock via Inventory or AI Prompt Studio.
                    </p>
                  </div>
                  <button
                    onClick={() => handleSelectTab('products')}
                    className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-0 cursor-pointer"
                  >
                    Inspect SKUs
                  </button>
                </div>
              )}

              {analyticsData?.revenueRecords?.length > 0 && (
                <div className="glass p-6 rounded-3xl border border-slate-800 space-y-4">
                  <h3 className="font-extrabold text-white text-sm">Revenue &amp; Orders (Last 7 Days)</h3>
                  <ResponsiveContainer width="100%" height={230}>
                    <BarChart data={analyticsData.revenueRecords} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                      <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '12px', fontSize: '12px' }} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="gross" name="Revenue ($)" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="orders" name="Orders" fill="#818cf8" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {stats?.topProducts?.length > 0 && (
                <div className="glass p-6 rounded-3xl border border-slate-800">
                  <h3 className="font-extrabold text-white text-sm mb-4">Top Performing SKUs</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-slate-300">
                      <thead>
                        <tr className="border-b border-slate-800">
                          <th className="py-2 text-left font-bold text-slate-400 uppercase text-[10px]">SKU</th>
                          <th className="py-2 text-left font-bold text-slate-400 uppercase text-[10px]">Product</th>
                          <th className="py-2 text-right font-bold text-slate-400 uppercase text-[10px]">Units Sold</th>
                          <th className="py-2 text-right font-bold text-slate-400 uppercase text-[10px]">Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.topProducts.map((p, i) => (
                          <tr key={i} className="border-b border-slate-900">
                            <td className="py-3 font-mono text-blue-400">{p.sku || '—'}</td>
                            <td className="py-3 font-medium text-white">{p.name}</td>
                            <td className="py-3 text-right">{p.quantity}</td>
                            <td className="py-3 text-right font-bold text-emerald-400">${Number(p.revenue || 0).toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ─ Inventory / Products ─ */}
          {activeTab === 'products' && (
            <div className="space-y-5">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-white">Inventory Catalog ({products.length} SKUs)</h2>
                  <p className="text-xs text-slate-400">Manage SKUs, pricing, stock levels, and bulk Excel/CSV workflows.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      if (!canWriteInventory) {
                        showToast('403 Forbidden: Analyst role has read-only permissions.', 'error');
                        return;
                      }
                      setExcelModalOpen(true);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border cursor-pointer ${
                      canWriteInventory
                        ? 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700'
                        : 'bg-slate-900 text-slate-500 border-slate-800'
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5 text-blue-400" /> Import Excel/CSV
                  </button>
                  <button
                    onClick={handleDownloadExcel}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-400" /> Export Excel
                  </button>
                  <button
                    onClick={() => {
                      if (!canWriteInventory) {
                        showToast('403 Forbidden: Analyst role has read-only permissions.', 'error');
                        return;
                      }
                      setEditingProduct(null);
                      setProductForm({
                        sku: '',
                        name: '',
                        price: '',
                        description: '',
                        category: 'Footwear',
                        brand: 'Nike',
                        stock: '',
                        sold: '0',
                        isFeatured: false,
                        images: ''
                      });
                      setProductModal(true);
                    }}
                    className="btn-primary py-2 px-4 text-xs flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" /> Add Product
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="h-64 skeleton rounded-3xl" />
              ) : (
                <div className="glass rounded-3xl border border-slate-800 overflow-hidden overflow-x-auto">
                  <table className="w-full text-xs min-w-[760px]">
                    <thead className="bg-slate-900 border-b border-slate-800">
                      <tr>
                        {['SKU', 'Product', 'Brand', 'Category', 'Price', 'Stock', 'Sold', 'Revenue', 'Actions'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left text-[10px] font-extrabold text-slate-400 uppercase">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {products.map((prod) => (
                        <tr key={prod._id} className="hover:bg-slate-900/40">
                          <td className="px-4 py-3 font-mono text-blue-400">{prod.sku || '—'}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <img src={prod.images?.[0]} className="w-8 h-8 rounded-lg object-cover bg-slate-800" alt="" />
                              <span className="font-semibold text-white truncate max-w-[170px]">{prod.name}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-300">{prod.brand}</td>
                          <td className="px-4 py-3 text-slate-400">{prod.category}</td>
                          <td className="px-4 py-3 font-bold text-blue-400">${prod.price}</td>
                          <td className="px-4 py-3">
                            <span className={`font-bold ${prod.stock <= 15 ? 'text-red-400' : 'text-emerald-400'}`}>
                              {prod.stock}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-300">{prod.sold || 0}</td>
                          <td className="px-4 py-3 font-bold text-emerald-400">
                            ${Number(prod.revenue ?? (prod.price * (prod.sold || 0))).toLocaleString()}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex gap-2">
                              <button
                                onClick={() => {
                                  if (!canWriteInventory) {
                                    showToast('403 Forbidden: Analyst role has read-only permissions.', 'error');
                                    return;
                                  }
                                  setEditingProduct(prod);
                                  setProductForm({
                                    sku: prod.sku || '',
                                    name: prod.name,
                                    price: prod.price,
                                    description: prod.description,
                                    category: prod.category,
                                    brand: prod.brand,
                                    stock: prod.stock,
                                    sold: prod.sold || 0,
                                    isFeatured: prod.isFeatured,
                                    images: (prod.images || []).join(', ')
                                  });
                                  setProductModal(true);
                                }}
                                className="text-blue-400 hover:text-blue-300 p-1 border-0 bg-transparent cursor-pointer"
                                title="Edit SKU"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  if (!isAdmin) {
                                    showToast('403 Forbidden: Only Admin can delete SKUs.', 'error');
                                    return;
                                  }
                                  handleDeleteProduct(prod._id);
                                }}
                                className="text-red-400 hover:text-red-300 p-1 border-0 bg-transparent cursor-pointer"
                                title="Delete SKU (Admin only)"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ─ AI Command & Prompt Studio ─ */}
          {activeTab === 'prompt' && (
            <PromptStudioTab
              userRole={userRole}
              onOpenUploadModal={() => setExcelModalOpen(true)}
              onRefreshProducts={() => {
                fetchProducts();
                fetchStats();
              }}
              onDownloadExcel={handleDownloadExcel}
              showToast={showToast}
            />
          )}

          {/* ─ Agentic Portal ─ */}
          {activeTab === 'agent-portal' && <AgentPortalTab showToast={showToast} />}

          {/* ─ Orders ─ */}
          {activeTab === 'orders' && (
            <div className="space-y-5">
              <h2 className="text-xl font-extrabold text-white">D2C Sales Orders ({orders.length})</h2>
              {loading ? (
                <div className="h-64 skeleton rounded-3xl" />
              ) : (
                <div className="glass rounded-3xl border border-slate-800 overflow-hidden overflow-x-auto">
                  <table className="w-full text-xs min-w-[640px]">
                    <thead className="bg-slate-900 border-b border-slate-800">
                      <tr>
                        {['Order ID', 'Customer', 'Total', 'Payment', 'Status', 'Update'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left text-[10px] font-extrabold text-slate-400 uppercase">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {orders.map((order) => (
                        <tr key={order._id || order.orderId} className="hover:bg-slate-900/40">
                          <td className="px-4 py-3 font-bold text-white">{order.orderId}</td>
                          <td className="px-4 py-3 text-slate-300">{order.customerName || order.userId?.substring(0, 8)}</td>
                          <td className="px-4 py-3 font-bold text-emerald-400">${order.prices?.grandTotal}</td>
                          <td className="px-4 py-3">
                            <span className={`text-[9px] px-2 py-1 rounded font-extrabold uppercase ${order.paymentStatus === 'paid' ? 'bg-green-500/20 text-green-300' : 'bg-amber-500/20 text-amber-300'}`}>
                              {order.paymentStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`text-[9px] px-2 py-1 rounded font-extrabold uppercase ${
                              order.deliveryStatus === 'delivered'
                                ? 'bg-green-500/20 text-green-300'
                                : order.deliveryStatus === 'shipped'
                                ? 'bg-blue-500/20 text-blue-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}>
                              {order.deliveryStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              disabled={!canWriteInventory}
                              onChange={(e) => handleOrderStatus(order.orderId, e.target.value)}
                              defaultValue={order.deliveryStatus}
                              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[10px] text-white cursor-pointer disabled:opacity-50"
                            >
                              {['processing', 'shipped', 'delivered', 'cancelled'].map((s) => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ─ Users & Agents RBAC ─ */}
          {activeTab === 'users' && (
            <div className="space-y-6">
              <div className="space-y-4">
                <h2 className="text-xl font-extrabold text-white">Human RBAC Accounts ({users.length})</h2>
                {loading ? (
                  <div className="h-48 skeleton rounded-3xl" />
                ) : (
                  <div className="glass rounded-3xl border border-slate-800 overflow-hidden overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-900 border-b border-slate-800">
                        <tr>
                          {['Name', 'Email', 'Role', 'Actions'].map((h) => (
                            <th key={h} className="px-4 py-3 text-left text-[10px] font-extrabold text-slate-400 uppercase">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {users.map((u) => {
                          const uid = u._id || u.id;
                          const isProtected = u.email === 'admin@devstore.com';
                          return (
                            <tr key={uid || u.email} className="hover:bg-slate-900/40">
                              <td className="px-4 py-3 font-semibold text-white">{u.name || u.username}</td>
                              <td className="px-4 py-3 text-slate-400">{u.email}</td>
                              <td className="px-4 py-3">
                                {isAdmin && !isProtected ? (
                                  <select
                                    value={u.role}
                                    onChange={(e) => handleUserRole(uid, e.target.value)}
                                    className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white cursor-pointer"
                                  >
                                    {['admin', 'manager', 'analyst'].map((r) => (
                                      <option key={r} value={r}>{r}</option>
                                    ))}
                                  </select>
                                ) : (
                                  <span className="text-[10px] px-2.5 py-1 rounded-full font-extrabold uppercase bg-purple-500/20 text-purple-300">
                                    {u.role}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                {isProtected ? (
                                  <span className="text-[11px] text-amber-400 font-semibold">Protected Root Admin</span>
                                ) : isAdmin ? (
                                  <button
                                    onClick={() => handleDeleteUser(uid)}
                                    className="px-3 py-1 text-xs font-semibold rounded-md bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white border border-red-500/20 cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-slate-500">Admin only</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* AI Agents Table */}
              <div className="space-y-3">
                <h3 className="text-lg font-extrabold text-white">Seeded AI Agent Credentials ({agents.length})</h3>
                <div className="glass rounded-3xl border border-slate-800 overflow-hidden overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-900 border-b border-slate-800">
                      <tr>
                        {['Agent ID', 'Name', 'Role', 'API Key', 'Permissions'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left text-[10px] font-extrabold text-slate-400 uppercase">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {agents.map((ag) => (
                        <tr key={ag.agentId} className="hover:bg-slate-900/40">
                          <td className="px-4 py-3 font-mono text-emerald-400 font-bold">{ag.agentId}</td>
                          <td className="px-4 py-3 text-white">{ag.name}</td>
                          <td className="px-4 py-3">
                            <span className={`text-[10px] px-2.5 py-1 rounded-full font-extrabold uppercase ${
                              ag.role === 'agent_operator' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
                            }`}>
                              {ag.role}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-300">{ag.apiKey}</td>
                          <td className="px-4 py-3 text-slate-400">{(ag.permissions || []).join(', ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ─ Coupons ─ */}
          {activeTab === 'coupons' && (
            <div className="space-y-5">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-extrabold text-white">Promotional Coupons ({coupons.length})</h2>
                <button
                  onClick={() => {
                    if (!canWriteInventory) {
                      showToast('403 Forbidden: Analyst role has read-only permissions.', 'error');
                      return;
                    }
                    setCouponModal(true);
                  }}
                  className="btn-primary py-2 px-4 text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> New Coupon
                </button>
              </div>
              {loading ? (
                <div className="h-40 skeleton rounded-3xl" />
              ) : (
                <div className="glass rounded-3xl border border-slate-800 overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-900 border-b border-slate-800">
                      <tr>
                        {['Code', 'Type', 'Value', 'Min Purchase', 'Expiry', 'Used', 'Delete'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left text-[10px] font-extrabold text-slate-400 uppercase">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {coupons.map((c) => (
                        <tr key={c._id} className="hover:bg-slate-900/40">
                          <td className="px-4 py-3 font-extrabold text-blue-400">{c.code}</td>
                          <td className="px-4 py-3 text-slate-400">{c.discountType}</td>
                          <td className="px-4 py-3 font-bold text-emerald-400">
                            {c.discountType === 'percentage' ? `${c.discountValue}%` : `$${c.discountValue}`}
                          </td>
                          <td className="px-4 py-3 text-slate-400">${c.minPurchase}</td>
                          <td className="px-4 py-3 text-slate-400">{new Date(c.expiryDate).toLocaleDateString()}</td>
                          <td className="px-4 py-3 text-slate-400">{c.usageCount}/{c.usageLimit}</td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() => handleDeleteCoupon(c._id)}
                              className="text-red-400 hover:text-red-300 border-0 bg-transparent p-1 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Product Modal */}
      {productModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[999] flex items-center justify-center p-4">
          <div className="max-w-2xl w-full rounded-3xl p-8 border border-slate-700 bg-slate-900 space-y-5 max-h-screen overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-extrabold text-white">{editingProduct ? 'Edit SKU' : 'Add D2C SKU'}</h3>
              <button onClick={() => setProductModal(false)} className="text-slate-400 hover:text-white border-0 bg-transparent cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="grid grid-cols-2 gap-4">
              {[
                ['name', 'Product Name', 2, true],
                ['sku', 'SKU Code (optional)', 1, false],
                ['brand', 'Brand', 1, true],
                ['category', 'Category', 1, true],
                ['price', 'Price ($)', 1, true],
                ['stock', 'Stock Units', 1, true],
                ['sold', 'Units Sold', 1, false]
              ].map(([f, l, span, req]) => (
                <div key={f} className={`space-y-1 ${span === 2 ? 'col-span-2' : ''}`}>
                  <label className="text-[11px] font-bold text-slate-400 block">{l}</label>
                  <input
                    value={productForm[f]}
                    onChange={(e) => setProductForm({ ...productForm, [f]: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
                    required={req}
                  />
                </div>
              ))}
              <div className="col-span-2 space-y-1">
                <label className="text-[11px] font-bold text-slate-400 block">Description</label>
                <textarea
                  rows="2"
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="col-span-2 space-y-1">
                <label className="text-[11px] font-bold text-slate-400 block">Image URLs (comma-separated)</label>
                <input
                  value={productForm.images}
                  onChange={(e) => setProductForm({ ...productForm, images: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none"
                  placeholder="https://..."
                />
              </div>
              <div className="col-span-2 flex gap-4">
                <button type="button" onClick={() => setProductModal(false)} className="btn-secondary flex-1 py-2.5 text-xs cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="btn-primary flex-1 py-2.5 text-xs flex items-center justify-center gap-2 cursor-pointer">
                  <Save className="h-3.5 w-3.5" /> {editingProduct ? 'Update' : 'Create'} SKU
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Excel / CSV Upload Modal */}
      {excelModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[999] flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl p-7 border border-slate-700 bg-slate-900 space-y-5 shadow-2xl">
            <div className="flex justify-between items-center">
              <h3 className="font-extrabold text-white flex items-center gap-2">
                <Upload className="w-5 h-5 text-blue-400" />
                Import Inventory Excel / CSV
              </h3>
              <button onClick={() => setExcelModalOpen(false)} className="text-slate-400 hover:text-white border-0 bg-transparent cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Upload an <code className="text-blue-400">.xlsx</code> or <code className="text-blue-400">.csv</code> spreadsheet with columns <code className="text-slate-200">sku, name, category, brand, price, stock, sold</code> to upsert into the live JSON database.
            </p>
            <form onSubmit={handleExcelUpload} className="space-y-4">
              <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 border-dashed border-slate-700 bg-slate-950/70 hover:border-blue-500 cursor-pointer text-xs text-slate-300">
                <Upload className="w-7 h-7 text-blue-400" />
                <span className="font-semibold">{excelFile ? excelFile.name : 'Click to choose .xlsx or .csv file'}</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => setExcelFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
              <div className="flex gap-3">
                <button type="button" onClick={() => setExcelModalOpen(false)} className="btn-secondary flex-1 py-2.5 text-xs cursor-pointer">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={excelUploading || !excelFile}
                  className="btn-primary flex-1 py-2.5 text-xs cursor-pointer disabled:opacity-50"
                >
                  {excelUploading ? 'Importing...' : 'Upload & Upsert'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Coupon Modal */}
      {couponModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[999] flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl p-8 border border-slate-700 bg-slate-900 space-y-5">
            <div className="flex justify-between items-center">
              <h3 className="font-extrabold text-white">Create Coupon</h3>
              <button onClick={() => setCouponModal(false)} className="text-slate-400 border-0 bg-transparent cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCoupon} className="space-y-4">
              {[
                ['code', 'Coupon Code (e.g. NIKE20)'],
                ['discountValue', 'Discount Value'],
                ['minPurchase', 'Min Purchase ($)'],
                ['usageLimit', 'Usage Limit'],
                ['expiryDate', 'Expiry Date']
              ].map(([f, l]) => (
                <div key={f} className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-400 block">{l}</label>
                  <input
                    type={f === 'expiryDate' ? 'date' : 'text'}
                    value={couponForm[f]}
                    onChange={(e) => setCouponForm({ ...couponForm, [f]: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none"
                    required
                  />
                </div>
              ))}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 block">Discount Type</label>
                <select
                  value={couponForm.discountType}
                  onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none cursor-pointer"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount ($)</option>
                </select>
              </div>
              <div className="flex gap-4 pt-2">
                <button type="button" onClick={() => setCouponModal(false)} className="btn-secondary flex-1 py-2.5 text-xs cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="btn-primary flex-1 py-2.5 text-xs cursor-pointer">
                  Create Coupon
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Brand Setup Wizard Modal */}
      <BrandSetupModal
        isOpen={brandModalOpen}
        onClose={() => setBrandModalOpen(false)}
        currentConfig={brandConfig}
        onSuccess={(updatedCfg) => {
          if (updatedCfg) setBrandConfig(updatedCfg);
          fetchProducts();
          fetchStats();
        }}
        onOpenAgentPortal={() => handleSelectTab('agent-portal')}
        showToast={showToast}
      />
    </div>
  );
};
