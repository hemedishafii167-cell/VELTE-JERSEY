import React, { useState } from 'react';
import { PackageCheck, Search, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatSingleCurrency } from '../lib/format.ts';
import type { CurrencyCode } from '../types/velte.ts';

interface LookupResult {
  orderNumber: string;
  status: string;
  currency: CurrencyCode;
  totalAmount: number;
  deliveryLocation: string;
  whatsappReference: string;
  createdAt: string;
  items: Array<{
    productName: string;
    sku: string;
    size: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
}

export const OrderInfoPage: React.FC = () => {
  const { settings } = useStore();
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LookupResult | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    try {
      setLoading(true);
      const res = await fetch('/api/orders/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No matching order found.');
        return;
      }
      setResult(data.order);
    } catch {
      setError('Unable to check order status right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2]">
      <section className="bg-[#101010] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-2">
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#D4AF37]">
            Ordering &amp; Delivery
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-tight">
            Order Information
          </h1>
          <p className="text-sm text-white/75 max-w-xl">
            How WhatsApp ordering works, delivery timelines across Tanzania and international
            destinations, and live order status lookup.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#101010]/10 rounded-lg p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2.5">
              <Truck className="w-5 h-5 text-[#9A7B16]" />
              <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
                Delivery &amp; Dispatch
              </h2>
            </div>
            <p className="text-sm text-[#101010]/75 leading-relaxed">{settings.deliveryInfo}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[#101010]/10 text-xs">
              <div>
                <p className="font-semibold text-[#101010]">Dar es Salaam</p>
                <p className="text-[#101010]/65 mt-0.5">Same-day or 24-hour rider dispatch</p>
              </div>
              <div>
                <p className="font-semibold text-[#101010]">Tanzania Regional</p>
                <p className="text-[#101010]/65 mt-0.5">2–4 business days via verified courier</p>
              </div>
              <div>
                <p className="font-semibold text-[#101010]">East Africa &amp; Global</p>
                <p className="text-[#101010]/65 mt-0.5">4–7 business days tracked air express</p>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#101010]/10 rounded-lg p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2.5">
              <PackageCheck className="w-5 h-5 text-[#9A7B16]" />
              <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
                WhatsApp Ordering Process
              </h2>
            </div>
            <ol className="space-y-2.5 text-sm text-[#101010]/75 list-decimal list-inside">
              <li>Select your silhouette, size, and quantity and add items to your bag.</li>
              <li>Choose your preferred currency (TZS or USD) and enter your delivery details.</li>
              <li>Click <strong>ORDER VIA WHATSAPP</strong> to record your order and generate your itemized summary.</li>
              <li>Confirm dispatch and payment directly with our Dar es Salaam concierge on WhatsApp.</li>
            </ol>
          </div>
        </div>

        {/* Customer Order Status Lookup */}
        <div className="lg:col-span-5 bg-white border border-[#101010]/10 rounded-lg p-6 sm:p-7 space-y-5 h-fit">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
              Track Your Order
            </h2>
            <p className="text-xs text-[#101010]/65">
              Enter your order number and the phone number used at checkout.
            </p>
          </div>

          <form onSubmit={handleLookup} className="space-y-3.5">
            <div>
              <label htmlFor="lookup-order" className="block text-xs font-semibold mb-1">
                Order Number
              </label>
              <input
                id="lookup-order"
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. VLT-20261216-XXXX"
                className="w-full px-3.5 py-2.5 min-h-[42px] bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-sm font-mono"
              />
            </div>

            <div>
              <label htmlFor="lookup-phone" className="block text-xs font-semibold mb-1">
                Phone Number
              </label>
              <input
                id="lookup-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone number used on order"
                className="w-full px-3.5 py-2.5 min-h-[42px] bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] px-5 py-2.5 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] transition-colors rounded-md text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{loading ? 'Checking...' : 'Check Order Status'}</span>
            </button>
          </form>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-3">
              {error}
            </p>
          )}

          {result && (
            <div className="pt-4 border-t border-[#101010]/10 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-sm">{result.orderNumber}</span>
                <span className="uppercase font-semibold text-[#9A7B16]">
                  Status: {result.status}
                </span>
              </div>
              <p className="text-[#101010]/70">Delivery: {result.deliveryLocation}</p>
              <div className="space-y-1.5 bg-[#F7F6F2] p-3 rounded">
                {result.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between gap-2">
                    <span>
                      {it.productName} ({it.size}) × {it.quantity}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatSingleCurrency(it.lineTotal, result.currency)}
                    </span>
                  </div>
                ))}
                <div className="pt-2 border-t border-[#101010]/10 flex justify-between font-semibold">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">
                    {formatSingleCurrency(result.totalAmount, result.currency)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
