import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Minus,
  Plus,
  Shield,
  ShoppingBag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatMoney, VIEW_TYPE_LABELS } from '../lib/format.ts';
import { ProductCard } from '../components/ProductCard.tsx';

interface ProductDetailPageProps {
  slug: string;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ slug }) => {
  const { products, currency, navigate, addToCart } = useStore();

  const product = products.find((p) => p.slug === slug);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [addedFeedback, setAddedFeedback] = useState<boolean>(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setSelectedImageIdx(0);
    setZoomActive(false);
    setQuantity(1);
    setAddedFeedback(false);
    setImgError(false);

    if (product) {
      const firstInStock = product.variants.find((v) => v.isActive && v.quantity > 0);
      setSelectedVariantId(firstInStock?.id || product.variants[0]?.id || '');
    }
  }, [slug, product?.id]);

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

  const images = product.images.length > 0 ? product.images : [];
  const activeImage = images[selectedImageIdx] || images[0];
  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const maxAvailable = selectedVariant?.quantity ?? 0;

  const relatedProducts = products
    .filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
    .slice(0, 3);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!zoomActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
  };

  const handleAddToBag = () => {
    if (!selectedVariant || maxAvailable <= 0) return;
    addToCart(product, selectedVariant, quantity);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 2600);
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

        {/* Main Product Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Gallery with Front/Back/Side Views + Image Zoom */}
          <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-24">
            <div
              onMouseMove={handleMouseMove}
              onClick={() => setZoomActive((z) => !z)}
              className={`relative aspect-square max-h-[600px] mx-auto w-full bg-[#F7F6F2] border border-[#101010]/10 rounded-lg overflow-hidden ${
                zoomActive ? 'cursor-zoom-out' : 'cursor-zoom-in'
              }`}
            >
              {activeImage && !imgError ? (
                <img
                  src={activeImage.imageUrl}
                  alt={activeImage.altText || product.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  style={
                    zoomActive
                      ? {
                          transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                          transform: 'scale(1.9)',
                        }
                      : undefined
                  }
                  className="w-full h-full object-contain transition-transform duration-200"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-[#101010] text-white p-8">
                  <Shield className="w-10 h-10 text-[#D4AF37] mb-3" />
                  <p className="font-display text-2xl uppercase">{product.name}</p>
                </div>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomActive((z) => !z);
                }}
                aria-label={zoomActive ? 'Disable image zoom' : 'Enable image zoom'}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-2 bg-[#101010]/85 text-white text-xs font-medium rounded-md hover:bg-[#101010] cursor-pointer"
              >
                {zoomActive ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                <span>{zoomActive ? 'Reset Zoom' : 'Zoom'}</span>
              </button>

              {activeImage && (
                <div className="absolute top-3 left-3 px-2.5 py-1 bg-white/90 text-[#101010] text-xs font-medium rounded">
                  {VIEW_TYPE_LABELS[activeImage.viewType] || 'Product View'}
                </div>
              )}
            </div>

            {/* Multi-View Thumbnails (Front / Back / Side) */}
            {images.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => {
                      setSelectedImageIdx(idx);
                      setZoomActive(false);
                      setImgError(false);
                    }}
                    className={`text-left rounded-md overflow-hidden border transition-colors cursor-pointer bg-white ${
                      idx === selectedImageIdx
                        ? 'border-[#101010] ring-1 ring-[#101010]'
                        : 'border-[#101010]/15 hover:border-[#101010]/45'
                    }`}
                  >
                    <div className="aspect-square bg-[#F7F6F2]">
                      <img
                        src={img.imageUrl}
                        alt={img.altText}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="px-2.5 py-1.5 text-[11px] font-medium text-[#101010]/80 truncate">
                      {VIEW_TYPE_LABELS[img.viewType] || `View ${idx + 1}`}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-5 bg-white border border-[#101010]/10 rounded-lg p-6 sm:p-8 space-y-6 lg:sticky lg:top-24">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#101010]/60">
                <span>{product.categoryName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{product.sku}</span>
                {product.isDemo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#9A7B16] font-semibold">Demo Catalogue Item</span>
                  </>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#101010]">
                {product.name}
              </h1>

              <div className="pt-1 flex items-baseline justify-between gap-4">
                <p className="font-mono text-2xl font-semibold text-[#101010] tabular-nums">
                  {formatMoney(product.priceTzs, product.priceUsd, currency)}
                </p>
                <p className="text-xs text-[#101010]/60 font-mono">
                  {currency === 'TZS'
                    ? `$${Number(product.priceUsd).toFixed(2)} USD`
                    : `TZS ${Math.round(product.priceTzs).toLocaleString('en-US')}`}
                </p>
              </div>
            </div>

            <p className="text-sm text-[#101010]/80 leading-relaxed">{product.description}</p>

            {/* Size Selector */}
            <div className="space-y-3 pt-2 border-t border-[#101010]/10">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wider text-[#101010]">
                  Select Size
                </span>
                <span className="text-[#101010]/65 font-mono tabular-nums">
                  {selectedVariant
                    ? maxAvailable > 0
                      ? `${maxAvailable} units in stock`
                      : 'Out of stock'
                    : ''}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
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
                        setQuantity(1);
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

            {/* Quantity & Add to Bag */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-[#101010]/20 rounded-md bg-[#F7F6F2]">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-11 h-11 flex items-center justify-center text-[#101010] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center font-mono text-sm font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={quantity >= maxAvailable}
                    onClick={() => setQuantity((q) => Math.min(maxAvailable, q + 1))}
                    className="w-11 h-11 flex items-center justify-center text-[#101010] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!selectedVariant || maxAvailable <= 0}
                  onClick={handleAddToBag}
                  className="flex-1 min-h-[46px] px-6 py-3 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] transition-colors text-xs font-bold tracking-[0.15em] uppercase rounded-md inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
                >
                  {addedFeedback ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Added to Bag</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>{maxAvailable > 0 ? 'Add to Bag' : 'Sold Out'}</span>
                    </>
                  )}
                </button>
              </div>

              {addedFeedback && (
                <button
                  type="button"
                  onClick={() => navigate('/cart')}
                  className="w-full py-2.5 border border-[#101010] text-[#101010] hover:bg-[#101010] hover:text-white transition-colors text-xs font-semibold uppercase tracking-wider rounded-md cursor-pointer"
                >
                  Proceed to Shopping Bag &amp; WhatsApp Checkout
                </button>
              )}
            </div>

            {/* Fabric & Craft Details */}
            <div className="pt-4 border-t border-[#101010]/10 space-y-2">
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#101010]">
                Fabric &amp; Construction
              </h2>
              <p className="text-xs text-[#101010]/75 leading-relaxed">{product.fabricDetails}</p>
            </div>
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
    </div>
  );
};
