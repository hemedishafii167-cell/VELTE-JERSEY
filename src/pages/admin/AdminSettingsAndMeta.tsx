import React, { useState } from 'react';
import { Edit3, Image as ImageIcon, Upload } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { uploadAdminImage } from '../../lib/uploadImage.ts';
import type { CategoryDTO, CustomerSummaryDTO, StoreSettingsDTO } from '../../types/velte.ts';

interface CategoriesPanelProps {
  categories: CategoryDTO[];
  onRefresh: () => Promise<void>;
}

export const AdminCategoriesPanel: React.FC<CategoriesPanelProps> = ({
  categories,
  onRefresh,
}) => {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingCreate, setUploadingCreate] = useState(false);
  const [uploadingCatId, setUploadingCatId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{
    name: string;
    description: string;
    imageUrl: string;
    imagePosition: string;
    displayOrder: string;
  }>({ name: '', description: '', imageUrl: '', imagePosition: '50% 25%', displayOrder: '1' });
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await authFetch('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name, slug, description, imageUrl }),
      });
      if (res.ok) {
        setName('');
        setSlug('');
        setDescription('');
        setImageUrl('');
        setFeedback({ type: 'success', text: 'Category created.' });
        await onRefresh();
      } else {
        const d = await res.json();
        setFeedback({ type: 'error', text: d.error || 'Could not create category.' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCreateImageUpload = async (file: File | null) => {
    if (!file) return;
    setUploadingCreate(true);
    setFeedback(null);
    try {
      const uploadedUrl = await uploadAdminImage(file);
      setImageUrl(uploadedUrl);
      setFeedback({ type: 'success', text: 'Category image uploaded.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to upload image.',
      });
    } finally {
      setUploadingCreate(false);
    }
  };

  const handleReplaceCategoryImage = async (cat: CategoryDTO, file: File | null) => {
    if (!file) return;
    setUploadingCatId(cat.id);
    setFeedback(null);
    try {
      const uploadedUrl = await uploadAdminImage(file);
      const res = await authFetch(`/api/admin/categories/${cat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ imageUrl: uploadedUrl }),
      });
      if (!res.ok) {
        const d = await res.json();
        setFeedback({ type: 'error', text: d.error || 'Could not update category image.' });
        return;
      }
      if (editingId === cat.id) {
        setEditForm((prev) => ({ ...prev, imageUrl: uploadedUrl }));
      }
      setFeedback({ type: 'success', text: `${cat.name} cover image updated.` });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update category image.',
      });
    } finally {
      setUploadingCatId(null);
    }
  };

  const startEdit = (cat: CategoryDTO) => {
    setEditingId(cat.id);
    setEditForm({
      name: cat.name,
      description: cat.description,
      imageUrl: cat.imageUrl,
      imagePosition: cat.imagePosition || '50% 25%',
      displayOrder: String(cat.displayOrder),
    });
    setFeedback(null);
  };

  const handleSaveEdit = async (e: React.FormEvent, catId: string) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await authFetch(`/api/admin/categories/${catId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editForm.name,
          description: editForm.description,
          imageUrl: editForm.imageUrl,
          imagePosition: editForm.imagePosition,
          displayOrder: Number(editForm.displayOrder),
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setFeedback({ type: 'error', text: d.error || 'Could not update category.' });
        return;
      }
      setEditingId(null);
      setFeedback({ type: 'success', text: 'Collection updated.' });
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (cat: CategoryDTO) => {
    await authFetch(`/api/admin/categories/${cat.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !cat.isActive }),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
          Category &amp; Collection Management
        </h2>
        <p className="text-xs text-[#101010]/65">
          Upload homepage collection cover images, update descriptions, and control storefront
          visibility.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white border border-[#101010]/10 rounded-lg p-5 space-y-3"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-[#101010]">
          Add New Collection
        </p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold mb-1">Category Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Training Gear"
              className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Slug</label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="training-gear"
              className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Cover Image</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="/uploads/... or URL"
                className="flex-1 min-w-0 px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs"
              />
              <label className="inline-flex items-center gap-1 px-2.5 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs font-medium cursor-pointer hover:bg-[#101010] hover:text-white transition-colors shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingCreate ? '...' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    void handleCreateImageUpload(e.target.files?.[0] ?? null);
                    e.currentTarget.value = '';
                  }}
                />
              </label>
            </div>
          </div>
        </div>
        <div className="pt-1">
          <button
            type="submit"
            disabled={saving || uploadingCreate}
            className="px-4 py-2 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] transition-colors rounded text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Adding...' : 'Add Category'}
          </button>
        </div>
      </form>

      {feedback && (
        <div
          className={`p-3 rounded-md text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-700 border border-red-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="bg-white border border-[#101010]/10 rounded-lg overflow-hidden divide-y divide-[#101010]/8 text-xs">
        {categories.map((cat) => (
          <div key={cat.id} className="p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-20 aspect-[3/4] rounded bg-[#101010] border border-[#101010]/10 overflow-hidden shrink-0 flex items-center justify-center">
                  {cat.imageUrl ? (
                    cat.imageUrl.startsWith('/uploads/') ? (
                      <img
                        src={cat.imageUrl}
                        alt={cat.name}
                        style={{ objectPosition: cat.imagePosition || '50% 25%' }}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={cat.imageUrl}
                        alt={cat.name}
                        style={{ objectPosition: cat.imagePosition || '50% 25%' }}
                        className="w-full h-full object-cover"
                      />
                    )
                  ) : (
                    <ImageIcon className="w-5 h-5 text-white/40" />
                  )}
                </div>
                <div>
                  <p className="font-semibold text-sm text-[#101010]">{cat.name}</p>
                  <p className="text-[#101010]/60">
                    /{cat.slug} · Order #{cat.displayOrder} · Focus {cat.imagePosition || '50% 25%'}
                  </p>
                  <p className="text-[#101010]/70 mt-0.5 line-clamp-2 max-w-xl">
                    {cat.description}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] transition-colors rounded text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingCatId === cat.id ? 'Uploading...' : 'Change Image'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingCatId === cat.id}
                    className="sr-only"
                    onChange={(e) => {
                      void handleReplaceCategoryImage(cat, e.target.files?.[0] ?? null);
                      e.currentTarget.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => (editingId === cat.id ? setEditingId(null) : startEdit(cat))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#F7F6F2] text-[#101010] border border-[#101010]/15 hover:border-[#101010] rounded text-xs font-semibold cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{editingId === cat.id ? 'Close' : 'Edit'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void toggleActive(cat)}
                  className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                    cat.isActive
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-[#F7F6F2] text-[#101010]/60 border border-[#101010]/15'
                  }`}
                >
                  {cat.isActive ? 'Active' : 'Hidden'}
                </button>
              </div>
            </div>

            {editingId === cat.id && (
              <form
                onSubmit={(e) => void handleSaveEdit(e, cat.id)}
                className="p-4 bg-[#F7F6F2] border border-[#101010]/10 rounded-md space-y-3"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Collection Name *</label>
                    <input
                      type="text"
                      required
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-[#101010]/15 rounded text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Display Order</label>
                    <input
                      type="number"
                      min="1"
                      value={editForm.displayOrder}
                      onChange={(e) => setEditForm({ ...editForm, displayOrder: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-[#101010]/15 rounded text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Image URL</label>
                    <input
                      type="text"
                      value={editForm.imageUrl}
                      onChange={(e) => setEditForm({ ...editForm, imageUrl: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-[#101010]/15 rounded text-xs"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Campaign Focal Position (CSS object-position)
                    </label>
                    <input
                      type="text"
                      value={editForm.imagePosition}
                      onChange={(e) =>
                        setEditForm({ ...editForm, imagePosition: e.target.value })
                      }
                      placeholder="50% 25%"
                      className="w-full px-3 py-2 bg-white border border-[#101010]/15 rounded text-xs font-mono"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Top', value: '50% 15%' },
                      { label: 'Upper', value: '50% 28%' },
                      { label: 'Center', value: '50% 50%' },
                      { label: 'Lower', value: '50% 75%' },
                    ].map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() =>
                          setEditForm({ ...editForm, imagePosition: preset.value })
                        }
                        className={`px-2.5 py-2 rounded text-[11px] font-semibold cursor-pointer border ${
                          editForm.imagePosition === preset.value
                            ? 'bg-[#101010] text-white border-[#101010]'
                            : 'bg-white text-[#101010] border-[#101010]/15 hover:border-[#101010]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={editForm.description}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#101010]/15 rounded text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] rounded text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="px-3 py-2 border border-[#101010]/20 bg-white rounded text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminCustomersPanel: React.FC<{ customers: CustomerSummaryDTO[] }> = ({
  customers,
}) => (
  <div className="space-y-4">
    <div>
      <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
        Customer Directory
      </h2>
      <p className="text-xs text-[#101010]/65">
        Customers captured through direct WhatsApp orders.
      </p>
    </div>

    <div className="bg-white border border-[#101010]/10 rounded-lg overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-[#101010]/10 bg-[#F7F6F2] text-[#101010]/65 uppercase">
            <th className="py-3 px-4 font-semibold">Name</th>
            <th className="py-3 px-4 font-semibold">Phone / WhatsApp</th>
            <th className="py-3 px-4 font-semibold">Location</th>
            <th className="py-3 px-4 font-semibold">Orders</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#101010]/8">
          {customers.length === 0 ? (
            <tr>
              <td colSpan={4} className="py-8 text-center text-[#101010]/60">
                No customers recorded yet.
              </td>
            </tr>
          ) : (
            customers.map((c) => (
              <tr key={c.id}>
                <td className="py-3 px-4 font-semibold text-[#101010]">{c.fullName}</td>
                <td className="py-3 px-4 font-mono">{c.phone}</td>
                <td className="py-3 px-4 text-[#101010]/75">{c.defaultLocation}</td>
                <td className="py-3 px-4 font-mono tabular-nums">{c.orderCount}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </div>
);

interface SettingsPanelProps {
  initialSettings: StoreSettingsDTO;
  onRefresh: () => Promise<void>;
}

export const AdminSettingsPanel: React.FC<SettingsPanelProps> = ({
  initialSettings,
  onRefresh,
}) => {
  const [form, setForm] = useState<StoreSettingsDTO>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await authFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setMessage('Store settings saved.');
        await onRefresh();
      } else {
        setMessage('Could not save settings.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white border border-[#101010]/10 rounded-lg p-6 space-y-5 max-w-3xl"
    >
      <div>
        <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
          Store &amp; WhatsApp Settings
        </h2>
        <p className="text-xs text-[#101010]/65">
          Configure your official WhatsApp ordering number, currency availability, delivery
          information, and social channels.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold mb-1">Brand Name</label>
          <input
            type="text"
            value={form.brandName}
            onChange={(e) => setForm({ ...form, brandName: e.target.value })}
            className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Tagline</label>
          <input
            type="text"
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold mb-1">
            Business WhatsApp Number (International format)
          </label>
          <input
            type="tel"
            value={form.whatsappNumber}
            onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
            placeholder="+2557XXXXXXXX"
            className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-sm font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Support Email</label>
          <input
            type="email"
            value={form.supportEmail}
            onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
            className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold mb-1">Studio Location</label>
        <input
          type="text"
          value={form.supportLocation}
          onChange={(e) => setForm({ ...form, supportLocation: e.target.value })}
          className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-sm"
        />
      </div>

      <div className="flex items-center gap-6 text-xs">
        <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={form.tzsEnabled}
            onChange={(e) => setForm({ ...form, tzsEnabled: e.target.checked })}
          />
          <span>Enable Tanzanian Shillings (TZS)</span>
        </label>
        <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={form.usdEnabled}
            onChange={(e) => setForm({ ...form, usdEnabled: e.target.checked })}
          />
          <span>Enable US Dollars (USD)</span>
        </label>
      </div>

      <div>
        <label className="block text-xs font-semibold mb-1">Delivery Information</label>
        <textarea
          rows={3}
          value={form.deliveryInfo}
          onChange={(e) => setForm({ ...form, deliveryInfo: e.target.value })}
          className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-sm"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold mb-1">Instagram URL</label>
          <input
            type="url"
            value={form.instagramUrl}
            onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
            className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">TikTok URL</label>
          <input
            type="url"
            value={form.tiktokUrl}
            onChange={(e) => setForm({ ...form, tiktokUrl: e.target.value })}
            className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">X URL</label>
          <input
            type="url"
            value={form.xUrl}
            onChange={(e) => setForm({ ...form, xUrl: e.target.value })}
            className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs"
          />
        </div>
      </div>

      {message && <p className="text-xs font-medium text-emerald-800">{message}</p>}

      <button
        type="submit"
        disabled={saving}
        className="px-6 py-2.5 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
      >
        {saving ? 'Saving...' : 'Save Settings'}
      </button>
    </form>
  );
};
