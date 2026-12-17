import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  Edit3,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { uploadAdminImage } from '../../lib/uploadImage.ts';
import { formatCategorySku, getCategorySkuCode } from '../../lib/sku.ts';
import { ProductImage } from '../../components/ProductImage.tsx';
import type { CategoryDTO, ProductDTO } from '../../types/velte.ts';

type CatalogueStatusFilter = 'active' | 'archived' | 'all';

interface AdminProductsPanelProps {
  products: ProductDTO[];
  categories: CategoryDTO[];
  onRefresh: () => Promise<void>;
  onProductRemoved?: (deletedId: string) => void;
  onProductUpdated?: (product: ProductDTO) => void;
}

const DEFAULT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

type ImageFormField = 'frontImage' | 'backImage' | 'sideImage' | 'detailImage';

interface ProductFormState {
  id?: string;
  name: string;
  sku: string;
  primaryCategoryId: string;
  categoryIds: string[];
  description: string;
  fabricDetails: string;
  priceTzs: string;
  priceUsd: string;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isActive: boolean;
  isDemo: boolean;
  frontImage: string;
  backImage: string;
  sideImage: string;
  detailImage: string;
  detailViewType: 'detail' | 'closeup';
  sizes: Record<string, { active: boolean; quantity: number }>;
}

function buildEmptyForm(categories: CategoryDTO[]): ProductFormState {
  const sizes: Record<string, { active: boolean; quantity: number }> = {};
  for (const s of DEFAULT_SIZES) {
    sizes[s] = { active: s !== 'XS' && s !== 'XXL', quantity: s === 'XS' || s === 'XXL' ? 0 : 10 };
  }
  const defaultPrimaryId = categories[0]?.id || '';
  return {
    name: '',
    sku: '',
    primaryCategoryId: defaultPrimaryId,
    categoryIds: defaultPrimaryId ? [defaultPrimaryId] : [],
    description: '',
    fabricDetails: '',
    priceTzs: '',
    priceUsd: '',
    isFeatured: false,
    isNewArrival: true,
    isBestSeller: false,
    isActive: true,
    isDemo: false,
    frontImage: '',
    backImage: '',
    sideImage: '',
    detailImage: '',
    detailViewType: 'detail',
    sizes,
  };
}

function productToForm(p: ProductDTO): ProductFormState {
  const sizes: Record<string, { active: boolean; quantity: number }> = {};
  for (const s of DEFAULT_SIZES) {
    const existing = p.variants.find((v) => v.size === s);
    sizes[s] = {
      active: existing ? existing.isActive : false,
      quantity: existing ? existing.quantity : 0,
    };
  }
  const front = p.images.find((i) => i.viewType === 'front')?.imageUrl || p.images[0]?.imageUrl || '';
  const back = p.images.find((i) => i.viewType === 'back')?.imageUrl || '';
  const side = p.images.find((i) => i.viewType === 'side')?.imageUrl || '';
  const detailImg = p.images.find((i) => i.viewType === 'detail' || i.viewType === 'closeup');

  const primaryId = p.primaryCategoryId || p.categoryId;
  const assignedIds = Array.from(
    new Set([primaryId, ...(Array.isArray(p.categoryIds) ? p.categoryIds : [])].filter(Boolean))
  );

  return {
    id: p.id,
    name: p.name,
    sku: p.sku,
    primaryCategoryId: primaryId,
    categoryIds: assignedIds,
    description: p.description,
    fabricDetails: p.fabricDetails,
    priceTzs: p.priceTzs > 0 ? String(p.priceTzs) : '',
    priceUsd: p.priceUsd > 0 ? Number(p.priceUsd).toFixed(2) : '',
    isFeatured: p.isFeatured,
    isNewArrival: p.isNewArrival,
    isBestSeller: p.isBestSeller,
    isActive: p.isActive,
    isDemo: p.isDemo,
    frontImage: front,
    backImage: back,
    sideImage: side,
    detailImage: detailImg?.imageUrl || '',
    detailViewType: detailImg?.viewType === 'closeup' ? 'closeup' : 'detail',
    sizes,
  };
}

