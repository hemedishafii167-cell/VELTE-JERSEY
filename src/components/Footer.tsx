import React from 'react';
import { useStore } from '../context/StoreContext.tsx';

export const Footer: React.FC = () => {
  const { navigate, settings } = useStore();

  const linksCollections = [
    { label: 'Shop All', path: '/shop' },
    { label: 'Tanzania Collection', path: '/collections/tanzania' },
    { label: 'Football Jerseys', path: '/collections/football' },
    { label: 'Lifestyle / Streetwear', path: '/collections/lifestyle' },
    { label: 'Running Collection', path: '/collections/running' },
  ];

  const linksCompany = [
    { label: 'Our Story', path: '/about' },
    { label: 'Order Information', path: '/orders' },
    { label: 'Shopping Bag', path: '/cart' },
    { label: 'Contact Studio', path: '/contact' },
    { label: 'Admin Dashboard', path: '/admin' },
  ];

  return (
    <footer className="bg-[#101010] text-white border-t border-white/10">
      {/* Subtle Tanzanian tricolour hairline motif */}
      <div className="h-[2px] w-full flex">
        <div className="flex-1 bg-[#1EB53A]" />
        <div className="flex-1 bg-[#FCD116]" />
        <div className="flex-1 bg-[#00A3DD]" />
        <div className="flex-1 bg-[#D4AF37]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <div className="font-display text-3xl font-bold tracking-[0.14em] text-white">
              VELTE
            </div>
            <p className="text-sm text-[#D4AF37] font-medium tracking-wide">
              {settings.tagline || 'WEAR YOUR IDENTITY.'}
            </p>
            <p className="text-sm text-white/70 max-w-sm leading-relaxed">
              Tanzanian sportswear house uniting matchday football culture, elevated streetwear,
              and endurance performance apparel for East Africa and the world.
            </p>
            <p className="text-xs text-white/50">
              {settings.supportLocation || 'Dar es Salaam, Tanzania'}
              {settings.supportEmail ? ` · ${settings.supportEmail}` : ''}
            </p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-widest text-white/50">
              Collections
            </h3>
            <ul className="space-y-2.5 text-sm">
              {linksCollections.map((item) => (
                <li key={item.path}>
                  <a
                    href={item.path}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(item.path);
                    }}
                    className="text-white/80 hover:text-[#D4AF37] transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-widest text-white/50">
              Client Services
            </h3>
            <ul className="space-y-2.5 text-sm">
              {linksCompany.map((item) => (
                <li key={item.path}>
                  <a
                    href={item.path}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(item.path);
                    }}
                    className="text-white/80 hover:text-[#D4AF37] transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/50">
          <p>© {new Date().getFullYear()} VELTE Sportswear Tanzania. All rights reserved.</p>
          <div className="flex items-center gap-5">
            {settings.instagramUrl && (
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                Instagram
              </a>
            )}
            {settings.tiktokUrl && (
              <a
                href={settings.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                TikTok
              </a>
            )}
            {settings.xUrl && (
              <a
                href={settings.xUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                X
              </a>
            )}
            <span>TZS &amp; USD Direct WhatsApp Ordering</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
