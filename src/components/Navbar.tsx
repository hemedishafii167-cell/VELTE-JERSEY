import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';

export const Navbar: React.FC = () => {
  const { route, navigate, currency, setCurrency, cartCount, settings } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Shop', path: '/shop' },
    { label: 'Collections', path: '/collections/tanzania' },
    { label: 'Our Story', path: '/about' },
    { label: 'Contact', path: '/contact' },
  ];

  const handleNav = (path: string) => {
    setMobileOpen(false);
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#101010] text-white border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('/');
          }}
          className="font-display text-2xl sm:text-3xl font-bold tracking-[0.14em] text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
        >
          VELTE
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-white/80"
        >
          {navItems.map((item) => {
            const active =
              route === item.path ||
              (item.label === 'Collections' && route.startsWith('/collections'));
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors duration-150 ${
                  active
                    ? 'text-[#D4AF37] border-[#D4AF37]'
                    : 'border-transparent hover:text-white hover:border-white/40'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Currency Switcher + Bag Action */}
        <div className="flex items-center gap-3 shrink-0">
          {(settings.tzsEnabled || settings.usdEnabled) && (
            <div
              role="group"
              aria-label="Currency selector"
              className="flex items-center bg-white/10 rounded-md p-0.5 text-xs font-medium"
            >
              {settings.tzsEnabled && (
                <button
                  type="button"
                  onClick={() => setCurrency('TZS')}
                  className={`px-2.5 py-1.5 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    currency === 'TZS'
                      ? 'bg-[#D4AF37] text-[#101010] font-semibold'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  TZS
                </button>
              )}
              {settings.usdEnabled && (
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  className={`px-2.5 py-1.5 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    currency === 'USD'
                      ? 'bg-[#D4AF37] text-[#101010] font-semibold'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  USD
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => handleNav('/cart')}
            aria-label={`Shopping bag with ${cartCount} items`}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] bg-white text-[#101010] hover:bg-[#D4AF37] transition-colors duration-150 text-xs font-semibold tracking-wide rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Bag</span>
            <span className="font-mono tabular-nums">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 text-white hover:text-[#D4AF37] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#101010] border-t border-white/10 px-4 py-4 space-y-1">
          {[
            { label: 'Shop All', path: '/shop' },
            { label: 'Tanzania Collection', path: '/collections/tanzania' },
            { label: 'Football Jerseys', path: '/collections/football' },
            { label: 'Lifestyle / Streetwear', path: '/collections/lifestyle' },
            { label: 'Running Collection', path: '/collections/running' },
            { label: 'Our Story', path: '/about' },
            { label: 'Order Information', path: '/orders' },
            { label: 'Contact', path: '/contact' },
            { label: 'Admin Portal', path: '/admin' },
          ].map((link) => (
            <button
              key={link.path}
              type="button"
              onClick={() => handleNav(link.path)}
              className={`w-full text-left px-3 py-3 min-h-[44px] rounded-md text-sm font-medium transition-colors cursor-pointer ${
                route === link.path
                  ? 'bg-white/10 text-[#D4AF37]'
                  : 'text-white/85 hover:bg-white/5 hover:text-white'
              }`}
            >
              {link.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
};
