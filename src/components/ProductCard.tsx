import React, { useState } from 'react';
import { Shield } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatMoney } from '../lib/format.ts';
import type { ProductDTO } from '../types/velte.ts';

interface ProductCardProps {
  product: ProductDTO;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { navigate, currency } = useStore();
  const [imgError, setImgError] = useState(false);

  const primaryImage =
    product.images.find((img) => img.viewType === 'front')?.imageUrl ||
    product.images[0]?.imageUrl ||
    '';

  const priceLabel = formatMoney(product.priceTzs, product.priceUsd, currency);
  const inStock = product.totalStock > 0;

  return (
    <article className="group flex flex-col bg-white border border-[#101010]/10 rounded-lg overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <a
        href={`/product/${product.slug}`}
        onClick={(e) => {
          e.preventDefault();
          navigate(`/product/${product.slug}`);
        }}
        className="block relative aspect-square bg-[#F7F6F2] overflow-hidden"
      >
        {primaryImage && !imgError ? (
          <img
            src={primaryImage}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#101010] to-[#262626] text-white/80 p-6 text-center">
            <Shield className="w-8 h-8 text-[#D4AF37] mb-2" />
            <span className="font-display text-lg tracking-wider uppercase">{product.name}</span>
          </div>
        )}
      </a>

      <div className="p-5 flex flex-col flex-1 justify-between gap-3">
        <div className="space-y-1.5">
          {/* Clean unboxed metadata with typographic separator */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#101010]/60">
            <span>{product.categoryName || 'Collection'}</span>
            {product.isDemo && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#9A7B16] font-medium">Demo Catalogue</span>
              </>
            )}
            {product.isNewArrival && (
              <>
                <span aria-hidden="true">·</span>
                <span>New Arrival</span>
              </>
            )}
          </div>

          <h3 className="font-sans text-base font-semibold text-[#101010] leading-snug">
            <a
              href={`/product/${product.slug}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/product/${product.slug}`);
              }}
              className="hover:text-[#9A7B16] transition-colors"
            >
              {product.name}
            </a>
          </h3>
        </div>

        <div className="pt-2 border-t border-[#101010]/8 flex items-center justify-between gap-3">
          <span className="font-mono text-sm font-medium text-[#101010] tabular-nums">
            {priceLabel}
          </span>
          <span
            className={`text-xs font-medium ${
              inStock ? 'text-[#101010]/65' : 'text-red-700'
            }`}
          >
            {inStock ? 'Available' : 'Sold Out'}
          </span>
        </div>
      </div>
    </article>
  );
};
