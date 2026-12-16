import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { CatalogPage } from './pages/CatalogPage.tsx';
import { ProductDetailPage } from './pages/ProductDetailPage.tsx';
import { CartPage } from './pages/CartPage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { OrderInfoPage } from './pages/OrderInfoPage.tsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.tsx';

const AppRouter: React.FC = () => {
  const { route, lastAddedNotice, navigate } = useStore();

  const renderPage = () => {
    if (route === '/' || route === '') {
      return <HomePage />;
    }
    if (route === '/shop') {
      return <CatalogPage />;
    }
    if (route === '/collections/tanzania') {
      return <CatalogPage lockedCategorySlug="tanzania" />;
    }
    if (route === '/collections/football') {
      return <CatalogPage lockedCategorySlug="football" />;
    }
    if (route === '/collections/lifestyle') {
      return <CatalogPage lockedCategorySlug="lifestyle" />;
    }
    if (route === '/collections/running') {
      return <CatalogPage lockedCategorySlug="running" />;
    }
    if (route.startsWith('/product/')) {
      const slug = route.replace('/product/', '').split('?')[0];
      return <ProductDetailPage slug={slug} />;
    }
    if (route === '/cart') {
      return <CartPage />;
    }
    if (route === '/about') {
      return <AboutPage />;
    }
    if (route === '/contact') {
      return <ContactPage />;
    }
    if (route === '/orders') {
      return <OrderInfoPage />;
    }
    if (route.startsWith('/admin')) {
      return <AdminDashboardPage />;
    }
    return <HomePage />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F2] text-[#101010]">
      <Navbar />

      {/* Subtle Add-to-Bag feedback bar */}
      {lastAddedNotice && (
        <div className="bg-[#101010] text-white border-b border-[#D4AF37]/40 px-4 py-2.5 text-xs">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <span className="text-[#D4AF37] font-medium">{lastAddedNotice}</span>
            <button
              type="button"
              onClick={() => navigate('/cart')}
              className="font-semibold uppercase tracking-wider underline hover:text-[#D4AF37] cursor-pointer"
            >
              View Bag
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">{renderPage()}</main>

      <Footer />
    </div>
  );
};

export default function App() {
  return (
    <StoreProvider>
      <AppRouter />
    </StoreProvider>
  );
}
