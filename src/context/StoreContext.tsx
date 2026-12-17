import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, authFetch } from '../lib/firebase.ts';
import { cleanOptionalText } from '../lib/format.ts';
import type {
  CartItem,
  CategoryDTO,
  CurrencyCode,
  ProductDTO,
  ProductVariantDTO,
  StoreSettingsDTO,
} from '../types/velte.ts';

interface StoreContextValue {
  route: string;
  navigate: (path: string) => void;
  settings: StoreSettingsDTO;
  categories: CategoryDTO[];
  products: ProductDTO[];
  loading: boolean;
  error: string | null;
  isAdmin: boolean;
  refreshStorefront: () => Promise<void>;
  currency: CurrencyCode;
  setCurrency: (next: CurrencyCode) => void;
  cart: CartItem[];
  cartCount: number;
  cartSubtotalTzs: number;
  cartSubtotalUsd: number;
  addToCart: (product: ProductDTO, variant: ProductVariantDTO, qty: number) => void;
  updateCartQty: (variantId: string, qty: number) => void;
  updateCartSize: (oldVariantId: string, newVariant: ProductVariantDTO) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  lastAddedNotice: string | null;
}

const DEFAULT_SETTINGS: StoreSettingsDTO = {
  brandName: 'VELTE',
  tagline: 'WEAR YOUR IDENTITY.',
  whatsappNumber: '',
  supportEmail: 'concierge@velte.co.tz',
  supportLocation: 'Dar es Salaam, Tanzania',
  tzsEnabled: true,
  usdEnabled: true,
  deliveryInfo:
    'Dar es Salaam express dispatch within 24 hours. Upcountry Tanzania courier 2–4 business days. East Africa & international delivery 4–7 business days.',
  instagramUrl: '',
  tiktokUrl: '',
  xUrl: '',
};

const CART_STORAGE_KEY = 'velte_cart_v1';
const CURRENCY_STORAGE_KEY = 'velte_currency_v1';

const StoreContext = createContext<StoreContextValue | null>(null);

function getInitialRoute(): string {
  if (typeof window === 'undefined') return '/';
  return (window.location.pathname || '/') + (window.location.search || '');
}

