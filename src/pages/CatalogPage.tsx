import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { ProductCard } from '../components/ProductCard.tsx';

interface CatalogPageProps {
  lockedCategorySlug?: string;
}

const COLLECTION_META: Record<
  string,
  { kicker: string; title: string; subtitle: string }
> = {
  all: {
    kicker: 'Full Catalogue',
    title: 'Shop All VELTE',
    subtitle:
      'Matchday jerseys, heavyweight streetwear, and endurance running silhouettes crafted for East Africa and global dispatch.',
  },
  tanzania: {
    kicker: 'Signature Heritage',
    title: 'Tanzania Collection',
    subtitle:
      'National-inspired obsidian and champagne gold kits accented with subtle Tanzanian green, yellow, and blue craftsmanship.',
  },
  football: {
    kicker: 'Pitch & Terrace',
    title: 'Football Jerseys',
    subtitle:
      'Breathable jacquard matchday jerseys and training tops engineered for movement and presence.',
  },
  lifestyle: {
    kicker: 'Off-Pitch Studio',
    title: 'Lifestyle & Streetwear',
    subtitle:
      'Heavyweight cotton French terry hoodies, track outerwear, and refined everyday layers.',
  },
  running: {
    kicker: 'Endurance Line',
    title: 'Running Collection',
    subtitle:
      'Featherweight perforated singlets and split shorts built for pace across heat and altitude.',
  },
};

const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

