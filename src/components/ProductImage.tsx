import React, { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';

export interface ProductImageProps {
  src?: string | null;
  alt: string;
  fallbackTitle?: string;
  aspectClassName?: string;
  containerClassName?: string;
  imgClassName?: string;
  imgStyle?: React.CSSProperties;
  loading?: 'lazy' | 'eager';
  sizes?: string;
}

function buildResponsiveSrcSet(src: string): string | undefined {
  if (!src.startsWith('/uploads/') || src.includes('?')) {
    return undefined;
  }
  return `${src}?w=480 480w, ${src}?w=960 960w, ${src} 1600w`;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  fallbackTitle,
  aspectClassName = 'aspect-[4/5]',
  containerClassName = '',
  imgClassName = '',
  imgStyle,
  loading = 'lazy',
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const cleanSrc = typeof src === 'string' ? src.trim() : '';
  const srcSet = cleanSrc ? buildResponsiveSrcSet(cleanSrc) : undefined;

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#F7F6F2] flex items-center justify-center ${aspectClassName} ${containerClassName}`.trim()}
    >
      {cleanSrc && !imgError ? (
        <img
          src={cleanSrc}
          srcSet={srcSet}
          sizes={srcSet ? sizes : undefined}
          alt={alt}
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          style={imgStyle}
          className={`w-full h-full object-contain object-center block ${imgClassName}`.trim()}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#101010] to-[#262626] text-white/80 p-4 text-center">
          <Shield className="w-7 h-7 text-[#D4AF37] mb-2 shrink-0" />
          <span className="font-display text-sm sm:text-base tracking-wider uppercase line-clamp-2">
            {fallbackTitle || alt || 'VELTE'}
          </span>
        </div>
      )}
    </div>
  );
};
