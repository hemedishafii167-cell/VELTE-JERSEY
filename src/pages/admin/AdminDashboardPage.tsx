import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Lock, LogOut, ShieldCheck } from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from '../../lib/firebase.ts';
import { useStore } from '../../context/StoreContext.tsx';
import { formatSingleCurrency } from '../../lib/format.ts';
import { AdminProductsPanel } from './AdminProductsPanel.tsx';
import { AdminOrdersPanel } from './AdminOrdersPanel.tsx';
import {
  AdminCategoriesPanel,
  AdminCustomersPanel,
  AdminSettingsPanel,
} from './AdminSettingsAndMeta.tsx';
import type {
  AdminOverviewDTO,
  CategoryDTO,
  CustomerSummaryDTO,
  OrderDTO,
  ProductDTO,
  ProfileDTO,
  StoreSettingsDTO,
} from '../../types/velte.ts';

type AdminTab = 'overview' | 'products' | 'categories' | 'orders' | 'customers' | 'settings';

export const AdminDashboardPage: React.FC = () => {
  const { refreshStorefront } = useStore();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<ProfileDTO | null>(null);
  const [hasAdmin, setHasAdmin] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [tab, setTab] = useState<AdminTab>('overview');

  const [overview, setOverview] = useState<AdminOverviewDTO | null>(null);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [customers, setCustomers] = useState<CustomerSummaryDTO[]>([]);
  const [settings, setSettings] = useState<StoreSettingsDTO | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  const loadAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [ovRes, prRes, caRes, orRes, cuRes, seRes] = await Promise.all([
        authFetch('/api/admin/overview'),
        authFetch('/api/admin/products'),
        authFetch('/api/admin/categories'),
        authFetch('/api/admin/orders'),
        authFetch('/api/admin/customers'),
        authFetch('/api/admin/settings'),
      ]);

      if (ovRes.ok) setOverview(await ovRes.json());
      if (prRes.ok) setProducts((await prRes.json()).products || []);
      if (caRes.ok) setCategories((await caRes.json()).categories || []);
      if (orRes.ok) setOrders((await orRes.json()).orders || []);
      if (cuRes.ok) setCustomers((await cuRes.json()).customers || []);
      if (seRes.ok) setSettings((await seRes.json()).settings || null);
    } finally {
      setLoadingData(false);
    }
  }, []);

  const verifySession = useCallback(
    async (firebaseUser: User | null) => {
      if (!firebaseUser) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        setAuthError(null);
        const res = await authFetch('/api/auth/me');
        if (!res.ok) {
          throw new Error('Could not verify account.');
        }
        const data = await res.json();
        setProfile(data.profile);
        setHasAdmin(Boolean(data.hasAdmin));
        if (data.profile?.role === 'admin') {
          await loadAdminData();
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Authentication check failed.');
      } finally {
        setAuthReady(true);
      }
    },
    [loadAdminData]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      void verifySession(u);
    });
    return () => unsub();
  }, [verifySession]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in cancelled.');
    }
  };

  const handleClaimAdmin = async () => {
    try {
      const res = await authFetch('/api/admin/bootstrap', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Could not claim administrator access.');
        return;
      }
      setProfile(data.profile);
      setHasAdmin(true);
      await Promise.all([loadAdminData(), refreshStorefront()]);
    } catch {
      setAuthError('Failed to claim admin access.');
    }
  };

  const handleFullRefresh = useCallback(async () => {
    await Promise.all([loadAdminData(), refreshStorefront()]);
  }, [loadAdminData, refreshStorefront]);

  const handleProductRemoved = useCallback((deletedId: string) => {
    setProducts((prev) => {
      const removed = prev.find((item) => item.id === deletedId);
      setOverview((ov) =>
        ov
          ? {
              ...ov,
              totalProducts: Math.max(0, ov.totalProducts - 1),
              activeProducts: removed?.isActive
                ? Math.max(0, ov.activeProducts - 1)
                : ov.activeProducts,
            }
          : ov
      );
      return prev.filter((item) => item.id !== deletedId);
    });
  }, []);

  const handleProductUpdated = useCallback((updatedProduct: ProductDTO) => {
    setProducts((prev) => {
      const exists = prev.some((item) => item.id === updatedProduct.id);
      if (!exists) return [updatedProduct, ...prev];
      return prev.map((item) => (item.id === updatedProduct.id ? updatedProduct : item));
    });
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#F7F6F2] text-sm text-[#101010]/70">
        Verifying administrator session...
      </div>
    );
  }

  // Signed-out gate
  if (!user) {
    return (
      <div className="min-h-[70vh] bg-[#F7F6F2] flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full bg-white border border-[#101010]/10 rounded-lg p-8 space-y-6 text-center">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#101010] text-[#D4AF37] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-bold uppercase text-[#101010]">
              VELTE Admin Portal
            </h1>
            <p className="text-sm text-[#101010]/70">
              Sign in with your authorized administrator Google account to manage inventory,
              WhatsApp orders, and store configuration.
            </p>
          </div>
          {authError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2.5">
              {authError}
            </p>
          )}
          <button
            type="button"
            onClick={() => void handleSignIn()}
            className="w-full min-h-[46px] px-6 py-3 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] transition-colors rounded-md text-xs font-bold uppercase tracking-[0.15em] cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      </div>
    );
  }

  // Authenticated non-admin view
  if (profile?.role !== 'admin') {
    return (
      <div className="min-h-[70vh] bg-[#F7F6F2] flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full bg-white border border-[#101010]/10 rounded-lg p-8 space-y-5 text-center">
          <ShieldCheck className="w-10 h-10 mx-auto text-[#9A7B16]" />
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold uppercase text-[#101010]">
              {!hasAdmin ? 'Initialize Store Administrator' : 'Administrator Access Required'}
            </h1>
            <p className="text-sm text-[#101010]/70">
              Signed in as <span className="font-mono text-[#101010]">{user.email}</span>.
            </p>
            {!hasAdmin ? (
              <p className="text-xs text-[#101010]/65">
                No store administrator has been assigned yet. Claim initial administrator access
                for this store.
              </p>
            ) : (
              <p className="text-xs text-red-700">
                This account does not have administrator permissions for VELTE.
              </p>
            )}
          </div>
          {authError && <p className="text-xs text-red-700">{authError}</p>}
          <div className="flex flex-col gap-2.5">
            {!hasAdmin && (
              <button
                type="button"
                onClick={() => void handleClaimAdmin()}
                className="w-full min-h-[44px] px-5 py-2.5 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Claim Store Admin Access
              </button>
            )}
            <button
              type="button"
              onClick={() => void logOut()}
              className="w-full min-h-[44px] px-5 py-2.5 border border-[#101010]/20 rounded-md text-xs font-semibold text-[#101010] cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6F2]">
      {/* Admin Header */}
      <div className="bg-[#101010] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D4AF37]">
              Store Operations
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight">
              VELTE Admin Dashboard
            </h1>
            <p className="text-xs text-white/65 mt-1">
              Signed in as {profile.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logOut()}
            className="inline-flex items-center gap-2 px-4 py-2 border border-white/25 rounded-md text-xs font-semibold text-white hover:border-[#D4AF37] hover:text-[#D4AF37] cursor-pointer self-start sm:self-auto"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto pb-3">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'products', label: 'Products' },
              { id: 'categories', label: 'Categories' },
              { id: 'orders', label: 'Orders' },
              { id: 'customers', label: 'Customers' },
              { id: 'settings', label: 'Store Settings' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-[#D4AF37] text-[#101010]'
                  : 'text-white/75 hover:text-white hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Module Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loadingData && !overview ? (
          <div className="py-12 text-center text-sm text-[#101010]/65">
            Loading store operations data...
          </div>
        ) : null}

        {tab === 'overview' && overview && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#101010]/10 rounded-lg p-5">
                <p className="text-xs text-[#101010]/60 font-medium">Total Products</p>
                <p className="font-display text-3xl font-bold text-[#101010] mt-1 tabular-nums">
                  {overview.totalProducts}
                </p>
                <p className="text-xs text-[#101010]/55 mt-1">
                  {overview.activeProducts} active · {overview.lowStockCount} low-stock variants
                </p>
              </div>

              <div className="bg-white border border-[#101010]/10 rounded-lg p-5">
                <p className="text-xs text-[#101010]/60 font-medium">Total Orders</p>
                <p className="font-display text-3xl font-bold text-[#101010] mt-1 tabular-nums">
                  {overview.totalOrders}
                </p>
                <p className="text-xs text-[#101010]/55 mt-1">
                  {overview.pendingOrders} pending · {overview.completedOrders} completed
                </p>
              </div>

              <div className="bg-white border border-[#101010]/10 rounded-lg p-5">
                <p className="text-xs text-[#101010]/60 font-medium">TZS Sales Total</p>
                <p className="font-mono text-xl font-bold text-[#101010] mt-2 tabular-nums">
                  {formatSingleCurrency(overview.totalRevenueTzs, 'TZS')}
                </p>
              </div>

              <div className="bg-white border border-[#101010]/10 rounded-lg p-5">
                <p className="text-xs text-[#101010]/60 font-medium">USD Sales Total</p>
                <p className="font-mono text-xl font-bold text-[#101010] mt-2 tabular-nums">
                  {formatSingleCurrency(overview.totalRevenueUsd, 'USD')}
                </p>
              </div>
            </div>

            {settings && !settings.whatsappNumber && (
              <div className="bg-white border border-[#D4AF37] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <span>
                  <strong>Action Required:</strong> Configure your official business WhatsApp
                  number in Store Settings to enable live WhatsApp checkout redirects.
                </span>
                <button
                  type="button"
                  onClick={() => setTab('settings')}
                  className="px-4 py-2 bg-[#101010] text-white rounded font-semibold uppercase tracking-wider shrink-0 cursor-pointer"
                >
                  Open Store Settings
                </button>
              </div>
            )}

            <div className="bg-white border border-[#101010]/10 rounded-lg p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
                  Recent Orders
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="text-xs font-semibold text-[#9A7B16] hover:underline cursor-pointer"
                >
                  Manage All Orders
                </button>
              </div>

              {overview.recentOrders.length === 0 ? (
                <p className="text-xs text-[#101010]/60">No orders placed yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#101010]/10 text-[#101010]/60 uppercase">
                        <th className="py-2.5 pr-4">Order</th>
                        <th className="py-2.5 pr-4">Customer</th>
                        <th className="py-2.5 pr-4">Location</th>
                        <th className="py-2.5 pr-4">Total</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#101010]/8">
                      {overview.recentOrders.map((o) => (
                        <tr key={o.id}>
                          <td className="py-2.5 pr-4 font-mono font-semibold">{o.orderNumber}</td>
                          <td className="py-2.5 pr-4">{o.customerName}</td>
                          <td className="py-2.5 pr-4 text-[#101010]/70">{o.deliveryLocation}</td>
                          <td className="py-2.5 pr-4 font-mono tabular-nums">
                            {formatSingleCurrency(o.totalAmount, o.currency)}
                          </td>
                          <td className="py-2.5 uppercase font-semibold text-[#9A7B16]">
                            {o.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'products' && (
          <AdminProductsPanel
            products={products}
            categories={categories}
            onRefresh={handleFullRefresh}
            onProductRemoved={handleProductRemoved}
            onProductUpdated={handleProductUpdated}
          />
        )}

        {tab === 'categories' && (
          <AdminCategoriesPanel
            categories={categories}
            onRefresh={handleFullRefresh}
          />
        )}

        {tab === 'orders' && (
          <AdminOrdersPanel orders={orders} onRefresh={handleFullRefresh} />
        )}

        {tab === 'customers' && <AdminCustomersPanel customers={customers} />}

        {tab === 'settings' && settings && (
          <AdminSettingsPanel
            initialSettings={settings}
            onRefresh={handleFullRefresh}
          />
        )}
      </div>
    </div>
  );
};