export const CatalogPage: React.FC<CatalogPageProps> = ({ lockedCategorySlug }) => {
  const { products, categories, currency, loading, route } = useStore();
  const queryCategorySlug = useMemo(() => {
    const queryIdx = route.indexOf('?');
    if (queryIdx !== -1) {
      return new URLSearchParams(route.slice(queryIdx)).get('category') || '';
    }
    if (typeof window !== 'undefined' && window.location.search) {
      return new URLSearchParams(window.location.search).get('category') || '';
    }
    return '';
  }, [route]);

  const [selectedCategory, setSelectedCategory] = useState<string>(
    lockedCategorySlug || queryCategorySlug || 'all'
  );
  const [selectedSize, setSelectedSize] = useState<string>('ALL');
  const [priceBracket, setPriceBracket] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'newest'>(
    'featured'
  );

  React.useEffect(() => {
    if (!lockedCategorySlug) {
      setSelectedCategory(queryCategorySlug || 'all');
    }
  }, [lockedCategorySlug, queryCategorySlug]);

  const activeCategorySlug = lockedCategorySlug || selectedCategory;
  const activeCategoryObj = categories.find((c) => c.slug === activeCategorySlug);
  const headerMeta = COLLECTION_META[activeCategorySlug] || (activeCategoryObj
    ? {
        kicker: 'VELTE Collection',
        title: activeCategoryObj.name,
        subtitle:
          activeCategoryObj.description ||
          `Explore authentic ${activeCategoryObj.name} apparel crafted with VELTE precision.`,
      }
    : COLLECTION_META.all);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((p) => {
      if (activeCategorySlug !== 'all') {
        const matchesAssignedCategory =
          (Array.isArray(p.categories) &&
            p.categories.some((c) => c.slug === activeCategorySlug)) ||
          p.categorySlug === activeCategorySlug ||
          (activeCategoryObj &&
            Array.isArray(p.categoryIds) &&
            p.categoryIds.includes(activeCategoryObj.id));
        if (!matchesAssignedCategory) {
          return false;
        }
      }

      if (selectedSize !== 'ALL') {
        const hasSizeInStock = p.variants.some(
          (v) => v.size === selectedSize && v.isActive && v.quantity > 0
        );
        if (!hasSizeInStock) return false;
      }

      const price = currency === 'TZS' ? p.priceTzs : p.priceUsd;
      if (currency === 'TZS') {
        if (priceBracket === 'LOW' && price > 90000) return false;
        if (priceBracket === 'MID' && (price <= 90000 || price > 130000)) return false;
        if (priceBracket === 'HIGH' && price <= 130000) return false;
      } else {
        if (priceBracket === 'LOW' && price > 40) return false;
        if (priceBracket === 'MID' && (price <= 40 || price > 60)) return false;
        if (priceBracket === 'HIGH' && price <= 60) return false;
      }

      if (q) {
        const matchesCategoryName =
          Array.isArray(p.categories) &&
          p.categories.some((c) => c.name.toLowerCase().includes(q));
        const matches =
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          matchesCategoryName;
        if (!matches) return false;
      }

      return true;
    });

    const uniqueById = Array.from(new Map(list.map((item) => [item.id, item])).values());

    return uniqueById.sort((a, b) => {
      const priceA = currency === 'TZS' ? a.priceTzs : a.priceUsd;
      const priceB = currency === 'TZS' ? b.priceTzs : b.priceUsd;
      if (sortBy === 'price-asc') return priceA - priceB;
      if (sortBy === 'price-desc') return priceB - priceA;
      if (sortBy === 'newest') {
        return Number(b.isNewArrival) - Number(a.isNewArrival);
      }
      return Number(b.isFeatured) - Number(a.isFeatured);
    });
  }, [
    products,
    activeCategorySlug,
    activeCategoryObj,
    selectedSize,
    priceBracket,
    currency,
    searchQuery,
    sortBy,
  ]);

  const clearFilters = () => {
    if (!lockedCategorySlug) setSelectedCategory('all');
    setSelectedSize('ALL');
    setPriceBracket('ALL');
    setSearchQuery('');
    setSortBy('featured');
  };

  const hasDemoItems = filteredProducts.some((p) => p.isDemo);

  return (
    <div className="min-h-screen bg-[#F7F6F2]">
      {/* Collection Editorial Header */}
      <section className="bg-[#101010] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#D4AF37]">
              {headerMeta.kicker}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-tight">
              {headerMeta.title}
            </h1>
            <p className="text-sm sm:text-base text-white/75 max-w-2xl leading-relaxed">
              {headerMeta.subtitle}
            </p>
          </div>

          {(activeCategorySlug === 'tanzania' || activeCategorySlug === 'football') && (
            <div className="rounded-lg overflow-hidden border border-white/10 aspect-video max-h-[440px] w-full bg-[#101010]">
              <img
                src={
                  activeCategorySlug === 'tanzania'
                    ? '/assets/aistudio/velte_womens_collection_banner_e305fa34.png'
                    : '/assets/aistudio/velte_mens_collection_banner_a9b2d2d6.png'
                }
                alt={
                  activeCategorySlug === 'tanzania'
                    ? 'The VELTE Collection — Style Has No Boundaries'
                    : 'The VELTE Collection — Represent Your Colors'
                }
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Demo Inventory Notice */}
        {hasDemoItems && (
          <div className="bg-white border border-[#101010]/12 rounded-lg px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#101010]/75">
            <span>
              <strong className="text-[#101010]">Demonstration Catalogue:</strong> Sample VELTE
              products, pricing, and stock levels are displayed until live inventory is entered
              in the Admin Dashboard.
            </span>
            <span className="font-mono text-[#9A7B16] shrink-0">
              Active Currency: {currency}
            </span>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="bg-white border border-[#101010]/10 rounded-lg p-5 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#101010]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products or SKU..."
                aria-label="Search products"
                className="w-full pl-10 pr-4 py-2.5 min-h-[42px] bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-sm text-[#101010] focus:outline-none focus:border-[#101010]"
              />
            </div>

            {/* Sort & Count */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 text-xs text-[#101010]/65">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="tabular-nums">{filteredProducts.length} items</span>
              </div>

              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc' | 'newest')
                }
                aria-label="Sort products"
                className="px-3 py-2 min-h-[40px] bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-xs font-medium text-[#101010] focus:outline-none focus:border-[#101010]"
              >
                <option value="featured">Sort: Featured</option>
                <option value="newest">Sort: New Arrivals</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {/* Interactive Filters Row */}
          <div className="pt-4 border-t border-[#101010]/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Category Filter (only on Shop All) */}
            {!lockedCategorySlug && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[#101010]/60 mr-1">Category:</span>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-[#101010] text-white'
                      : 'bg-[#F7F6F2] text-[#101010]/75 hover:text-[#101010]'
                  }`}
                >
                  All
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.slug)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      selectedCategory === cat.slug
                        ? 'bg-[#101010] text-white'
                        : 'bg-[#F7F6F2] text-[#101010]/75 hover:text-[#101010]'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}

            {/* Size & Price Filter */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-xs font-semibold text-[#101010]/60 mr-1">Size:</span>
                <button
                  type="button"
                  onClick={() => setSelectedSize('ALL')}
                  className={`px-2.5 py-1.5 rounded text-xs font-medium cursor-pointer ${
                    selectedSize === 'ALL'
                      ? 'bg-[#101010] text-white'
                      : 'bg-[#F7F6F2] text-[#101010]/75'
                  }`}
                >
                  All
                </button>
                {ALL_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(sz)}
                    className={`px-2.5 py-1.5 rounded text-xs font-medium cursor-pointer ${
                      selectedSize === sz
                        ? 'bg-[#101010] text-white'
                        : 'bg-[#F7F6F2] text-[#101010]/75 hover:text-[#101010]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="price-filter" className="text-xs font-semibold text-[#101010]/60">
                  Price:
                </label>
                <select
                  id="price-filter"
                  value={priceBracket}
                  onChange={(e) => setPriceBracket(e.target.value)}
                  className="px-3 py-1.5 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs font-medium text-[#101010]"
                >
                  <option value="ALL">All Prices</option>
                  {currency === 'TZS' ? (
                    <>
                      <option value="LOW">Up to TZS 90,000</option>
                      <option value="MID">TZS 90,000 – 130,000</option>
                      <option value="HIGH">Above TZS 130,000</option>
                    </>
                  ) : (
                    <>
                      <option value="LOW">Up to $40 USD</option>
                      <option value="MID">$40 – $60 USD</option>
                      <option value="HIGH">Above $60 USD</option>
                    </>
                  )}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="h-80 rounded-lg bg-white border border-[#101010]/8 animate-pulse"
              />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white border border-[#101010]/10 rounded-lg p-12 text-center space-y-3">
            <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
              Collection Launching Soon
            </h2>
            <p className="text-sm text-[#101010]/65 max-w-md mx-auto">
              Live VELTE products are currently being prepared. Add inventory in the Admin
              Dashboard to publish items to this collection.
            </p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#101010]/10 rounded-lg p-12 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
              No matching products found
            </h2>
            <p className="text-sm text-[#101010]/65 max-w-md mx-auto">
              Adjust your size, price range, or search filters to view available items in this
              collection.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="px-5 py-2.5 bg-[#101010] text-white rounded-md text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
