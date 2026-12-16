import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';

export const AboutPage: React.FC = () => {
  const { navigate } = useStore();

  return (
    <div className="bg-[#F7F6F2] min-h-screen">
      <section className="bg-[#101010] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#D4AF37]">
              Our Story · Dar es Salaam, Tanzania
            </p>
            <h1 className="font-display text-4xl sm:text-6xl font-bold uppercase tracking-tight leading-[0.98]">
              Sportswear Built From Tanzanian Identity
            </h1>
            <p className="text-sm sm:text-base text-white/75 leading-relaxed">
              VELTE exists to bridge East African sporting pride with international garment
              engineering. From floodlit pitches in Dar es Salaam to high-altitude dawn runs in
              Arusha and diaspora terraces worldwide, every silhouette carries intention.
            </p>
          </div>
          <div className="lg:col-span-6 rounded-lg overflow-hidden">
            <img
              src="/src/assets/images/editorial_kilimanjaro_story_1797415426167.jpg"
              alt="VELTE athletes training at dawn near Mount Kilimanjaro"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover aspect-[16/10]"
            />
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white border border-[#101010]/10 rounded-lg p-7 space-y-3">
            <p className="font-mono text-xs text-[#9A7B16]">01. Design Language</p>
            <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
              Restraint &amp; Heritage
            </h2>
            <p className="text-sm text-[#101010]/70 leading-relaxed">
              Anchored in matte obsidian black, warm limestone cream, and champagne gold—with
              disciplined nods to Tanzania&apos;s green, yellow, and blue palette.
            </p>
          </div>

          <div className="bg-white border border-[#101010]/10 rounded-lg p-7 space-y-3">
            <p className="font-mono text-xs text-[#9A7B16]">02. Performance Craft</p>
            <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
              Climate-Engineered Fabrics
            </h2>
            <p className="text-sm text-[#101010]/70 leading-relaxed">
              Breathable micro-jacquard knits for coastal humidity, paired with heavyweight
              French terry designed for off-pitch travel and evening studio wear.
            </p>
          </div>

          <div className="bg-white border border-[#101010]/10 rounded-lg p-7 space-y-3">
            <p className="font-mono text-xs text-[#9A7B16]">03. Direct Service</p>
            <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
              Personal Concierge Dispatch
            </h2>
            <p className="text-sm text-[#101010]/70 leading-relaxed">
              Every order routes directly to our team via WhatsApp in TZS or USD, ensuring clear
              sizing verification and reliable regional or international delivery.
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#101010]/10 rounded-lg p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-display text-3xl font-bold uppercase text-[#101010]">
              Wear Your Identity
            </h2>
            <p className="text-sm text-[#101010]/70">
              Explore the flagship Tanzania Collection or browse all silhouettes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/collections/tanzania')}
            className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] transition-colors rounded-md text-xs font-bold uppercase tracking-[0.14em] cursor-pointer"
          >
            <span>Explore Tanzania Collection</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
};
