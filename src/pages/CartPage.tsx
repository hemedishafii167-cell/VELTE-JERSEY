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
import { formatSingleCurrency, resolveEffectiveCurrency } from '../lib/format.ts';
import { ProductImage } from '../components/ProductImage.tsx';
import type { OrderDTO } from '../types/velte.ts';

interface OrderReceiptState {
  order: OrderDTO;
  whatsappConfigured: boolean;
  whatsappUrl: string | null;
}

interface FieldErrors {
  fullName?: string;
  phone?: string;
  deliveryLocation?: string;
}

function validatePhoneInput(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) {
    return 'Please enter your WhatsApp number.';
  }
  if (!/^[+\d\s()-]+$/.test(trimmed)) {
    return 'Use digits, spaces, or + country code (e.g. +255 7XX XXX XXX).';
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 15) {
    return 'Enter a valid Tanzanian or international WhatsApp number (9–15 digits).';
  }
  return undefined;
}

export const CartPage: React.FC = () => {
  const {
    cart,
    products,
    currency,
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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceiptState | null>(null);
  const [copied, setCopied] = useState(false);
  const [whatsappAttempted, setWhatsappAttempted] = useState(false);

  const hasUsdUnavailable = cart.some((item) => Number(item.priceUsd) <= 0);
  const effectiveCurrency =
    currency === 'USD' && hasUsdUnavailable ? 'TZS' : currency;
  const activeSubtotal = effectiveCurrency === 'TZS' ? cartSubtotalTzs : cartSubtotalUsd;
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const validateForm = (): boolean => {
    const nextErrors: FieldErrors = {};
    if (fullName.trim().length < 2) {
      nextErrors.fullName = 'Please enter your full name.';
    }
    const phoneErr = validatePhoneInput(phone);
    if (phoneErr) {
      nextErrors.phone = phoneErr;
    }
    if (deliveryLocation.trim().length < 2) {
      nextErrors.deliveryLocation = 'Please enter your city or delivery area.';
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (cart.length === 0) {
      setErrorMsg('Your shopping bag is empty.');
      return;
    }

    if (!validateForm()) {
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
          currency: effectiveCurrency,
          items: cart.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.error || 'Could not record order. Please verify stock and try again.'
        );
        return;
      }

      setReceipt({
        order: data.order,
        whatsappConfigured: Boolean(data.whatsappConfigured),
        whatsappUrl: data.whatsappUrl || null,
      });
      setWhatsappAttempted(false);
      clearCart();
      await refreshStorefront();
    } catch {
      setErrorMsg('Network error while recording your order. Please try again.');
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
      // Clipboard blocked in restricted browser contexts
    }
  };

  // Post-Submit Order Recorded & WhatsApp Handoff Screen
  if (receipt) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto bg-white border border-[#111111]/10 rounded-lg p-6 sm:p-10 space-y-8">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-full bg-[#F7F6F2] border border-[#D4AF37]/50 text-[#111111] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-[#9A7B16]" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9A7B16]">
                Order Submitted · Pending WhatsApp Confirmation
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase text-[#111111]">
                Reference {receipt.order.orderNumber}
              </h1>
              <p className="text-sm text-[#111111]/70 leading-relaxed">
                Your order details have been recorded. Send the prepared WhatsApp message below so
                our team can personally confirm your order and delivery arrangements.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[#F7F6F2] border border-[#111111]/8 rounded-md text-xs">
            <div>
              <p className="text-[#111111]/55 uppercase font-semibold tracking-wider">Customer</p>
              <p className="text-sm font-medium text-[#111111] mt-1">
                {receipt.order.customerName}
              </p>
              <p className="text-[#111111]/70 font-mono mt-0.5">{receipt.order.customerPhone}</p>
            </div>
            <div>
              <p className="text-[#111111]/55 uppercase font-semibold tracking-wider">
                Delivery Location
              </p>
              <p className="text-sm font-medium text-[#111111] mt-1">
                {receipt.order.deliveryLocation}
              </p>
            </div>
            <div>
              <p className="text-[#111111]/55 uppercase font-semibold tracking-wider">
                Order Subtotal
              </p>
              <p className="text-sm font-mono font-semibold text-[#111111] mt-1 tabular-nums">
                {formatSingleCurrency(receipt.order.totalAmount, receipt.order.currency)}
              </p>
              <p className="text-[11px] text-[#111111]/60 mt-0.5">+ delivery to be confirmed</p>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#111111]">
                WhatsApp Order Message
              </h2>
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:text-[#9A7B16] transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Message'}</span>
              </button>
            </div>
            <pre className="p-4 bg-[#111111] text-white/90 rounded-md font-mono text-xs whitespace-pre-wrap leading-relaxed overflow-x-auto">
              {receipt.order.whatsappMessage}
            </pre>
          </div>

          {receipt.whatsappConfigured && receipt.whatsappUrl ? (
            <div className="space-y-3">
              <a
                href={receipt.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setWhatsappAttempted(true)}
                className="w-full min-h-[50px] px-6 py-3.5 bg-[#111111] text-white hover:bg-[#262626] transition-colors rounded-md font-sans text-xs font-bold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2.5"
              >
                <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                <span>Open WhatsApp to Send Order</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <p className="text-xs text-[#111111]/65 text-center leading-relaxed">
                {whatsappAttempted
                  ? 'WhatsApp did not open automatically? Click Copy Message above and send it directly to our official WhatsApp line with your order reference.'
                  : 'Your order is confirmed only after our team verifies stock and delivery details with you on WhatsApp.'}
              </p>
            </div>
          ) : (
            <div className="p-4 bg-[#F7F6F2] border border-[#111111]/15 rounded-md text-xs text-[#111111]/80 space-y-1.5">
              <p className="font-semibold text-[#111111]">
                Official WhatsApp Number Not Configured
              </p>
              <p>
                Your order <span className="font-mono font-semibold">{receipt.order.orderNumber}</span>{' '}
                has been recorded. Please copy the message above and share it with VELTE customer
                support once the store WhatsApp number is configured in Admin Settings.
              </p>
            </div>
          )}

          <div className="pt-4 border-t border-[#111111]/10 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate('/orders')}
              className="text-xs font-semibold uppercase tracking-wider text-[#111111]/80 hover:text-[#9A7B16] transition-colors cursor-pointer"
            >
              View Order Information &amp; Tracking
            </button>
            <button
              type="button"
              onClick={() => {
                setReceipt(null);
                navigate('/shop');
              }}
              className="px-5 py-2.5 bg-[#111111] text-white hover:bg-[#262626] transition-colors rounded-md text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6F2] py-8 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Empty Cart State */}
        {cart.length === 0 ? (
          <div className="max-w-2xl mx-auto bg-white border border-[#111111]/10 rounded-lg px-6 py-16 sm:p-16 text-center space-y-6">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#F7F6F2] border border-[#111111]/10 flex items-center justify-center text-[#111111]/70">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9A7B16]">
                VELTE Checkout
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#111111]">
                YOUR BAG IS EMPTY
              </h1>
              <p className="text-sm text-[#111111]/65 max-w-md mx-auto">
                Discover the latest VELTE sportswear collection.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="inline-flex items-center justify-center px-7 py-3.5 min-h-[48px] bg-[#111111] text-white hover:bg-[#262626] transition-colors rounded-md text-xs font-bold uppercase tracking-[0.16em] cursor-pointer"
            >
              EXPLORE COLLECTION
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* LEFT COLUMN — SHOPPING BAG */}
            <section aria-labelledby="shopping-bag-heading" className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#111111]/10">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9A7B16]">
                    Your Selection
                  </p>
                  <div className="flex items-baseline gap-3">
                    <h1
                      id="shopping-bag-heading"
                      className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#111111]"
                    >
                      Shopping Bag
                    </h1>
                    <span className="text-xs font-medium text-[#111111]/60 tabular-nums">
                      ({totalItems} {totalItems === 1 ? 'item' : 'items'})
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/shop')}
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#111111]/75 hover:text-[#111111] transition-colors cursor-pointer py-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Continue Shopping</span>
                </button>
              </div>

              <div className="space-y-3.5">
                {cart.map((item) => {
                  const fullProduct = products.find((p) => p.id === item.productId);
                  const categoryLabel =
                    fullProduct?.categoryName || item.categoryName || 'VELTE Collection';
                  const availableVariants =
                    fullProduct?.variants.filter((v) => v.isActive && v.quantity > 0) ?? [];
                  const itemCurrency = resolveEffectiveCurrency(
                    item.priceTzs,
                    item.priceUsd,
                    effectiveCurrency
                  );
                  const unitPrice = itemCurrency === 'TZS' ? item.priceTzs : item.priceUsd;
                  const lineTotal = unitPrice * item.quantity;

                  return (
                    <article
                      key={item.variantId}
                      className="bg-white border border-[#111111]/10 rounded-lg p-4 sm:p-5 flex gap-4 sm:gap-5 items-start transition-colors hover:border-[#111111]/20"
                    >
                      <a
                        href={`/product/${item.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/product/${item.slug}`);
                        }}
                        className="w-24 sm:w-28 rounded-md overflow-hidden shrink-0 block border border-[#111111]/8"
                      >
                        <ProductImage
                          src={item.imageUrl}
                          alt={item.name}
                          fallbackTitle={item.name}
                          aspectClassName="aspect-[4/5]"
                          sizes="(max-width: 640px) 96px, 112px"
                        />
                      </a>

                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#111111]/55 truncate">
                              {categoryLabel}
                            </p>
                            <h2 className="font-sans text-sm sm:text-base font-semibold text-[#111111] leading-snug">
                              <a
                                href={`/product/${item.slug}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  navigate(`/product/${item.slug}`);
                                }}
                                className="hover:text-[#9A7B16] transition-colors"
                              >
                                {item.name}
                              </a>
                            </h2>
                            <p className="text-xs text-[#111111]/65 font-mono tabular-nums">
                              Unit: {formatSingleCurrency(unitPrice, itemCurrency)}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeFromCart(item.variantId)}
                            aria-label={`Remove ${item.name} (${item.size})`}
                            className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-md text-[#111111]/45 hover:text-[#991B1B] hover:bg-[#F7F6F2] transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#111111]/8">
                          <div className="flex flex-wrap items-center gap-3">
                            {/* Size Display / Selector */}
                            <label className="text-xs text-[#111111]/65 flex items-center gap-1.5">
                              <span>Size</span>
                              {availableVariants.length > 0 ? (
                                <select
                                  aria-label={`Selected size for ${item.name}`}
                                  value={item.variantId}
                                  onChange={(e) => {
                                    const nextV = availableVariants.find(
                                      (v) => v.id === e.target.value
                                    );
                                    if (nextV) updateCartSize(item.variantId, nextV);
                                  }}
                                  className="px-2.5 py-1.5 min-h-[38px] bg-[#F7F6F2] border border-[#111111]/15 rounded text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#111111]"
                                >
                                  {availableVariants.map((v) => (
                                    <option key={v.id} value={v.id}>
                                      {v.size}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="px-2.5 py-1 bg-[#F7F6F2] rounded text-xs font-semibold text-[#111111]">
                                  {item.size}
                                </span>
                              )}
                            </label>

                            {/* Touch-Friendly Quantity Stepper */}
                            <div
                              role="group"
                              aria-label={`Quantity controls for ${item.name}`}
                              className="inline-flex items-center border border-[#111111]/15 rounded-md bg-[#F7F6F2]"
                            >
                              <button
                                type="button"
                                aria-label={`Decrease quantity of ${item.name}`}
                                onClick={() => updateCartQty(item.variantId, item.quantity - 1)}
                                className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center text-[#111111] hover:bg-white/70 transition-colors cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-8 text-center font-mono text-xs font-semibold text-[#111111] tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase quantity of ${item.name}`}
                                disabled={item.quantity >= item.maxStock}
                                onClick={() => updateCartQty(item.variantId, item.quantity + 1)}
                                className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center text-[#111111] hover:bg-white/70 transition-colors disabled:opacity-35 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <p className="font-mono text-sm sm:text-base font-semibold text-[#111111] tabular-nums">
                            {formatSingleCurrency(lineTotal, itemCurrency)}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/shop')}
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#111111]/70 hover:text-[#111111] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Continue Shopping</span>
                </button>
              </div>
            </section>

            {/* RIGHT COLUMN — ORDER CHECKOUT (Sticky on Desktop) */}
            <aside
              aria-labelledby="checkout-heading"
              className="lg:col-span-5 bg-white border border-[#111111]/10 rounded-lg p-6 sm:p-7 space-y-6 lg:sticky lg:top-24 shadow-xs"
            >
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9A7B16]">
                  Direct Checkout
                </p>
                <h2
                  id="checkout-heading"
                  className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-tight text-[#111111]"
                >
                  Complete Your Order
                </h2>
                <p className="text-xs text-[#111111]/65 leading-relaxed">
                  Enter your name, WhatsApp number, and delivery area to send your order directly to
                  VELTE.
                </p>
              </div>

              {/* Order Financial Summary */}
              <div className="space-y-2.5 py-4 border-y border-[#111111]/10 text-xs sm:text-sm">
                <div className="flex items-center justify-between text-[#111111]/70">
                  <span>
                    Subtotal ({totalItems} {totalItems === 1 ? 'item' : 'items'})
                  </span>
                  <span className="font-mono tabular-nums text-[#111111]">
                    {formatSingleCurrency(activeSubtotal, effectiveCurrency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#111111]/70">
                  <span>Delivery</span>
                  <span className="font-medium text-[#111111]">To be confirmed</span>
                </div>
                <div className="flex items-center justify-between text-[#111111]/70">
                  <span>Currency</span>
                  <span className="font-mono text-xs font-semibold text-[#111111]">
                    {effectiveCurrency}
                  </span>
                </div>
                {currency === 'USD' && hasUsdUnavailable && (
                  <p className="text-[11px] text-[#9A7B16]">
                    Bag contains TZS-only items; order summary is calculated in TZS.
                  </p>
                )}
                <div className="flex items-baseline justify-between gap-2 pt-2.5 border-t border-[#111111]/10 text-sm sm:text-base font-semibold text-[#111111]">
                  <span>Total</span>
                  <span className="font-mono tabular-nums text-right">
                    {formatSingleCurrency(activeSubtotal, effectiveCurrency)}{' '}
                    <span className="font-sans text-xs font-normal text-[#111111]/65">
                      + delivery
                    </span>
                  </span>
                </div>
              </div>

              {/* Simplified 3-Field Customer Form */}
              <form onSubmit={handleCheckout} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="checkout-name"
                    className="block text-xs font-semibold text-[#111111] mb-1.5"
                  >
                    Full Name <span className="text-[#9A7B16]">*</span>
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (fieldErrors.fullName) {
                        setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                      }
                    }}
                    placeholder="Enter your full name."
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    aria-describedby={fieldErrors.fullName ? 'checkout-name-error' : undefined}
                    className={`w-full px-3.5 py-2.5 min-h-[46px] bg-[#F7F6F2] border rounded-md text-sm text-[#111111] placeholder:text-[#111111]/40 focus:outline-none transition-colors ${
                      fieldErrors.fullName
                        ? 'border-[#991B1B] focus:border-[#991B1B]'
                        : 'border-[#111111]/15 focus:border-[#111111]'
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p id="checkout-name-error" className="mt-1 text-xs text-[#991B1B]">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-phone"
                    className="block text-xs font-semibold text-[#111111] mb-1.5"
                  >
                    WhatsApp Number <span className="text-[#9A7B16]">*</span>
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (fieldErrors.phone) {
                        setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                      }
                    }}
                    placeholder="+255 7XX XXX XXX"
                    aria-invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={fieldErrors.phone ? 'checkout-phone-error' : undefined}
                    className={`w-full px-3.5 py-2.5 min-h-[46px] bg-[#F7F6F2] border rounded-md text-sm text-[#111111] placeholder:text-[#111111]/40 focus:outline-none transition-colors ${
                      fieldErrors.phone
                        ? 'border-[#991B1B] focus:border-[#991B1B]'
                        : 'border-[#111111]/15 focus:border-[#111111]'
                    }`}
                  />
                  {fieldErrors.phone && (
                    <p id="checkout-phone-error" className="mt-1 text-xs text-[#991B1B]">
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-location"
                    className="block text-xs font-semibold text-[#111111] mb-1.5"
                  >
                    Delivery Location <span className="text-[#9A7B16]">*</span>
                  </label>
                  <input
                    id="checkout-location"
                    type="text"
                    required
                    autoComplete="address-level2"
                    value={deliveryLocation}
                    onChange={(e) => {
                      setDeliveryLocation(e.target.value);
                      if (fieldErrors.deliveryLocation) {
                        setFieldErrors((prev) => ({ ...prev, deliveryLocation: undefined }));
                      }
                    }}
                    placeholder="City / Area (e.g. Dar es Salaam, Mikocheni)."
                    aria-invalid={Boolean(fieldErrors.deliveryLocation)}
                    aria-describedby={
                      fieldErrors.deliveryLocation ? 'checkout-location-error' : undefined
                    }
                    className={`w-full px-3.5 py-2.5 min-h-[46px] bg-[#F7F6F2] border rounded-md text-sm text-[#111111] placeholder:text-[#111111]/40 focus:outline-none transition-colors ${
                      fieldErrors.deliveryLocation
                        ? 'border-[#991B1B] focus:border-[#991B1B]'
                        : 'border-[#111111]/15 focus:border-[#111111]'
                    }`}
                  />
                  {fieldErrors.deliveryLocation && (
                    <p id="checkout-location-error" className="mt-1 text-xs text-[#991B1B]">
                      {fieldErrors.deliveryLocation}
                    </p>
                  )}
                </div>

                {errorMsg && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3.5 py-2.5"
                  >
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[52px] px-6 py-3.5 bg-[#111111] text-white hover:bg-[#262626] transition-all duration-150 rounded-md font-sans text-xs font-bold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                  <span>{submitting ? 'RECORDING ORDER...' : 'ORDER VIA WHATSAPP'}</span>
                </button>

                <p className="text-[11px] text-[#111111]/65 leading-relaxed text-center">
                  No online card payment required. Submit your order and we&apos;ll contact you on
                  WhatsApp to confirm delivery and payment arrangements.
                </p>
              </form>

              {/* Subtle Editorial Reassurance */}
              <ul className="pt-4 border-t border-[#111111]/10 grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-4 text-[11px] text-[#111111]/70">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#9A7B16] shrink-0" />
                  <span>Secure order processing</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#9A7B16] shrink-0" />
                  <span>Personal WhatsApp order confirmation</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#9A7B16] shrink-0" />
                  <span>Delivery arrangements confirmed directly</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#9A7B16] shrink-0" />
                  <span>Premium VELTE sportswear</span>
                </li>
              </ul>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};
