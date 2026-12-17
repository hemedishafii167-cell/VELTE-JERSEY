import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  ShoppingBag,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import {
  cleanOptionalText,
  formatMoney,
  resolveEffectiveCurrency,
  VIEW_TYPE_LABELS,
} from '../lib/format.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import { ProductImage } from '../components/ProductImage.tsx';

interface ProductDetailPageProps {
  slug: string;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ slug }) => {
  const { products, currency, navigate, addToCart } = useStore();

  const product = products.find((p) => p.slug === slug);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [addedFeedback, setAddedFeedback] = useState<boolean>(false);
  const feedbackTimerRef = useRef<number | null>(null);
  const lastAddClickRef = useRef<number>(0);

  useEffect(() => {
    setSelectedImageIdx(0);
    setLightboxOpen(false);
    setLightboxZoomed(false);
    setQuantity(1);
    setAddedFeedback(false);

    if (product) {
      const firstInStock = product.variants.find((v) => v.isActive && v.quantity > 0);
      setSelectedVariantId(firstInStock?.id || product.variants[0]?.id || '');
    }
  }, [slug, product?.id]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const images = product?.images ?? [];
  const totalImages = images.length;

  useEffect(() => {
    if (!lightboxOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
        setLightboxZoomed(false);
      } else if (e.key === 'ArrowRight' && totalImages > 1) {
        setSelectedImageIdx((idx) => (idx + 1) % totalImages);
        setLightboxZoomed(false);
      } else if (e.key === 'ArrowLeft' && totalImages > 1) {
        setSelectedImageIdx((idx) => (idx - 1 + totalImages) % totalImages);
        setLightboxZoomed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, totalImages]);

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold uppercase text-[#101010]">
          Product Not Found
        </h1>
        <p className="text-sm text-[#101010]/70">
          This piece may have been archived or moved to another collection.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-6 py-3 bg-[#101010] text-white text-xs font-bold uppercase tracking-widest rounded-md cursor-pointer"
        >
          Back to Shop
        </button>
      </div>
    );
  }

  const activeImage = images[selectedImageIdx] || images[0];
  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const isVariantAvailable = Boolean(selectedVariant && selectedVariant.isActive);
  const maxAvailable = isVariantAvailable ? selectedVariant?.quantity ?? 0 : 0;
  const lowStockThreshold = selectedVariant?.lowStockThreshold ?? 4;

  const hasTzs = Number(product.priceTzs) > 0;
  const hasUsd = Number(product.priceUsd) > 0;
  const effectiveCurrency = resolveEffectiveCurrency(product.priceTzs, product.priceUsd, currency);
  const primaryPriceLabel = formatMoney(product.priceTzs, product.priceUsd, currency);
  const secondaryPriceLabel =
    hasTzs && hasUsd
      ? effectiveCurrency === 'TZS'
        ? `$${Number(product.priceUsd).toFixed(2)} USD`
        : `TZS ${Math.round(product.priceTzs).toLocaleString('en-US')}`
      : currency === 'USD' && !hasUsd && hasTzs
        ? 'Priced in TZS'
        : '';

  const cleanDescription = cleanOptionalText(product.description);
  const cleanFabricDetails = cleanOptionalText(product.fabricDetails);

  const assignedCategoriesLabel =
    Array.isArray(product.categories) && product.categories.length > 0
      ? product.categories.map((c) => c.name).join(' / ')
      : product.categoryName || '';

  const metaParts: { text: string; mono?: boolean; accent?: boolean }[] = [];
  if (assignedCategoriesLabel) metaParts.push({ text: assignedCategoriesLabel });
  if (product.sku) metaParts.push({ text: product.sku, mono: true });
  if (product.isDemo) metaParts.push({ text: 'Demo Catalogue', accent: true });

  const productCatIds =
    Array.isArray(product.categoryIds) && product.categoryIds.length > 0
      ? product.categoryIds
      : [product.categoryId];

  const relatedProducts = products
    .filter((p) => {
      if (p.id === product.id) return false;
      const otherIds =
        Array.isArray(p.categoryIds) && p.categoryIds.length > 0
          ? p.categoryIds
          : [p.categoryId];
      return otherIds.some((cid) => productCatIds.includes(cid));
    })
    .slice(0, 3);

  const handleAddToBag = () => {
    if (!selectedVariant || maxAvailable <= 0) return;
    const now = Date.now();
    if (now - lastAddClickRef.current < 350) return;
    lastAddClickRef.current = now;

    addToCart(product, selectedVariant, quantity);
    setAddedFeedback(true);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setAddedFeedback(false);
    }, 3000);
  };

  return (
    <div className="bg-[#F7F6F2] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-16">
        {/* Breadcrumb */}
        <div>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#101010]/70 hover:text-[#101010] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Shop</span>
          </button>
        </div>

        {/* Balanced 2-Column Editorial Product View (~58% Gallery / ~42% Purchase Info) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Consistent Aspect Gallery + Equal Thumbnail Strip */}
          <div className="lg:col-span-7 space-y-4">
            <div className="relative bg-white border border-[#101010]/10 rounded-lg overflow-hidden">
              <div
                role={activeImage?.imageUrl ? 'button' : undefined}
                tabIndex={activeImage?.imageUrl ? 0 : undefined}
                aria-label={activeImage?.imageUrl ? 'Open enlarged product image' : undefined}
                onClick={() => {
                  if (activeImage?.imageUrl) {
                    setLightboxZoomed(false);
                    setLightboxOpen(true);
                  }
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && activeImage?.imageUrl) {
                    e.preventDefault();
                    setLightboxZoomed(false);
                    setLightboxOpen(true);
                  }
                }}
                className={activeImage?.imageUrl ? 'cursor-zoom-in' : undefined}
              >
                <ProductImage
                  src={activeImage?.imageUrl}
                  alt={activeImage?.altText || product.name}
                  fallbackTitle={product.name}
                  aspectClassName="aspect-[4/5] max-h-[620px] mx-auto w-full"
                  loading="eager"
                  sizes="(max-width: 1024px) 100vw, 58vw"
                />
              </div>

              {activeImage && (
                <div className="absolute top-3 left-3 px-2.5 py-1 bg-white/95 border border-[#101010]/10 text-[#101010] text-[11px] font-medium tracking-wide rounded pointer-events-none">
                  {VIEW_TYPE_LABELS[activeImage.viewType] || 'Product View'}
                </div>
              )}

              {activeImage?.imageUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setLightboxZoomed(false);
                    setLightboxOpen(true);
                  }}
                  aria-label="Inspect product image"
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-2 bg-[#101010]/85 text-white text-xs font-medium rounded-md hover:bg-[#101010] transition-colors cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>Zoom</span>
                </button>
              )}
            </div>

            {/* Equal-Sized Horizontal Thumbnails */}
            {images.length > 0 && (
              <div className="flex items-stretch gap-3 overflow-x-auto pb-1">
                {images.map((img, idx) => {
                  const isActive = idx === selectedImageIdx;
                  return (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setSelectedImageIdx(idx)}
                      className={`shrink-0 w-20 sm:w-24 text-left rounded-md overflow-hidden border transition-all cursor-pointer bg-white ${
                        isActive
                          ? 'border-[#101010] ring-1 ring-[#101010]'
                          : 'border-[#101010]/15 hover:border-[#101010]/45'
                      }`}
                    >
                      <ProductImage
                        src={img.imageUrl}
                        alt={img.altText || `${product.name} view ${idx + 1}`}
                        fallbackTitle={product.name}
                        aspectClassName="aspect-square"
                        sizes="96px"
                      />
                      <div className="px-2 py-1.5 text-[11px] font-medium text-[#101010]/80 truncate border-t border-[#101010]/8">
                        {VIEW_TYPE_LABELS[img.viewType] || `View ${idx + 1}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Editorial Product Details & Purchase Module */}
          <div className="lg:col-span-5 bg-white border border-[#101010]/10 rounded-lg p-6 sm:p-8 space-y-6 lg:sticky lg:top-24">
            {/* 1. Collection Name & SKU | 2. Product Name | 3. Currency Pricing */}
            <div className="space-y-2.5">
              {metaParts.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#101010]/60">
                  {metaParts.map((part, idx) => (
                    <React.Fragment key={`${part.text}-${idx}`}>
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <span
                        className={`${part.mono ? 'font-mono' : ''} ${
                          part.accent ? 'text-[#9A7B16] font-semibold' : ''
                        }`.trim()}
                      >
                        {part.text}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              )}

              <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#101010] leading-[1.05]">
                {product.name}
              </h1>

              <div className="pt-1 flex flex-wrap items-baseline justify-between gap-3">
                <p className="font-mono text-2xl font-semibold text-[#101010] tabular-nums">
                  {primaryPriceLabel}
                </p>
                {secondaryPriceLabel && (
                  <p className="text-xs text-[#101010]/60 font-mono tabular-nums">
                    {secondaryPriceLabel}
                  </p>
                )}
              </div>
            </div>

            {/* 4. Product Description (rendered only when meaningful content exists) */}
            {cleanDescription && (
              <p className="text-sm text-[#101010]/80 leading-relaxed">{cleanDescription}</p>
            )}

            {/* 5. Size Selection & Live Stock Availability */}
            <div className="space-y-3 pt-4 border-t border-[#101010]/10">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold uppercase tracking-wider text-[#101010]">
                  Select Size
                </span>
                {selectedVariant && (
                  <span
                    className={`font-mono tabular-nums ${
                      maxAvailable <= 0
                        ? 'text-red-700 font-semibold'
                        : maxAvailable <= lowStockThreshold
                          ? 'text-[#9A7B16] font-semibold'
                          : 'text-[#101010]/70'
                    }`}
                  >
                    {maxAvailable <= 0
                      ? 'Out of stock'
                      : maxAvailable <= lowStockThreshold
                        ? `Low stock · ${maxAvailable} ${maxAvailable === 1 ? 'unit' : 'units'} left`
                        : `${maxAvailable} ${maxAvailable === 1 ? 'unit' : 'units'} in stock`}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                {product.variants.map((variant) => {
                  const isSelected = variant.id === selectedVariant?.id;
                  const outOfStock = !variant.isActive || variant.quantity <= 0;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={outOfStock}
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity((prev) => Math.max(1, Math.min(prev, variant.quantity)));
                      }}
                      className={`py-2.5 min-h-[44px] rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#101010] text-white border border-[#101010]'
                          : outOfStock
                            ? 'bg-[#F7F6F2] text-[#101010]/30 border border-[#101010]/10 line-through cursor-not-allowed'
                            : 'bg-[#F7F6F2] text-[#101010] border border-[#101010]/15 hover:border-[#101010]'
                      }`}
                    >
                      {variant.size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6. Quantity Selector & Full-Width Black ADD TO BAG */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#101010]">
                  Quantity
                </span>
                <div className="inline-flex items-center border border-[#101010]/20 rounded-md bg-[#F7F6F2]">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={quantity <= 1 || maxAvailable <= 0}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 flex items-center justify-center text-[#101010] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center font-mono text-sm font-semibold tabular-nums">
                    {maxAvailable > 0 ? quantity : 0}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={quantity >= maxAvailable || maxAvailable <= 0}
                    onClick={() => setQuantity((q) => Math.min(maxAvailable, q + 1))}
                    className="w-10 h-10 flex items-center justify-center text-[#101010] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={!selectedVariant || maxAvailable <= 0}
                onClick={handleAddToBag}
                className="w-full min-h-[48px] px-6 py-3.5 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] transition-colors text-xs font-bold tracking-[0.16em] uppercase rounded-md inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
              >
                {addedFeedback ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Added to Bag</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span>{maxAvailable > 0 ? 'Add to Bag' : 'Out of Stock'}</span>
                  </>
                )}
              </button>

              {addedFeedback && (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-emerald-800 font-medium">
                    Added size {selectedVariant?.size} to your shopping bag.
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('/cart')}
                    className="text-xs font-semibold uppercase tracking-wider text-[#101010] underline underline-offset-4 hover:text-[#9A7B16] cursor-pointer"
                  >
                    View Bag
                  </button>
                </div>
              )}
            </div>

            {/* 7. Fabric & Construction (rendered only when details exist) */}
            {cleanFabricDetails && (
              <div className="pt-4 border-t border-[#101010]/10 space-y-2">
                <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#101010]">
                  Fabric &amp; Construction
                </h2>
                <p className="text-xs text-[#101010]/75 leading-relaxed">{cleanFabricDetails}</p>
              </div>
            )}
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="pt-10 border-t border-[#101010]/10 space-y-6">
            <h2 className="font-display text-3xl font-bold uppercase tracking-tight text-[#101010]">
              Related Pieces
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {relatedProducts.map((rel) => (
                <ProductCard key={rel.id} product={rel} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxOpen && activeImage?.imageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${product.name} enlarged view`}
          onClick={() => {
            setLightboxOpen(false);
            setLightboxZoomed(false);
          }}
          className="fixed inset-0 z-50 bg-[#101010]/95 flex flex-col justify-between p-4 sm:p-6"
        >
          {/* Top Bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between gap-4 text-white"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider truncate">
                {product.name}
              </p>
              <p className="text-[11px] text-white/65">
                {VIEW_TYPE_LABELS[activeImage.viewType] || `View ${selectedImageIdx + 1}`}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setLightboxZoomed((z) => !z)}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-medium rounded-md transition-colors cursor-pointer"
              >
                {lightboxZoomed ? (
                  <>
                    <ZoomOut className="w-4 h-4" />
                    <span>Fit Screen</span>
                  </>
                ) : (
                  <>
                    <ZoomIn className="w-4 h-4" />
                    <span>Zoom 2×</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setLightboxOpen(false);
                  setLightboxZoomed(false);
                }}
                aria-label="Close lightbox"
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white text-[#101010] hover:bg-[#D4AF37] text-xs font-bold uppercase tracking-wider rounded-md transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>
            </div>
          </div>

          {/* Main Zoomable Image */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex-1 flex items-center justify-center overflow-auto my-4"
          >
            {images.length > 1 && (
              <button
                type="button"
                aria-label="Previous image"
                onClick={() => {
                  setSelectedImageIdx((idx) => (idx - 1 + images.length) % images.length);
                  setLightboxZoomed(false);
                }}
                className="absolute left-2 sm:left-4 z-10 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              src={activeImage.imageUrl}
              alt={activeImage.altText || product.name}
              onClick={() => setLightboxZoomed((z) => !z)}
              className={`max-h-[76vh] max-w-full object-contain object-center transition-transform duration-200 select-none ${
                lightboxZoomed ? 'scale-150 sm:scale-[1.85] cursor-zoom-out' : 'cursor-zoom-in'
              }`}
            />

            {images.length > 1 && (
              <button
                type="button"
                aria-label="Next image"
                onClick={() => {
                  setSelectedImageIdx((idx) => (idx + 1) % images.length);
                  setLightboxZoomed(false);
                }}
                className="absolute right-2 sm:right-4 z-10 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Lightbox Thumbnails */}
          {images.length > 1 && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-center gap-2 overflow-x-auto pb-1"
            >
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    setSelectedImageIdx(idx);
                    setLightboxZoomed(false);
                  }}
                  className={`w-14 h-14 shrink-0 rounded overflow-hidden border bg-white/95 cursor-pointer ${
                    idx === selectedImageIdx
                      ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]'
                      : 'border-white/25 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img.imageUrl}
                    alt={img.altText || product.name}
                    className="w-full h-full object-contain object-center"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
