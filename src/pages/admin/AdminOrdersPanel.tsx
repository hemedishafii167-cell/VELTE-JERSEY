import React, { useState } from 'react';
import { authFetch } from '../../lib/firebase.ts';
import { formatSingleCurrency } from '../../lib/format.ts';
import type { OrderDTO, OrderStatus } from '../../types/velte.ts';

interface AdminOrdersPanelProps {
  orders: OrderDTO[];
  onRefresh: () => Promise<void>;
}

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'completed',
  'cancelled',
];

export const AdminOrdersPanel: React.FC<AdminOrdersPanelProps> = ({ orders, onRefresh }) => {
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    orders[0]?.id ?? null
  );
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [saving, setSaving] = useState(false);
  const [waRefDraft, setWaRefDraft] = useState<string>('');
  const [notesDraft, setNotesDraft] = useState<string>('');
  const [statusDraft, setStatusDraft] = useState<OrderStatus>('pending');
  const [feedback, setFeedback] = useState<string | null>(null);

  const filtered = orders.filter((o) =>
    statusFilter === 'ALL' ? true : o.status === statusFilter
  );

  const activeOrder =
    orders.find((o) => o.id === selectedOrderId) || filtered[0] || null;

  const selectOrder = (order: OrderDTO) => {
    setSelectedOrderId(order.id);
    setStatusDraft(order.status);
    setWaRefDraft(order.whatsappReference);
    setNotesDraft(order.notes);
    setFeedback(null);
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    setSaving(true);
    setFeedback(null);

    try {
      const res = await authFetch(`/api/admin/orders/${activeOrder.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: statusDraft,
          whatsappReference: waRefDraft,
          notes: notesDraft,
        }),
      });
      if (res.ok) {
        setFeedback('Order updated.');
        await onRefresh();
      } else {
        setFeedback('Could not update order.');
      }
    } catch {
      setFeedback('Network error updating order.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
            WhatsApp Order Management
          </h2>
          <p className="text-xs text-[#101010]/65">
            Inspect customer details, line items, update fulfillment status, and record WhatsApp
            references.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter orders by status"
          className="px-3 py-2 bg-white border border-[#101010]/15 rounded-md text-xs font-medium"
        >
          <option value="ALL">All Statuses ({orders.length})</option>
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st.toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-[#101010]/10 rounded-lg p-10 text-center text-sm text-[#101010]/65">
          No customer orders have been recorded yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Order List */}
          <div className="lg:col-span-6 bg-white border border-[#101010]/10 rounded-lg overflow-hidden divide-y divide-[#101010]/8">
            {filtered.map((o) => {
              const selected = activeOrder?.id === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => selectOrder(o)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    selected ? 'bg-[#F7F6F2]' : 'hover:bg-[#F7F6F2]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#101010]">
                      {o.orderNumber}
                    </span>
                    <span className="text-xs font-semibold uppercase text-[#9A7B16]">
                      {o.status}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-[#101010]/70">
                    <span>
                      {o.customerName} · {o.customerPhone}
                    </span>
                    <span className="font-mono font-semibold text-[#101010] tabular-nums">
                      {formatSingleCurrency(o.totalAmount, o.currency)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Order Detail & Inline Status Editor */}
          {activeOrder && (
            <div className="lg:col-span-6 bg-white border border-[#101010]/10 rounded-lg p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-[#9A7B16]">{activeOrder.orderNumber}</p>
                  <h3 className="font-display text-2xl font-bold uppercase text-[#101010]">
                    {activeOrder.customerName}
                  </h3>
                  <p className="text-xs text-[#101010]/65">
                    {activeOrder.customerPhone} · {activeOrder.deliveryLocation}
                  </p>
                </div>
                <div className="text-right font-mono text-sm font-semibold tabular-nums">
                  {formatSingleCurrency(activeOrder.totalAmount, activeOrder.currency)}
                </div>
              </div>

              <div className="bg-[#F7F6F2] rounded p-3.5 space-y-2 text-xs">
                <p className="font-semibold uppercase text-[#101010]/65">Items</p>
                {activeOrder.items.map((it) => (
                  <div key={it.id} className="flex justify-between gap-2">
                    <span>
                      {it.productName} ({it.size}) × {it.quantity}{' '}
                      <span className="font-mono text-[#101010]/55">[{it.sku}]</span>
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatSingleCurrency(it.lineTotal, activeOrder.currency)}
                    </span>
                  </div>
                ))}
              </div>

              <form onSubmit={handleUpdateOrder} className="space-y-3.5 pt-2 border-t border-[#101010]/10">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Order Status</label>
                    <select
                      value={statusDraft}
                      onChange={(e) => setStatusDraft(e.target.value as OrderStatus)}
                      className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs font-medium"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      WhatsApp Reference / Chat ID
                    </label>
                    <input
                      type="text"
                      value={waRefDraft}
                      onChange={(e) => setWaRefDraft(e.target.value)}
                      placeholder="e.g. WA-CONF-042"
                      className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Internal Notes</label>
                  <textarea
                    rows={2}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs"
                  />
                </div>

                {feedback && (
                  <p className="text-xs font-medium text-emerald-800">{feedback}</p>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] rounded text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Updating...' : 'Save Order Update'}
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
