import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Move, Shield, Upload, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { authFetch } from '../lib/firebase.ts';
import { uploadAdminImage } from '../lib/uploadImage.ts';

function parseObjectPosition(pos?: string): { x: number; y: number } {
  const raw = (pos || '50% 25%').trim().toLowerCase();
  if (raw === 'center') return { x: 50, y: 50 };
  if (raw === 'top') return { x: 50, y: 15 };
  if (raw === 'bottom') return { x: 50, y: 85 };
  const matches = raw.match(/(-?\d+(?:\.\d+)?)%/g);
  if (matches && matches.length >= 2) {
    const x = Math.min(100, Math.max(0, Math.round(parseFloat(matches[0]))));
    const y = Math.min(100, Math.max(0, Math.round(parseFloat(matches[1]))));
    return { x, y };
  }
  return { x: 50, y: 25 };
}

function buildCampaignSrcSet(src: string): string | undefined {
  if (!src.startsWith('/uploads/') || src.includes('?')) {
    return undefined;
  }
  return `${src}?w=480 480w, ${src}?w=960 960w, ${src} 1600w`;
}

export const HomePage: React.FC = () => {
  const { navigate, categories, products, loading, isAdmin, refreshStorefront } = useStore();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [newsletterMessage, setNewsletterMessage] = useState('');
  const [uploadingCategoryId, setUploadingCategoryId] = useState<string | null>(null);
  const [editingFocalId, setEditingFocalId] = useState<string | null>(null);
  const [draftFocal, setDraftFocal] = useState<{ x: number; y: number }>({ x: 50, y: 25 });
  const [savingFocalId, setSavingFocalId] = useState<string | null>(null);
  const [brokenTileIds, setBrokenTileIds] = useState<Record<string, boolean>>({});
  const [categoryUploadFeedback, setCategoryUploadFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleCategoryImageUpload = async (categoryId: string, categoryName: string, file: File | null) => {
    if (!file) return;
    setUploadingCategoryId(categoryId);
    setCategoryUploadFeedback(null);
    try {
      const imageUrl = await uploadAdminImage(file);
      const res = await authFetch(`/api/admin/categories/${categoryId}`, {
        method: 'PATCH',
        body: JSON.stringify({ imageUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCategoryUploadFeedback({
          type: 'error',
          text: data.error || `Could not update image for ${categoryName}.`,
        });
        return;
      }
      setBrokenTileIds((prev) => ({ ...prev, [categoryId]: false }));
      await refreshStorefront();
      setCategoryUploadFeedback({
        type: 'success',
        text: `${categoryName} campaign image updated.`,
      });
    } catch (err) {
      setCategoryUploadFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to upload image.',
      });
    } finally {
      setUploadingCategoryId(null);
    }
  };

  const handleSaveFocalPoint = async (categoryId: string, categoryName: string) => {
    const positionValue = `${draftFocal.x}% ${draftFocal.y}%`;
    setSavingFocalId(categoryId);
    setCategoryUploadFeedback(null);
    try {
      const res = await authFetch(`/api/admin/categories/${categoryId}`, {
        method: 'PATCH',
        body: JSON.stringify({ imagePosition: positionValue }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCategoryUploadFeedback({
          type: 'error',
          text: data.error || `Could not update focal position for ${categoryName}.`,
        });
        return;
      }
      setEditingFocalId(null);
      await refreshStorefront();
      setCategoryUploadFeedback({
        type: 'success',
        text: `${categoryName} focal position saved (${positionValue}).`,
      });
    } catch (err) {
      setCategoryUploadFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save focal position.',
      });
    } finally {
      setSavingFocalId(null);
    }
  };

  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 3);
  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 3);

  const collectionRouteBySlug: Record<string, string> = {
    tanzania: '/collections/tanzania',
    football: '/collections/football',
    lifestyle: '/collections/lifestyle',
    running: '/collections/running',
  };

  const collectionLabelBySlug: Record<string, string> = {
    tanzania: 'Heritage Line',
    football: 'Matchday Kits',
    lifestyle: 'Off-Pitch Studio',
    running: 'Endurance Tech',
  };

  const defaultPositionBySlug: Record<string, string> = {
    tanzania: '50% 25%',
    football: '50% 28%',
    lifestyle: '50% 20%',
    running: '50% 18%',
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) {
      setNewsletterStatus('error');
      setNewsletterMessage('Please enter your email address.');
      return;
    }

    try {
      setNewsletterStatus('submitting');
      setNewsletterMessage('');
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNewsletterStatus('error');
        setNewsletterMessage(data.error || 'Unable to subscribe.');
        return;
      }
      setNewsletterStatus('success');
      setNewsletterMessage(data.message || 'Subscribed to VELTE updates.');
      setNewsletterEmail('');
    } catch {
      setNewsletterStatus('error');
      setNewsletterMessage('Network error. Please try again.');
    }
  };

  return (
    <div>
      {/* B. Hero Campaign Banner */}
      <section className="relative bg-[#101010] text-white overflow-hidden">
        {/* Background campaign video: flush to right edge of viewport */}
        <div className="absolute inset-0 lg:left-[40%] overflow-hidden">
          <video
            src="/assets/aistudio/gemini_generated_video_ac705df3_b590a674.mp4"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            aria-label="Model wearing the VELTE Tanzania jersey"
            className="w-full h-full object-cover object-[50%_15%] brightness-[1.18] contrast-[1.04]"
          />
          {/* Seamless left-edge fade starting at 100% #101010 so no vertical seam appears */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute inset-y-0 left-0 w-56 bg-gradient-to-r from-[#101010] via-[#101010]/70 to-transparent"
          />
        </div>
        {/* Mobile dark contrast scrim so typography stays crisp on small screens */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#101010]/90 via-[#101010]/45 to-[#101010]/20 lg:hidden"
        />

        <div className="relative z-10 min-h-[540px] lg:min-h-[640px] max-w-7xl mx-auto flex items-center">
          <div className="w-full px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="max-w-xl space-y-6">
              {/* Subtle Tanzanian green, yellow, and blue hairline motif */}
              <div className="flex items-center gap-3">
                <div className="flex h-[3px] w-16 overflow-hidden rounded-full">
                  <span className="flex-1 bg-[#1EB53A]" />
                  <span className="flex-1 bg-[#FCD116]" />
                  <span className="flex-1 bg-[#00A3DD]" />
                </div>
                <span className="text-xs font-medium tracking-[0.2em] uppercase text-[#D4AF37]">
                  Tanzania · Football Culture
                </span>
              </div>

              <h1
                className="font-display font-bold tracking-tight uppercase text-white leading-[0.95]"
                style={{
                  fontSize: 'clamp(2.75rem, 5.5vw, 4.75rem)',
                  textWrap: 'balance',
                }}
              >
                WEAR YOUR IDENTITY.
              </h1>

              <p className="text-base sm:text-lg text-white/85 leading-relaxed max-w-md">
                More than a jersey. A statement of culture, movement and individuality.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate('/collections/tanzania')}
                  className="inline-flex items-center gap-3 px-7 py-3.5 min-h-[48px] bg-[#D4AF37] text-[#101010] hover:bg-white transition-colors duration-150 font-sans text-xs font-bold tracking-[0.16em] uppercase rounded-md cursor-pointer"
                >
                  <span>EXPLORE COLLECTION</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/shop')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 min-h-[48px] border border-white/25 text-white hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors duration-150 font-sans text-xs font-semibold tracking-[0.14em] uppercase rounded-md cursor-pointer"
                >
                  Shop All
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* C. Featured Collections — Full-Bleed Sportswear Campaign Tiles */}
      <section className="bg-[#F5F1E8] text-[#101010]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#9A7B16]">
                Curated Lines
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-tight text-[#101010]">
                Featured Collections
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold tracking-[0.14em] uppercase text-[#101010] hover:text-[#9A7B16] transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
            >
              <span>View Full Catalogue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {isAdmin && categoryUploadFeedback && (
            <div
              className={`p-3 rounded-md text-xs font-medium ${
                categoryUploadFeedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-700 border border-red-200'
              }`}
            >
              {categoryUploadFeedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 min-[400px]:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {categories.map((cat) => {
              const target = collectionRouteBySlug[cat.slug] || `/shop?category=${cat.slug}`;
              const campaignLabel = collectionLabelBySlug[cat.slug] || 'VELTE Collection';
              const isUploading = uploadingCategoryId === cat.id;
              const isEditingFocal = isAdmin && editingFocalId === cat.id;
              const isSavingFocal = savingFocalId === cat.id;
              const activePosition = isEditingFocal
                ? `${draftFocal.x}% ${draftFocal.y}%`
                : cat.imagePosition || defaultPositionBySlug[cat.slug] || '50% 25%';
              const cleanImgSrc = cat.imageUrl?.trim() || '';
              const srcSet = cleanImgSrc ? buildCampaignSrcSet(cleanImgSrc) : undefined;
              const isBroken = Boolean(brokenTileIds[cat.id]) || !cleanImgSrc;

              return (
                <article
                  key={cat.id}
                  className="group relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-[#101010] flex flex-col justify-end isolate"
                >
                  {/* Full-bleed campaign link covering entire tile */}
                  <a
                    href={target}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(target);
                    }}
                    aria-label={`${cat.name} — Explore Collection`}
                    className="absolute inset-0 z-0 block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                  >
                    {!isBroken ? (
                      <img
                        src={cleanImgSrc}
                        srcSet={srcSet}
                        sizes={
                          srcSet
                            ? '(max-width: 639px) 50vw, (max-width: 1023px) 50vw, 25vw'
                            : undefined
                        }
                        alt={`${cat.name} sportswear campaign`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenTileIds((prev) => ({ ...prev, [cat.id]: true }))
                        }
                        style={{ objectPosition: activePosition }}
                        className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06] will-change-transform"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#101010] via-[#1B1B1B] to-[#2B2514] text-white/80 p-6 text-center">
                        <Shield className="w-8 h-8 text-[#D4AF37] mb-3" />
                        <span className="font-display text-lg uppercase tracking-wider">
                          {cat.name}
                        </span>
                      </div>
                    )}

                    {/* Dark gradient scrim for crisp bottom-left white typography */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#080808]/95 via-[#080808]/35 to-black/15 transition-opacity duration-300 group-hover:opacity-95"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 ring-1 ring-inset ring-white/10 group-hover:ring-[#D4AF37]/75 rounded-lg transition-colors duration-300 pointer-events-none"
                    />
                  </a>

                  {/* Admin-only Image Replacement & Focal Positioning Controls (Hidden from shoppers) */}
                  {isAdmin && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-2.5 right-2.5 z-20 flex flex-wrap items-center justify-end gap-1.5"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (isEditingFocal) {
                            setEditingFocalId(null);
                          } else {
                            setDraftFocal(
                              parseObjectPosition(
                                cat.imagePosition || defaultPositionBySlug[cat.slug]
                              )
                            );
                            setEditingFocalId(cat.id);
                          }
                        }}
                        aria-label={`Adjust focal position for ${cat.name}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider cursor-pointer transition-colors shadow-sm backdrop-blur-sm ${
                          isEditingFocal
                            ? 'bg-[#D4AF37] text-[#101010]'
                            : 'bg-[#101010]/85 text-white hover:bg-[#D4AF37] hover:text-[#101010]'
                        }`}
                      >
                        <Move className="w-3 h-3" />
                        <span>Focus</span>
                      </button>

                      <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#101010]/85 text-white hover:bg-[#D4AF37] hover:text-[#101010] backdrop-blur-sm text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider cursor-pointer transition-colors shadow-sm">
                        <Upload className="w-3 h-3" />
                        <span>{isUploading ? 'Uploading...' : 'Change Image'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={isUploading}
                          className="sr-only"
                          onChange={(e) => {
                            void handleCategoryImageUpload(
                              cat.id,
                              cat.name,
                              e.target.files?.[0] ?? null
                            );
                            e.currentTarget.value = '';
                          }}
                        />
                      </label>
                    </div>
                  )}

                  {/* Admin-only Inline Focal Point Adjuster Popover */}
                  {isEditingFocal && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute inset-x-2.5 top-12 z-30 bg-[#101010]/95 text-white border border-[#D4AF37]/40 rounded-md p-3 space-y-2.5 shadow-xl backdrop-blur-md"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#D4AF37]">
                          Focal Point ({draftFocal.x}% · {draftFocal.y}%)
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingFocalId(null)}
                          aria-label="Close focal point editor"
                          className="p-0.5 text-white/60 hover:text-white cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-1">
                        {[
                          { label: 'Top', x: 50, y: 15 },
                          { label: 'Upper', x: 50, y: 30 },
                          { label: 'Center', x: 50, y: 50 },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setDraftFocal({ x: preset.x, y: preset.y })}
                            className={`py-1 px-1.5 rounded text-[10px] font-semibold uppercase tracking-wider cursor-pointer transition-colors ${
                              draftFocal.x === preset.x && draftFocal.y === preset.y
                                ? 'bg-[#D4AF37] text-[#101010]'
                                : 'bg-white/10 text-white/80 hover:bg-white/20'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-1.5 text-[10px]">
                        <label className="flex items-center justify-between gap-2">
                          <span className="text-white/70 uppercase tracking-wider w-6">X</span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={draftFocal.x}
                            onChange={(e) =>
                              setDraftFocal((prev) => ({
                                ...prev,
                                x: Number(e.target.value),
                              }))
                            }
                            className="flex-1 accent-[#D4AF37] cursor-pointer"
                          />
                          <span className="font-mono tabular-nums w-8 text-right">
                            {draftFocal.x}%
                          </span>
                        </label>
                        <label className="flex items-center justify-between gap-2">
                          <span className="text-white/70 uppercase tracking-wider w-6">Y</span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={draftFocal.y}
                            onChange={(e) =>
                              setDraftFocal((prev) => ({
                                ...prev,
                                y: Number(e.target.value),
                              }))
                            }
                            className="flex-1 accent-[#D4AF37] cursor-pointer"
                          />
                          <span className="font-mono tabular-nums w-8 text-right">
                            {draftFocal.y}%
                          </span>
                        </label>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setEditingFocalId(null)}
                          className="px-2.5 py-1 rounded text-[10px] font-semibold uppercase tracking-wider bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isSavingFocal}
                          onClick={() => void handleSaveFocalPoint(cat.id, cat.name)}
                          className="px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-[#D4AF37] text-[#101010] hover:bg-white cursor-pointer disabled:opacity-60"
                        >
                          {isSavingFocal ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Bottom-Left Editorial Campaign Overlay */}
                  <div className="relative z-10 pointer-events-none p-3.5 sm:p-6 lg:p-7 space-y-1.5 sm:space-y-2.5">
                    <p className="text-[10px] sm:text-[11px] font-semibold tracking-[0.16em] sm:tracking-[0.2em] uppercase text-[#D4AF37]">
                      {campaignLabel}
                    </p>
                    <h3
                      className="font-display text-xl sm:text-2xl xl:text-[1.85rem] font-bold uppercase tracking-tight leading-[1.02] text-white"
                      style={{ textWrap: 'balance' }}
                    >
                      {cat.name}
                    </h3>
                    <div className="pt-0.5 sm:pt-1">
                      <span className="inline-flex items-center gap-1.5 sm:gap-2 text-[9px] min-[460px]:text-[10px] sm:text-xs font-bold tracking-[0.12em] sm:tracking-[0.16em] uppercase text-white group-hover:text-[#D4AF37] border-b border-white/35 group-hover:border-[#D4AF37] pb-0.5 transition-colors whitespace-nowrap">
                        <span>EXPLORE COLLECTION</span>
                        <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* D. New Arrivals & E. Best Sellers */}
      <section className="border-t border-[#101010]/10 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-16">
          {/* New Arrivals */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#9A7B16]">
                  Latest Releases
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#101010]">
                  New Arrivals
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="text-sm font-semibold text-[#101010] hover:text-[#9A7B16] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Shop All</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-80 rounded-lg bg-[#F7F6F2] animate-pulse border border-[#101010]/8"
                  />
                ))}
              </div>
            ) : newArrivals.length === 0 ? (
              <div className="bg-[#F7F6F2] border border-[#101010]/10 rounded-lg p-8 text-center space-y-2">
                <p className="font-display text-xl font-bold uppercase text-[#101010]">
                  New Drop Launching Soon
                </p>
                <p className="text-sm text-[#101010]/65 max-w-md mx-auto">
                  Live VELTE releases will appear here as soon as inventory is published.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {newArrivals.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>

          {/* Best Sellers */}
          <div className="pt-12 border-t border-[#101010]/10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#9A7B16]">
                  Signature Silhouettes
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#101010]">
                  Best Sellers
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/collections/football')}
                className="text-sm font-semibold text-[#101010] hover:text-[#9A7B16] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Football Jerseys</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {!loading && bestSellers.length === 0 ? (
              <div className="bg-[#F7F6F2] border border-[#101010]/10 rounded-lg p-8 text-center space-y-2">
                <p className="font-display text-xl font-bold uppercase text-[#101010]">
                  Curating Signature Pieces
                </p>
                <p className="text-sm text-[#101010]/65 max-w-md mx-auto">
                  Best-selling kits and studio essentials will be showcased here once added.
                </p>
              </div>
            ) : !loading ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {bestSellers.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* F. Brand Story */}
      <section className="bg-[#101010] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 overflow-hidden rounded-lg bg-[#1A1A1A]">
              <img
                src="/assets/aistudio/Tanzania_Runner_in_Yellow_Track_Jacket_6638965d.png"
                alt="VELTE runner wearing the yellow Tanzania running jacket"
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/10] lg:aspect-auto lg:h-full min-h-[300px] lg:min-h-[420px] object-cover object-[50%_22%]"
              />
            </div>

            <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#D4AF37]">
                  Born in Tanzania
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-tight text-white">
                  Crafted for Pitch, Street &amp; Endurance
                </h2>
              </div>

              <p className="text-sm sm:text-base text-white/75 leading-relaxed">
                Rooted in Dar es Salaam and inspired by East African sporting heritage, VELTE
                builds technical football jerseys, heavyweight studio wear, and breathable running
                apparel engineered to stand beside international sportswear houses.
              </p>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/about')}
                  className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] border border-[#D4AF37] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#101010] transition-colors text-xs font-bold tracking-[0.15em] uppercase rounded-md cursor-pointer"
                >
                  <span>Read Our Story</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* G. Newsletter Subscription */}
      <section className="bg-[#F7F6F2] border-t border-[#101010]/10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#9A7B16]">
              Private Dispatch
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#101010]">
              First Access to Drops
            </h2>
            <p className="text-sm text-[#101010]/70 max-w-md mx-auto">
              Receive release dates for the Tanzania Collection, limited matchday editions, and
              Dar es Salaam studio events.
            </p>
          </div>

          <form
            onSubmit={handleNewsletterSubmit}
            className="flex flex-col sm:flex-row gap-3 max-w-lg mx-auto"
          >
            <input
              type="email"
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              aria-label="Email address for VELTE newsletter"
              className="flex-1 px-4 py-3 min-h-[46px] bg-white border border-[#101010]/20 rounded-md text-sm text-[#101010] placeholder:text-[#101010]/45 focus:outline-none focus:border-[#101010]"
            />
            <button
              type="submit"
              disabled={newsletterStatus === 'submitting'}
              className="px-6 py-3 min-h-[46px] bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] transition-colors text-xs font-bold tracking-[0.15em] uppercase rounded-md whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {newsletterStatus === 'submitting' ? 'Joining...' : 'Subscribe'}
            </button>
          </form>

          {newsletterMessage && (
            <p
              className={`text-sm inline-flex items-center justify-center gap-1.5 ${
                newsletterStatus === 'success' ? 'text-emerald-800' : 'text-red-700'
              }`}
            >
              {newsletterStatus === 'success' && <CheckCircle2 className="w-4 h-4" />}
              <span>{newsletterMessage}</span>
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
