import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatMoney, formatSingleCurrency } from '../lib/format.ts';
import { ProductImage } from '../components/ProductImage.tsx';
import type { OrderDTO } from '../types/velte.ts';

interface OrderReceiptState {
  order: OrderDTO;
  whatsappConfigured: boolean;
  whatsappUrl: string | null;
}

export const CartPage: React.FC = () => {
  const {
    cart,
    products,
    currency,
    setCurrency,
    settings,
    cartSubtotalTzs,
    cartSubtotalUsd,
    updateCartQty,
    updateCartSize,
    removeFromCart,
    clearCart,
    refreshStorefront,
    navigate,
  } = useStore();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceiptState | null>(null);
  const [copied, setCopied] = useState(false);

  const activeSubtotal = currency === 'TZS' ? cartSubtotalTzs : cartSubtotalUsd;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (phone.trim().length < 7) {
      setErrorMsg('Please enter a valid phone / WhatsApp number.');
      return;
    }
    if (deliveryLocation.trim().length < 3) {
      setErrorMsg('Please enter your delivery location (city, area, or street).');
      return;
    }
    if (cart.length === 0) {
      setErrorMsg('Your shopping bag is empty.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: fullName.trim(),
          customerPhone: phone.trim(),
          deliveryLocation: deliveryLocation.trim(),
          currency,
          notes: notes.trim(),
          items: cart.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not record order. Please verify stock and try again.');
        return;
      }

      setReceipt({
        order: data.order,
        whatsappConfigured: Boolean(data.whatsappConfigured),
        whatsappUrl: data.whatsappUrl || null,
      });
      clearCart();
      await refreshStorefront();
    } catch {
      setErrorMsg('Network error while saving your order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyMessage = async () => {
    if (!receipt?.order.whatsappMessage) return;
    try {
      await navigator.clipboard.writeText(receipt.order.whatsappMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  // Order Recorded & WhatsApp Handoff Confirmation Screen
  if (receipt) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto bg-white border border-[#101010]/10 rounded-lg p-6 sm:p-10 space-y-8">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9A7B16]">
                Order Recorded
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase text-[#101010]">
                Order {receipt.order.orderNumber}
              </h1>
              <p className="text-sm text-[#101010]/70">
                Your order has been saved in our system. Complete your WhatsApp confirmation
                below so our Dar es Salaam dispatch team can confirm delivery.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[#F7F6F2] rounded-md text-xs">
            <div>
              <p className="text-[#101010]/55 uppercase font-semibold">Customer</p>
              <p className="text-sm font-medium text-[#101010] mt-0.5">
                {receipt.order.customerName}
              </p>
              <p className="text-[#101010]/70 font-mono">{receipt.order.customerPhone}</p>
            </div>
            <div>
              <p className="text-[#101010]/55 uppercase font-semibold">Delivery Location</p>
              <p className="text-sm font-medium text-[#101010] mt-0.5">
                {receipt.order.deliveryLocation}
              </p>
            </div>
            <div>
              <p className="text-[#101010]/55 uppercase font-semibold">Order Total</p>
              <p className="text-sm font-mono font-semibold text-[#101010] mt-0.5 tabular-nums">
                {formatSingleCurrency(receipt.order.totalAmount, receipt.order.currency)}
              </p>
            </div>
          </div>

          {/* Formatted WhatsApp Message */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#101010]">
                Formatted WhatsApp Order Summary
              </h2>
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101010] hover:text-[#9A7B16] cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Message'}</span>
              </button>
            </div>
            <pre className="p-4 bg-[#101010] text-white/90 rounded-md font-mono text-xs whitespace-pre-wrap leading-relaxed overflow-x-auto">
              {receipt.order.whatsappMessage}
            </pre>
          </div>

          {/* WhatsApp Handoff Actions */}
          {receipt.whatsappConfigured && receipt.whatsappUrl ? (
            <div className="space-y-3">
              <a
                href={receipt.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] px-6 py-3.5 bg-[#1EB53A] text-white hover:bg-[#16962e] transition-colors rounded-md font-sans text-xs font-bold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Open WhatsApp to Send Order</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <p className="text-xs text-[#101010]/60 text-center">
                If your browser or embedded view prevents opening WhatsApp automatically, click{' '}
                <strong>Copy Message</strong> above and send it to our official WhatsApp line with
                reference <span className="font-mono">{receipt.order.orderNumber}</span>.
              </p>
            </div>
          ) : (
            <div className="p-4 bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-xs text-[#101010]/80 space-y-1.5">
              <p className="font-semibold text-[#101010]">
                Business WhatsApp Number Not Yet Configured
              </p>
              <p>
                Your order <span className="font-mono font-semibold">{receipt.order.orderNumber}</span>{' '}
                is saved in our database. An administrator can configure the store&apos;s official
                WhatsApp number in <strong>Admin Dashboard → Store Settings</strong>. You can copy
                the order summary above for your records.
              </p>
            </div>
          )}

          <div className="pt-4 border-t border-[#101010]/10 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate('/orders')}
              className="text-xs font-semibold uppercase tracking-wider text-[#101010] hover:text-[#9A7B16] cursor-pointer"
            >
              View Order Information &amp; Tracking
            </button>
            <button
              type="button"
              onClick={() => {
                setReceipt(null);
                navigate('/shop');
              }}
              className="px-5 py-2.5 bg-[#101010] text-white rounded-md text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6F2] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9A7B16]">
              Direct WhatsApp Ordering
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-tight text-[#101010]">
              Shopping Bag
            </h1>
          </div>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#101010]/75 hover:text-[#101010] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Continue Shopping</span>
          </button>
        </div>

        {/* Empty Cart State */}
        {cart.length === 0 ? (
          <div className="bg-white border border-[#101010]/10 rounded-lg p-12 text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#F7F6F2] flex items-center justify-center text-[#101010]/50">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
                Your Bag is Empty
              </h2>
              <p className="text-sm text-[#101010]/65 max-w-md mx-auto">
                Explore the Tanzania Collection, Football Jerseys, Lifestyle, and Running lines
                to add pieces to your bag.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-6 py-3 min-h-[44px] bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] transition-colors rounded-md text-xs font-bold uppercase tracking-[0.15em] cursor-pointer"
            >
              Explore Shop
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Cart Items List */}
            <div className="lg:col-span-7 space-y-4">
              {cart.map((item) => {
                const fullProduct = products.find((p) => p.id === item.productId);
                const availableVariants =
                  fullProduct?.variants.filter((v) => v.isActive && v.quantity > 0) ?? [];

                return (
                  <div
                    key={item.variantId}
                    className="bg-white border border-[#101010]/10 rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row gap-4"
                  >
                    <a
                      href={`/product/${item.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/product/${item.slug}`);
                      }}
                      className="w-full sm:w-28 rounded overflow-hidden shrink-0 block"
                    >
                      <ProductImage
                        src={item.imageUrl}
                        alt={item.name}
                        fallbackTitle={item.name}
                        aspectClassName="aspect-square"
                        sizes="120px"
                      />
                    </a>

                    <div className="flex-1 flex flex-col justify-between gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-mono text-[#101010]/55">
                            {item.variantSku}
                            {item.isDemo ? ' · Demo Catalogue' : ''}
                          </p>
                          <h2 className="font-sans text-base font-semibold text-[#101010]">
                            <a
                              href={`/product/${item.slug}`}
                              onClick={(e) => {
                                e.preventDefault();
                                navigate(`/product/${item.slug}`);
                              }}
                              className="hover:text-[#9A7B16]"
                            >
                              {item.name}
                            </a>
                          </h2>
                          <p className="text-xs text-[#101010]/65 mt-0.5 font-mono tabular-nums">
                            Unit: {formatMoney(item.priceTzs, item.priceUsd, currency)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeFromCart(item.variantId)}
                          aria-label={`Remove ${item.name}`}
                          className="p-2 text-[#101010]/45 hover:text-red-700 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#101010]/8">
                        <div className="flex items-center gap-3">
                          {/* Size switcher */}
                          <label className="text-xs text-[#101010]/65 flex items-center gap-1.5">
                            <span>Size:</span>
                            {availableVariants.length > 0 ? (
                              <select
                                value={item.variantId}
                                onChange={(e) => {
                                  const nextV = availableVariants.find(
                                    (v) => v.id === e.target.value
                                  );
                                  if (nextV) updateCartSize(item.variantId, nextV);
                                }}
                                className="px-2 py-1 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs font-semibold text-[#101010]"
                              >
                                {availableVariants.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.size}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="font-semibold text-[#101010]">{item.size}</span>
                            )}
                          </label>

                          {/* Quantity stepper */}
                          <div className="inline-flex items-center border border-[#101010]/15 rounded bg-[#F7F6F2]">
                            <button
                              type="button"
                              aria-label="Decrease item quantity"
                              onClick={() => updateCartQty(item.variantId, item.quantity - 1)}
                              className="w-8 h-8 flex items-center justify-center text-[#101010] cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase item quantity"
                              disabled={item.quantity >= item.maxStock}
                              onClick={() => updateCartQty(item.variantId, item.quantity + 1)}
                              className="w-8 h-8 flex items-center justify-center text-[#101010] disabled:opacity-40 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="font-mono text-sm font-semibold text-[#101010] tabular-nums">
                          {formatMoney(
                            item.priceTzs * item.quantity,
                            item.priceUsd * item.quantity,
                            currency
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Inline WhatsApp Checkout Form */}
            <aside className="lg:col-span-5 bg-white border border-[#101010]/10 rounded-lg p-6 sm:p-7 space-y-6 lg:sticky lg:top-24">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-[#101010]">
                  WhatsApp Checkout
                </h2>
                <p className="text-xs text-[#101010]/65">
                  No online card payment required. Submit your delivery details to record your
                  order and send it directly via WhatsApp.
                </p>
              </div>

              {/* Currency Selector inside checkout */}
              <div className="flex items-center justify-between p-3 bg-[#F7F6F2] rounded-md">
                <span className="text-xs font-semibold text-[#101010]">Order Currency</span>
                <div className="flex items-center gap-1">
                  {settings.tzsEnabled && (
                    <button
                      type="button"
                      onClick={() => setCurrency('TZS')}
                      className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                        currency === 'TZS'
                          ? 'bg-[#101010] text-white'
                          : 'text-[#101010]/70 hover:text-[#101010]'
                      }`}
                    >
                      TZS
                    </button>
                  )}
                  {settings.usdEnabled && (
                    <button
                      type="button"
                      onClick={() => setCurrency('USD')}
                      className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                        currency === 'USD'
                          ? 'bg-[#101010] text-white'
                          : 'text-[#101010]/70 hover:text-[#101010]'
                      }`}
                    >
                      USD
                    </button>
                  )}
                </div>
              </div>

              {/* Checkout Item Thumbnails */}
              <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div key={`checkout-${item.variantId}`} className="flex items-center gap-3 text-xs">
                    <div className="w-12 shrink-0 rounded overflow-hidden border border-[#101010]/10">
                      <ProductImage
                        src={item.imageUrl}
                        alt={item.name}
                        fallbackTitle={item.name}
                        aspectClassName="aspect-square"
                        sizes="48px"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[#101010] truncate">{item.name}</p>
                      <p className="text-[#101010]/60">
                        Size {item.size} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono text-[#101010] tabular-nums shrink-0">
                      {formatSingleCurrency(
                        (currency === 'TZS' ? item.priceTzs : item.priceUsd) * item.quantity,
                        currency
                      )}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 py-3 border-y border-[#101010]/10 text-sm">
                <div className="flex items-center justify-between text-[#101010]/75">
                  <span>Items ({cart.reduce((s, i) => s + i.quantity, 0)})</span>
                  <span className="font-mono tabular-nums">
                    {formatSingleCurrency(activeSubtotal, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between font-semibold text-[#101010] text-base pt-1">
                  <span>Order Total</span>
                  <span className="font-mono tabular-nums">
                    {formatSingleCurrency(activeSubtotal, currency)}
                  </span>
                </div>
              </div>

              <form onSubmit={handleCheckout} className="space-y-4">
                <div>
                  <label
                    htmlFor="checkout-name"
                    className="block text-xs font-semibold text-[#101010] mb-1.5"
                  >
                    Full Name *
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Amina Hassan"
                    className="w-full px-3.5 py-2.5 min-h-[44px] bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-sm text-[#101010] focus:outline-none focus:border-[#101010]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="checkout-phone"
                    className="block text-xs font-semibold text-[#101010] mb-1.5"
                  >
                    Phone / WhatsApp Number *
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +255 7XX XXX XXX"
                    className="w-full px-3.5 py-2.5 min-h-[44px] bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-sm text-[#101010] focus:outline-none focus:border-[#101010]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="checkout-location"
                    className="block text-xs font-semibold text-[#101010] mb-1.5"
                  >
                    Delivery Location *
                  </label>
                  <input
                    id="checkout-location"
                    type="text"
                    required
                    value={deliveryLocation}
                    onChange={(e) => setDeliveryLocation(e.target.value)}
                    placeholder="City, district, and street / landmark"
                    className="w-full px-3.5 py-2.5 min-h-[44px] bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-sm text-[#101010] focus:outline-none focus:border-[#101010]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="checkout-notes"
                    className="block text-xs font-semibold text-[#101010] mb-1.5"
                  >
                    Delivery Notes (Optional)
                  </label>
                  <textarea
                    id="checkout-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Preferred delivery time or sizing note"
                    className="w-full px-3.5 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-sm text-[#101010] focus:outline-none focus:border-[#101010]"
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] px-6 py-3.5 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] transition-colors rounded-md font-sans text-xs font-bold uppercase tracking-[0.15em] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{submitting ? 'Recording Order...' : 'ORDER VIA WHATSAPP'}</span>
                </button>
              </form>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};
