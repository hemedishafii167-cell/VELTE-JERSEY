import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Upload } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { authFetch } from '../lib/firebase.ts';
import { uploadAdminImage } from '../lib/uploadImage.ts';

export const HomePage: React.FC = () => {
  const { navigate, categories, products, loading, isAdmin, refreshStorefront } = useStore();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [newsletterMessage, setNewsletterMessage] = useState('');
  const [uploadingCategoryId, setUploadingCategoryId] = useState<string | null>(null);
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
      await refreshStorefront();
      setCategoryUploadFeedback({
        type: 'success',
        text: `${categoryName} image updated.`,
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

  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 3);
  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 3);

  const collectionRouteBySlug: Record<string, string> = {
    tanzania: '/collections/tanzania',
    football: '/collections/football',
    lifestyle: '/collections/lifestyle',
    running: '/collections/running',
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

      {/* C. Campaign Banners & Featured Collections */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#9A7B16]">
              Curated Lines
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#101010]">
              Featured Collections
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#101010] hover:text-[#9A7B16] transition-colors cursor-pointer"
          >
            <span>View Full Catalogue</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Dual Campaign Banners */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <a
            href="/collections/tanzania"
            onClick={(e) => {
              e.preventDefault();
              navigate('/collections/tanzania');
            }}
            aria-label="The VELTE Collection — Style Has No Boundaries, Explore Women's"
            className="group block aspect-video rounded-lg overflow-hidden border border-[#101010]/15 bg-[#101010] transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-lg"
          >
            <img
              src="/assets/aistudio/velte_womens_collection_banner_e305fa34.png"
              alt="The VELTE Collection — Style Has No Boundaries"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
            />
          </a>

          <a
            href="/collections/football"
            onClick={(e) => {
              e.preventDefault();
              navigate('/collections/football');
            }}
            aria-label="The VELTE Collection — Represent Your Colors, Explore Men's"
            className="group block aspect-video rounded-lg overflow-hidden border border-[#101010]/15 bg-[#101010] transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-lg"
          >
            <img
              src="/assets/aistudio/velte_mens_collection_banner_a9b2d2d6.png"
              alt="The VELTE Collection — Represent Your Colors"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
            />
          </a>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {categories.map((cat) => {
            const target = collectionRouteBySlug[cat.slug] || `/shop?category=${cat.slug}`;
            const isUploading = uploadingCategoryId === cat.id;
            return (
              <div
                key={cat.id}
                className="group relative bg-white border border-[#101010]/10 rounded-lg overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative aspect-[4/3] bg-[#F7F6F2] overflow-hidden">
                  <a
                    href={target}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(target);
                    }}
                    className="block w-full h-full"
                  >
                    <img
                      src={cat.imageUrl}
                      alt={cat.name}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04] ${
                        cat.imageUrl.includes('Premium_VELTE_Kilimanjaro_Jersey')
                          ? 'object-[50%_38%]'
                          : cat.imageUrl.includes('image_86b3e0f7')
                            ? 'object-[50%_28%]'
                            : 'object-center'
                      }`}
                    />
                  </a>
                  {isAdmin && (
                    <label
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#101010]/85 text-white hover:bg-[#D4AF37] hover:text-[#101010] backdrop-blur-sm text-[11px] font-semibold uppercase tracking-wider cursor-pointer transition-colors shadow-sm"
                    >
                      <Upload className="w-3.5 h-3.5" />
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
                  )}
                </div>
                <a
                  href={target}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(target);
                  }}
                  className="p-5 flex-1 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <h3 className="font-display text-xl font-bold uppercase tracking-wide text-[#101010] group-hover:text-[#9A7B16] transition-colors">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-[#101010]/65 leading-relaxed line-clamp-2">
                      {cat.description}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101010]">
                    <span>Explore</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </a>
              </div>
            );
          })}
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