export const AdminProductsPanel: React.FC<AdminProductsPanelProps> = ({
  products,
  categories,
  onRefresh,
  onProductRemoved,
  onProductUpdated,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(() => buildEmptyForm(categories));
  const [statusFilter, setStatusFilter] = useState<CatalogueStatusFilter>('active');
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<ProductDTO | null>(null);
  const [blockedOrderDelete, setBlockedOrderDelete] = useState<{
    product: ProductDTO;
    message: string;
  } | null>(null);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [nextSkuPreview, setNextSkuPreview] = useState<string>('');
  const [loadingSkuPreview, setLoadingSkuPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<ImageFormField | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Fetch authoritative next-SKU preview strictly from Primary Category when creating
  useEffect(() => {
    if (!formOpen || form.id || !form.primaryCategoryId) {
      return;
    }

    let cancelled = false;
    const selectedCategory = categories.find((c) => c.id === form.primaryCategoryId);
    const code = getCategorySkuCode(selectedCategory);
    const localMax = products.reduce((max, p) => {
      const m = p.sku.trim().match(new RegExp(`^VLT-${code}-(\\d+)$`, 'i'));
      if (!m) return max;
      const n = Number.parseInt(m[1], 10);
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);
    setNextSkuPreview(formatCategorySku(code, localMax + 1));
    setLoadingSkuPreview(true);

    authFetch(
      `/api/admin/products/next-sku?categoryId=${encodeURIComponent(form.primaryCategoryId)}`
    )
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { sku?: string };
        if (!cancelled && typeof data.sku === 'string' && data.sku.trim()) {
          setNextSkuPreview(data.sku.trim());
        }
      })
      .catch(() => {
        // Keep fallback local estimate if offline
      })
      .finally(() => {
        if (!cancelled) setLoadingSkuPreview(false);
      });

    return () => {
      cancelled = true;
    };
  }, [formOpen, form.id, form.primaryCategoryId, categories, products]);

  const openCreate = () => {
    setForm(buildEmptyForm(categories));
    setFormOpen(true);
    setFeedback(null);
  };

  const openEdit = (p: ProductDTO) => {
    setForm(productToForm(p));
    setFormOpen(true);
    setFeedback(null);
  };

  const toggleCategorySelection = (categoryId: string) => {
    setForm((prev) => {
      const isSelected = prev.categoryIds.includes(categoryId);
      if (isSelected) {
        const remaining = prev.categoryIds.filter((id) => id !== categoryId);
        if (remaining.length === 0) {
          return prev;
        }
        const nextPrimary =
          prev.primaryCategoryId === categoryId ? remaining[0] : prev.primaryCategoryId;
        return {
          ...prev,
          categoryIds: remaining,
          primaryCategoryId: nextPrimary,
        };
      }

      const nextSelected = [...prev.categoryIds, categoryId];
      return {
        ...prev,
        categoryIds: nextSelected,
        primaryCategoryId: prev.primaryCategoryId || categoryId,
      };
    });
  };

  const removeCategorySelection = (categoryId: string) => {
    setForm((prev) => {
      if (prev.categoryIds.length <= 1) return prev;
      const remaining = prev.categoryIds.filter((id) => id !== categoryId);
      const nextPrimary =
        prev.primaryCategoryId === categoryId ? remaining[0] : prev.primaryCategoryId;
      return {
        ...prev,
        categoryIds: remaining,
        primaryCategoryId: nextPrimary,
      };
    });
  };

  const setPrimaryCategory = (categoryId: string) => {
    setForm((prev) => {
      const nextIds = prev.categoryIds.includes(categoryId)
        ? prev.categoryIds
        : [categoryId, ...prev.categoryIds];
      return {
        ...prev,
        primaryCategoryId: categoryId,
        categoryIds: nextIds,
      };
    });
  };

  const selectAllCategories = () => {
    if (categories.length === 0) return;
    setForm((prev) => ({
      ...prev,
      primaryCategoryId: prev.primaryCategoryId || categories[0].id,
      categoryIds: categories.map((c) => c.id),
    }));
  };

  const clearAdditionalCategories = () => {
    setForm((prev) => {
      const keep = prev.primaryCategoryId || prev.categoryIds[0] || categories[0]?.id || '';
      return {
        ...prev,
        primaryCategoryId: keep,
        categoryIds: keep ? [keep] : [],
      };
    });
  };

  const handleImageUpload = async (field: ImageFormField, file: File | null) => {
    if (!file) return;
    setUploadingField(field);
    setFeedback(null);

    try {
      const imageUrl = await uploadAdminImage(file);
      setForm((prev) => ({ ...prev, [field]: imageUrl }));
      setFeedback({ type: 'success', text: 'Original product image uploaded.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to upload image.',
      });
    } finally {
      setUploadingField(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (form.categoryIds.length === 0 || !form.primaryCategoryId) {
      setFeedback({
        type: 'error',
        text: 'Please select at least one product category and designate a primary category.',
      });
      return;
    }

    const parsedTzs = form.priceTzs.trim() === '' ? 0 : Number(form.priceTzs);
    const parsedUsd = form.priceUsd.trim() === '' ? 0 : Number(form.priceUsd);

    if (
      !Number.isFinite(parsedTzs) ||
      !Number.isFinite(parsedUsd) ||
      parsedTzs < 0 ||
      parsedUsd < 0 ||
      (parsedTzs <= 0 && parsedUsd <= 0)
    ) {
      setFeedback({
        type: 'error',
        text: 'Please enter a positive TZS price (or USD price).',
      });
      return;
    }

    setSaving(true);

    const images = [
      form.frontImage.trim() && {
        imageUrl: form.frontImage.trim(),
        viewType: 'front',
        altText: `${form.name.trim() || 'VELTE'} — Front View`,
      },
      form.backImage.trim() && {
        imageUrl: form.backImage.trim(),
        viewType: 'back',
        altText: `${form.name.trim() || 'VELTE'} — Back View`,
      },
      form.sideImage.trim() && {
        imageUrl: form.sideImage.trim(),
        viewType: 'side',
        altText: `${form.name.trim() || 'VELTE'} — Side View`,
      },
      form.detailImage.trim() && {
        imageUrl: form.detailImage.trim(),
        viewType: form.detailViewType,
        altText: `${form.name.trim() || 'VELTE'} — ${
          form.detailViewType === 'closeup' ? 'Close-up' : 'Fabric Detail'
        }`,
      },
    ].filter(Boolean);

    const sizes = DEFAULT_SIZES.map((sz) => ({
      size: sz,
      isActive: form.sizes[sz]?.active ?? false,
      quantity: form.sizes[sz]?.quantity ?? 0,
    })).filter((s) => s.isActive || s.quantity > 0);

    const payload = {
      name: form.name.trim(),
      categoryId: form.primaryCategoryId,
      primaryCategoryId: form.primaryCategoryId,
      categoryIds: Array.from(new Set([form.primaryCategoryId, ...form.categoryIds])),
      description: form.description.trim(),
      fabricDetails: form.fabricDetails.trim(),
      priceTzs: Math.round(parsedTzs),
      priceUsd: Number(parsedUsd.toFixed(2)),
      isFeatured: form.isFeatured,
      isNewArrival: form.isNewArrival,
      isBestSeller: form.isBestSeller,
      isActive: form.isActive,
      isDemo: form.isDemo,
      images,
      sizes,
    };

    try {
      const endpoint = form.id ? `/api/admin/products/${form.id}` : '/api/admin/products';
      const method = form.id ? 'PATCH' : 'POST';
      const res = await authFetch(endpoint, {
        method,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Could not save product.' });
        return;
      }

      const assignedSku = data?.product?.sku ? ` (${data.product.sku})` : '';
      setFeedback({
        type: 'success',
        text: form.id ? `Product updated${assignedSku}.` : `Product created${assignedSku}.`,
      });
      setFormOpen(false);
      await onRefresh();
    } catch {
      setFeedback({ type: 'error', text: 'Failed to save product.' });
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveOrRestore = async (p: ProductDTO, nextActive: boolean) => {
    setBusyProductId(p.id);
    setFeedback(null);
    setBlockedOrderDelete(null);
    setConfirmDeleteProduct(null);
    try {
      const res = await authFetch(`/api/admin/products/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text:
            data.error ||
            `Could not ${nextActive ? 'restore' : 'archive'} ${p.name}. Please try again.`,
        });
        return;
      }

      if (data.product && onProductUpdated) {
        onProductUpdated(data.product as ProductDTO);
      }
      setFeedback({
        type: 'success',
        text: nextActive
          ? `${p.name} restored to active catalogue and storefront.`
          : `${p.name} archived and removed from the active catalogue and storefront.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : `Network error while trying to ${nextActive ? 'restore' : 'archive'} ${p.name}.`,
      });
    } finally {
      setBusyProductId(null);
    }
  };

  const handleRequestDelete = (p: ProductDTO) => {
    setFeedback(null);
    setBlockedOrderDelete(null);
    setConfirmDeleteProduct(p);
  };

  const handleConfirmDelete = async (p: ProductDTO) => {
    setBusyProductId(p.id);
    setFeedback(null);
    setBlockedOrderDelete(null);
    try {
      const res = await authFetch(`/api/admin/products/${p.id}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 409 && data.hasOrderHistory) {
        setConfirmDeleteProduct(null);
        setBlockedOrderDelete({
          product: p,
          message:
            data.error ||
            `${p.name} has historical order records and cannot be permanently deleted. Archive it instead.`,
        });
        return;
      }

      if (!res.ok || !data.deleted) {
        setConfirmDeleteProduct(null);
        setFeedback({
          type: 'error',
          text: data.error || `Failed to delete ${p.name}. Product was not removed.`,
        });
        return;
      }

      setConfirmDeleteProduct(null);
      if (form.id === p.id) {
        setFormOpen(false);
      }
      if (onProductRemoved) {
        onProductRemoved(p.id);
      }
      setFeedback({
        type: 'success',
        text: data.message || `${p.name} (${p.sku}) permanently deleted.`,
      });
      await onRefresh();
    } catch (err) {
      setConfirmDeleteProduct(null);
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : `Network error while deleting ${p.name}. Product remains in catalogue.`,
      });
    } finally {
      setBusyProductId(null);
    }
  };

  const activeProducts = useMemo(() => products.filter((p) => p.isActive), [products]);
  const archivedProducts = useMemo(() => products.filter((p) => !p.isActive), [products]);
  const visibleProducts = useMemo(() => {
    if (statusFilter === 'active') return activeProducts;
    if (statusFilter === 'archived') return archivedProducts;
    return products;
  }, [statusFilter, activeProducts, archivedProducts, products]);
  const totalVisibleStock = useMemo(
    () => visibleProducts.reduce((sum, p) => sum + p.totalStock, 0),
    [visibleProducts]
  );

  const selectedCategoriesList = categories.filter((c) => form.categoryIds.includes(c.id));
  const allCategoriesSelected =
    categories.length > 0 && form.categoryIds.length === categories.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
            Product &amp; Inventory Catalogue
          </h2>
          <p className="text-xs text-[#101010]/65">
            Multi-category collection assignment, primary category SKU generation, separate TZS/USD
            pricing, multi-view photos, and per-size stock.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (formOpen ? setFormOpen(false) : openCreate())}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] transition-colors rounded-md text-xs font-semibold uppercase tracking-wider cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{formOpen ? 'Close Form' : 'Add Product'}</span>
        </button>
      </div>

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

      {/* Inline Create / Edit Form */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#101010]/15 rounded-lg p-6 space-y-6"
        >
          <h3 className="font-display text-xl font-bold uppercase text-[#101010]">
            {form.id ? 'Edit Product' : 'Create New Product'}
          </h3>

          {/* Product Name & Automatic SKU */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Product Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Tanzania Matchday Home Jersey"
                className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {form.id ? 'Product SKU' : 'Generated SKU'}
              </label>
              <div
                aria-live="polite"
                className="w-full px-3 py-2 bg-[#F7F6F2]/75 border border-dashed border-[#101010]/20 rounded text-sm flex items-center justify-between gap-2"
              >
                <span className="font-mono font-semibold text-[#101010] tracking-wide">
                  {form.id
                    ? form.sku
                    : loadingSkuPreview && !nextSkuPreview
                      ? 'Generating...'
                      : nextSkuPreview || 'VLT-OT-001'}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-widest text-[#9A7B16]">
                  {form.id ? 'Locked' : 'Auto-generated'}
                </span>
              </div>
              <p className="text-[11px] text-[#101010]/55 mt-1">
                {form.id
                  ? 'Original SKU is permanently preserved even if categories change.'
                  : 'Derived from Primary Category only; additional categories do not alter SKU.'}
              </p>
            </div>
          </div>

          {/* Multi-Category Selection + Primary Category */}
          <div className="space-y-4 p-4 sm:p-5 bg-[#F7F6F2]/70 border border-[#101010]/12 rounded-lg">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#101010]">
                  PRODUCT CATEGORIES *
                </p>
                <p className="text-xs text-[#101010]/65 mt-0.5">
                  Select all categories that apply to this product. Assign one Primary Category for
                  main classification and SKU coding.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-mono font-semibold text-[#101010] bg-white px-2.5 py-1 rounded border border-[#101010]/12">
                  {form.categoryIds.length} of {categories.length} selected
                </span>
                {categories.length > 1 && (
                  <button
                    type="button"
                    onClick={
                      allCategoriesSelected ? clearAdditionalCategories : selectAllCategories
                    }
                    className="text-xs font-semibold text-[#101010] underline underline-offset-4 hover:text-[#9A7B16] cursor-pointer"
                  >
                    {allCategoriesSelected ? 'Keep Primary Only' : 'Select All'}
                  </button>
                )}
              </div>
            </div>

            {/* Selected Categories & Primary Category Control */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-8 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#101010]/60">
                  Assigned Categories
                </p>
                {selectedCategoriesList.length === 0 ? (
                  <p className="text-xs text-red-700">
                    Select at least one category below to assign this product.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {selectedCategoriesList.map((cat) => {
                      const isPrimary = form.primaryCategoryId === cat.id;
                      const canRemove = form.categoryIds.length > 1;
                      return (
                        <div
                          key={cat.id}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs border ${
                            isPrimary
                              ? 'bg-[#101010] text-white border-[#101010]'
                              : 'bg-white text-[#101010] border-[#101010]/20'
                          }`}
                        >
                          <span className="font-medium">{cat.name}</span>
                          {isPrimary ? (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                              Primary
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPrimaryCategory(cat.id)}
                              title={`Make ${cat.name} primary`}
                              className="text-[10px] font-semibold uppercase tracking-wider text-[#9A7B16] hover:underline cursor-pointer"
                            >
                              Make Primary
                            </button>
                          )}
                          {canRemove && (
                            <button
                              type="button"
                              onClick={() => removeCategorySelection(cat.id)}
                              aria-label={`Remove ${cat.name}`}
                              className={`p-0.5 rounded transition-colors cursor-pointer ${
                                isPrimary
                                  ? 'text-white/75 hover:text-white'
                                  : 'text-[#101010]/55 hover:text-red-700'
                              }`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="lg:col-span-4">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#101010]/60 mb-1.5">
                  Primary Category *
                </label>
                <select
                  aria-label="Primary Category"
                  value={form.primaryCategoryId}
                  onChange={(e) => setPrimaryCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#101010]/20 rounded text-xs font-semibold text-[#101010]"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({getCategorySkuCode(cat)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Checkbox Multi-Select List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
              {categories.map((cat) => {
                const isSelected = form.categoryIds.includes(cat.id);
                const isPrimary = form.primaryCategoryId === cat.id;
                const skuCode = getCategorySkuCode(cat);

                return (
                  <div
                    key={cat.id}
                    className={`rounded-md border p-3 transition-colors flex flex-col justify-between gap-2 ${
                      isSelected
                        ? isPrimary
                          ? 'bg-white border-[#101010] ring-1 ring-[#101010]'
                          : 'bg-white border-[#101010]/45'
                        : 'bg-white/60 border-[#101010]/12 hover:border-[#101010]/30'
                    }`}
                  >
                    <label className="flex items-start gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleCategorySelection(cat.id)}
                        className="mt-0.5 h-4 w-4 accent-[#101010] rounded cursor-pointer shrink-0"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold text-[#101010] leading-snug">
                          {cat.name}
                        </span>
                        <span className="block text-[11px] font-mono text-[#101010]/50">
                          /{cat.slug} · {skuCode}
                        </span>
                      </span>
                    </label>

                    <div className="flex items-center justify-between pl-6 pt-1 border-t border-[#101010]/8 text-[11px]">
                      {isPrimary ? (
                        <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#9A7B16]">
                          <Star className="w-3 h-3 fill-current" />
                          <span>Primary Category</span>
                        </span>
                      ) : isSelected ? (
                        <>
                          <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                            <Check className="w-3 h-3" />
                            <span>Included</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setPrimaryCategory(cat.id)}
                            className="font-semibold text-[#101010] hover:text-[#9A7B16] underline underline-offset-2 cursor-pointer"
                          >
                            Set Primary
                          </button>
                        </>
                      ) : (
                        <span className="text-[#101010]/45">Optional collection</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">TZS Price (Admin Defined) *</label>
              <input
                type="number"
                min="0"
                step="1"
                value={form.priceTzs}
                onChange={(e) => setForm({ ...form, priceTzs: e.target.value })}
                placeholder="e.g. 90000"
                className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">USD Price (Optional)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.priceUsd}
                onChange={(e) => setForm({ ...form, priceUsd: e.target.value })}
                placeholder="Optional — leave blank if TZS only"
                className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-sm font-mono"
              />
              <p className="text-[11px] text-[#101010]/55 mt-1">
                Storefront displays USD only when a positive USD price is entered.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Description (Optional)</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Optional product story, silhouette, and matchday details."
                className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Fabric &amp; Construction Details (Optional)
              </label>
              <textarea
                rows={3}
                value={form.fabricDetails}
                onChange={(e) => setForm({ ...form, fabricDetails: e.target.value })}
                placeholder="Optional fabric weight, breathable weave, collar, and stitching."
                className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-sm"
              />
            </div>
          </div>

          {/* Multi-View Image Inputs + Upload */}
          <div className="space-y-3 pt-2 border-t border-[#101010]/10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#101010]">
              Product Images (URL or Direct Upload)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(
                [
                  { key: 'frontImage', label: 'Front View' },
                  { key: 'backImage', label: 'Back View' },
                  { key: 'sideImage', label: 'Side View' },
                  { key: 'detailImage', label: 'Detail / Close-up' },
                ] as const
              ).map(({ key, label }) => (
                <div key={key} className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-medium">{label}</label>
                    {key === 'detailImage' && (
                      <select
                        aria-label="Detail view type"
                        value={form.detailViewType}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            detailViewType:
                              e.target.value === 'closeup' ? 'closeup' : 'detail',
                          })
                        }
                        className="px-2 py-0.5 bg-[#F7F6F2] border border-[#101010]/15 rounded text-[11px]"
                      >
                        <option value="detail">Fabric Detail</option>
                        <option value="closeup">Close-up</option>
                      </select>
                    )}
                  </div>
                  <div className="rounded border border-[#101010]/10 overflow-hidden">
                    <ProductImage
                      src={form[key]}
                      alt={`${form.name || 'Product'} ${label}`}
                      fallbackTitle={label}
                      aspectClassName="aspect-[4/5]"
                      sizes="240px"
                    />
                  </div>
                  <input
                    type="text"
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    placeholder="https://... or /uploads/..."
                    className="w-full px-3 py-2 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F7F6F2] border border-[#101010]/15 rounded text-xs font-medium cursor-pointer hover:bg-[#101010] hover:text-white transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingField === key ? 'Uploading...' : 'Upload File'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        void handleImageUpload(key, e.target.files?.[0] ?? null);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>
                </div>
              ))}
            </div>
          </div>

          {/* Per-Size Inventory */}
          <div className="space-y-2 pt-2 border-t border-[#101010]/10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#101010]">
              Sizes &amp; Stock Quantity
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              {DEFAULT_SIZES.map((sz) => {
                const entry = form.sizes[sz] ?? { active: false, quantity: 0 };
                return (
                  <div
                    key={sz}
                    className="p-2.5 bg-[#F7F6F2] rounded border border-[#101010]/10 space-y-1.5"
                  >
                    <label className="flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={entry.active}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            sizes: {
                              ...form.sizes,
                              [sz]: { ...entry, active: e.target.checked },
                            },
                          })
                        }
                      />
                      <span>{sz}</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={entry.quantity}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          sizes: {
                            ...form.sizes,
                            [sz]: {
                              ...entry,
                              active: Number(e.target.value) > 0 ? true : entry.active,
                              quantity: Math.max(0, Number(e.target.value)),
                            },
                          },
                        })
                      }
                      aria-label={`${sz} quantity`}
                      className="w-full px-2 py-1 bg-white border border-[#101010]/15 rounded text-xs font-mono"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Flags */}
          <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-[#101010]/10 text-xs">
            {[
              { key: 'isActive', label: 'Active (Visible)' },
              { key: 'isFeatured', label: 'Featured' },
              { key: 'isNewArrival', label: 'New Arrival' },
              { key: 'isBestSeller', label: 'Best Seller' },
              { key: 'isDemo', label: 'Label as Demo Item' },
            ].map((flag) => (
              <label key={flag.key} className="inline-flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form[flag.key as keyof ProductFormState])}
                  onChange={(e) => setForm({ ...form, [flag.key]: e.target.checked })}
                />
                <span>{flag.label}</span>
              </label>
            ))}
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : form.id ? 'Update Product' : 'Create Product'}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2.5 border border-[#101010]/20 rounded-md text-xs font-semibold text-[#101010] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Inline Permanent Delete Confirmation */}
      {confirmDeleteProduct && (
        <div
          role="alertdialog"
          aria-labelledby="confirm-delete-title"
          className="bg-red-50 border border-red-300 rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <p id="confirm-delete-title" className="font-bold uppercase tracking-wider text-red-900">
                Confirm Permanent Deletion
              </p>
              <p className="text-red-800 leading-relaxed">
                Are you sure you want to permanently delete{' '}
                <strong>{confirmDeleteProduct.name}</strong> (
                <span className="font-mono">{confirmDeleteProduct.sku}</span>)? This removes the
                product, images, category assignments, variants, and inventory from the database.
                This cannot be undone.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busyProductId === confirmDeleteProduct.id}
              onClick={() => void handleConfirmDelete(confirmDeleteProduct)}
              className="px-4 py-2 bg-red-700 text-white hover:bg-red-800 rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              {busyProductId === confirmDeleteProduct.id
                ? 'Deleting...'
                : 'Confirm Permanent Delete'}
            </button>
            <button
              type="button"
              disabled={busyProductId === confirmDeleteProduct.id}
              onClick={() => setConfirmDeleteProduct(null)}
              className="px-3 py-2 bg-white border border-red-300 text-red-900 rounded-md text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Historical Order Retention Warning + Archive Option */}
      {blockedOrderDelete && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-300 rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <p className="font-bold uppercase tracking-wider text-amber-950">
                Permanent Deletion Restricted — Order History Preserved
              </p>
              <p className="text-amber-900 leading-relaxed">{blockedOrderDelete.message}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {blockedOrderDelete.product.isActive && (
              <button
                type="button"
                disabled={busyProductId === blockedOrderDelete.product.id}
                onClick={() => void handleArchiveOrRestore(blockedOrderDelete.product, false)}
                className="px-4 py-2 bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                Archive Product Instead
              </button>
            )}
            <button
              type="button"
              onClick={() => setBlockedOrderDelete(null)}
              className="px-3 py-2 bg-white border border-amber-300 text-amber-950 rounded-md text-xs font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Catalogue Status Filters & Live Stock Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-[#101010]/10 rounded-lg px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'active', label: `Active Products (${activeProducts.length})` },
              { id: 'archived', label: `Archived Products (${archivedProducts.length})` },
              { id: 'all', label: `All Products (${products.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === item.id
                  ? 'bg-[#101010] text-white'
                  : 'bg-[#F7F6F2] text-[#101010]/75 hover:text-[#101010]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#101010]/70 font-mono tabular-nums">
          <span>Showing: {visibleProducts.length}</span>
          <span>Stock Units: {totalVisibleStock}</span>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white border border-[#101010]/10 rounded-lg overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#101010]/10 bg-[#F7F6F2] text-[#101010]/65 uppercase">
              <th className="py-3 px-4 font-semibold">Product</th>
              <th className="py-3 px-4 font-semibold">SKU</th>
              <th className="py-3 px-4 font-semibold">TZS</th>
              <th className="py-3 px-4 font-semibold">USD</th>
              <th className="py-3 px-4 font-semibold">Stock</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#101010]/8">
            {visibleProducts.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#101010]/60">
                  {statusFilter === 'archived'
                    ? 'No archived products.'
                    : statusFilter === 'active' && archivedProducts.length > 0
                      ? 'No active products. Switch to Archived Products to restore an item, or click Add Product to create a new one.'
                      : (
                          <>
                            No products in inventory yet. Click <strong>Add Product</strong> above to
                            create your first VELTE item.
                          </>
                        )}
                </td>
              </tr>
            ) : (
              visibleProducts.map((p) => {
                const extraCats = (p.categories ?? []).filter((c) => !c.isPrimary);
                const isBusy = busyProductId === p.id;
                return (
                  <tr key={p.id} className="hover:bg-[#F7F6F2]/50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 shrink-0 rounded overflow-hidden border border-[#101010]/10">
                          <ProductImage
                            src={
                              p.images.find((i) => i.viewType === 'front')?.imageUrl ||
                              p.images[0]?.imageUrl
                            }
                            alt={p.name}
                            fallbackTitle={p.name}
                            aspectClassName="aspect-square"
                            sizes="48px"
                          />
                        </div>
                        <div>
                          <div className="font-semibold text-[#101010]">{p.name}</div>
                          <div className="text-[#101010]/60">
                            <span>{p.categoryName}</span>
                            {extraCats.length > 0 && (
                              <span className="text-[#101010]/45">
                                {' '}
                                · +{extraCats.map((c) => c.name).join(', ')}
                              </span>
                            )}
                            {p.isDemo ? ' · Demo' : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono">{p.sku}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      {p.priceTzs > 0 ? p.priceTzs.toLocaleString('en-US') : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      {p.priceUsd > 0 ? `$${p.priceUsd.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">{p.totalStock}</td>
                    <td className="py-3 px-4">
                      <span
                        className={p.isActive ? 'text-emerald-800 font-medium' : 'text-[#101010]/55 font-medium'}
                      >
                        {p.isActive ? 'Active' : 'Archived'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openEdit(p)}
                          title="Edit product"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-[#101010]/80 hover:bg-[#F7F6F2] hover:text-[#101010] cursor-pointer disabled:opacity-40"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        {p.isActive ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleArchiveOrRestore(p, false)}
                            title="Archive product"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[#9A7B16] hover:bg-amber-50 cursor-pointer disabled:opacity-40"
                          >
                            <Archive className="w-3.5 h-3.5" />
                            <span>Archive</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleArchiveOrRestore(p, true)}
                            title="Restore product"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-emerald-800 hover:bg-emerald-50 cursor-pointer disabled:opacity-40"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRequestDelete(p)}
                          title="Delete product permanently"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-red-700 hover:bg-red-50 cursor-pointer disabled:opacity-40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