function getPageSeo(rawRoute: string, products: ProductDTO[]): { title: string; description: string } {
  const path = rawRoute.split('?')[0];
  if (path === '/' || path === '') {
    return {
      title: 'VELTE — Wear Your Identity | Premium Sportswear & Football Jerseys',
      description:
        'More than a jersey. A statement of culture, movement, and individuality. Explore VELTE Tanzania Collection, Football Culture, Lifestyle, and Running.',
    };
  }
  if (path === '/shop') {
    return {
      title: 'Shop All — VELTE Sportswear',
      description: 'Browse the full VELTE catalogue of football jerseys, streetwear, and running apparel.',
    };
  }
  if (path === '/collections/tanzania') {
    return {
      title: 'Tanzania Collection — VELTE',
      description: 'National-inspired Tanzanian jerseys and signature obsidian-and-gold sportswear.',
    };
  }
  if (path === '/collections/football') {
    return {
      title: 'Football Jerseys — VELTE',
      description: 'Matchday and training football jerseys crafted for pitch and street.',
    };
  }
  if (path === '/collections/lifestyle') {
    return {
      title: 'Lifestyle & Streetwear — VELTE',
      description: 'Heavyweight studio fleece, track sets, and off-pitch streetwear.',
    };
  }
  if (path === '/collections/running') {
    return {
      title: 'Running Collection — VELTE',
      description: 'Ultralight performance singlets and running shorts engineered for East African runners.',
    };
  }
  if (path.startsWith('/product/')) {
    const slug = path.replace('/product/', '');
    const product = products.find((p) => p.slug === slug);
    return {
      title: product ? `${product.name} — VELTE` : 'Product Details — VELTE',
      description:
        cleanOptionalText(product?.description) ||
        'Explore VELTE product specifications, sizing, and availability.',
    };
  }
  if (path === '/cart') {
    return {
      title: 'Shopping Bag & WhatsApp Checkout — VELTE',
      description: 'Review your VELTE shopping bag and complete your order directly via WhatsApp.',
    };
  }
  if (path === '/about') {
    return {
      title: 'Our Story — VELTE Tanzania',
      description: 'Discover the story, craftsmanship, and Tanzanian identity behind VELTE.',
    };
  }
  if (path === '/contact') {
    return {
      title: 'Contact — VELTE',
      description: 'Reach the VELTE studio in Dar es Salaam for sizing, stockists, and team enquiries.',
    };
  }
  if (path === '/orders') {
    return {
      title: 'Order Information & Tracking — VELTE',
      description: 'Delivery timelines, WhatsApp ordering guide, and order status lookup.',
    };
  }
  if (path.startsWith('/admin')) {
    return {
      title: 'Admin Dashboard — VELTE',
      description: 'VELTE store administration, catalogue inventory, and order management.',
    };
  }
  return {
    title: 'VELTE — Wear Your Identity',
    description: 'Premium Tanzanian sportswear and football jersey brand.',
  };
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<string>(getInitialRoute);
  const [settings, setSettings] = useState<StoreSettingsDTO>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [lastAddedNotice, setLastAddedNotice] = useState<string | null>(null);

  const [currency, setCurrencyState] = useState<CurrencyCode>(() => {
    try {
      const saved = localStorage.getItem(CURRENCY_STORAGE_KEY);
      return saved === 'USD' ? 'USD' : 'TZS';
    } catch {
      return 'TZS';
    }
  });

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const setCurrency = useCallback((next: CurrencyCode) => {
    setCurrencyState(next);
    try {
      localStorage.setItem(CURRENCY_STORAGE_KEY, next);
    } catch {
      // Ignore
    }
  }, []);

  const syncAdminStatus = useCallback(async () => {
    if (!auth.currentUser) {
      setIsAdmin(false);
      return;
    }
    try {
      const res = await authFetch('/api/auth/me');
      if (!res.ok) {
        setIsAdmin(false);
        return;
      }
      const data = await res.json();
      setIsAdmin(data?.profile?.role === 'admin');
    } catch {
      setIsAdmin(false);
    }
  }, []);

  const refreshStorefront = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/storefront/bootstrap', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error('Failed to load storefront catalogue.');
      }
      const data = await res.json();
      if (data.settings) setSettings(data.settings);
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (Array.isArray(data.products)) {
        const activeProducts = data.products as ProductDTO[];
        setProducts(activeProducts);
        const validVariantIds = new Set(
          activeProducts.flatMap((prod) =>
            prod.variants.filter((v) => v.isActive).map((v) => v.id)
          )
        );
        setCart((prev) => prev.filter((item) => validVariantIds.has(item.variantId)));
      }
      if (auth.currentUser) {
        await syncAdminStatus();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load storefront.');
    } finally {
      setLoading(false);
    }
  }, [syncAdminStatus]);

  useEffect(() => {
    void refreshStorefront();
  }, [refreshStorefront]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      if (!firebaseUser) {
        setIsAdmin(false);
        return;
      }
      void syncAdminStatus();
    });
    return () => unsub();
  }, [syncAdminStatus]);

  useEffect(() => {
    const onPopState = () => {
      setRoute((window.location.pathname || '/') + (window.location.search || ''));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const seo = getPageSeo(route, products);
    document.title = seo.title;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', seo.description);
  }, [route, products]);

  const navigate = useCallback((path: string) => {
    const clean = path.startsWith('/') ? path : `/${path}`;
    const current = (window.location.pathname || '/') + (window.location.search || '');
    if (current !== clean) {
      window.history.pushState({}, '', clean);
    }
    setRoute(clean);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const addToCart = useCallback(
    (product: ProductDTO, variant: ProductVariantDTO, qty: number) => {
      const safeQty = Math.max(1, Math.min(qty, variant.quantity));
      const frontImage =
        product.images.find((i) => i.viewType === 'front')?.imageUrl ||
        product.images[0]?.imageUrl ||
        '';

      setCart((prev) => {
        const existingIndex = prev.findIndex((c) => c.variantId === variant.id);
        if (existingIndex >= 0) {
          const copy = [...prev];
          const updatedQty = Math.min(
            copy[existingIndex].quantity + safeQty,
            variant.quantity
          );
          copy[existingIndex] = {
            ...copy[existingIndex],
            quantity: updatedQty,
            maxStock: variant.quantity,
          };
          return copy;
        }
        return [
          ...prev,
          {
            productId: product.id,
            variantId: variant.id,
            slug: product.slug,
            name: product.name,
            categoryName: product.categoryName,
            sku: product.sku,
            variantSku: variant.variantSku,
            size: variant.size,
            quantity: safeQty,
            priceTzs: product.priceTzs,
            priceUsd: product.priceUsd,
            imageUrl: frontImage,
            maxStock: variant.quantity,
            isDemo: product.isDemo,
          },
        ];
      });

      setLastAddedNotice(`${product.name} (${variant.size}) added to bag`);
      window.setTimeout(() => {
        setLastAddedNotice((curr) =>
          curr?.includes(product.name) ? null : curr
        );
      }, 3200);
    },
    []
  );

  const updateCartQty = useCallback((variantId: string, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) return prev.filter((item) => item.variantId !== variantId);
      return prev.map((item) =>
        item.variantId === variantId
          ? { ...item, quantity: Math.min(qty, Math.max(1, item.maxStock)) }
          : item
      );
    });
  }, []);

  const updateCartSize = useCallback(
    (oldVariantId: string, newVariant: ProductVariantDTO) => {
      setCart((prev) => {
        const target = prev.find((i) => i.variantId === oldVariantId);
        if (!target) return prev;
        const alreadyHasNew = prev.find((i) => i.variantId === newVariant.id);
        if (alreadyHasNew) {
          return prev
            .filter((i) => i.variantId !== oldVariantId)
            .map((i) =>
              i.variantId === newVariant.id
                ? {
                    ...i,
                    quantity: Math.min(i.quantity + target.quantity, newVariant.quantity),
                    maxStock: newVariant.quantity,
                  }
                : i
            );
        }
        return prev.map((i) =>
          i.variantId === oldVariantId
            ? {
                ...i,
                variantId: newVariant.id,
                variantSku: newVariant.variantSku,
                size: newVariant.size,
                maxStock: newVariant.quantity,
                quantity: Math.min(i.quantity, Math.max(1, newVariant.quantity)),
              }
            : i
        );
      });
    },
    []
  );

  const removeFromCart = useCallback((variantId: string) => {
    setCart((prev) => prev.filter((item) => item.variantId !== variantId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotalTzs = useMemo(
    () => cart.reduce((sum, item) => sum + item.priceTzs * item.quantity, 0),
    [cart]
  );

  const cartSubtotalUsd = useMemo(
    () =>
      Number(
        cart
          .reduce((sum, item) => sum + item.priceUsd * item.quantity, 0)
          .toFixed(2)
      ),
    [cart]
  );

  const value: StoreContextValue = {
    route,
    navigate,
    settings,
    categories,
    products,
    loading,
    error,
    isAdmin,
    refreshStorefront,
    currency,
    setCurrency,
    cart,
    cartCount,
    cartSubtotalTzs,
    cartSubtotalUsd,
    addToCart,
    updateCartQty,
    updateCartSize,
    removeFromCart,
    clearCart,
    lastAddedNotice,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
