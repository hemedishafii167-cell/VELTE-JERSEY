export type CurrencyCode = 'TZS' | 'USD';

export type ProductViewType = 'front' | 'back' | 'side' | 'detail';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'completed'
  | 'cancelled';

export interface CategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  imagePosition?: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ProductImageDTO {
  id: string;
  productId: string;
  imageUrl: string;
  viewType: ProductViewType | string;
  altText: string;
  displayOrder: number;
}

export interface ProductVariantDTO {
  id: string;
  productId: string;
  size: string;
  variantSku: string;
  isActive: boolean;
  quantity: number;
  lowStockThreshold: number;
}

export interface ProductCategoryAssignmentDTO {
  id: string;
  name: string;
  slug: string;
  isPrimary: boolean;
}

export interface ProductDTO {
  id: string;
  categoryId: string;
  primaryCategoryId?: string;
  categoryName?: string;
  categorySlug?: string;
  categoryIds: string[];
  categories: ProductCategoryAssignmentDTO[];
  name: string;
  slug: string;
  sku: string;
  description: string;
  fabricDetails: string;
  priceTzs: number;
  priceUsd: number;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isActive: boolean;
  isDemo: boolean;
  totalStock: number;
  images: ProductImageDTO[];
  variants: ProductVariantDTO[];
  createdAt?: string;
}

export interface StoreSettingsDTO {
  id?: string;
  brandName: string;
  tagline: string;
  whatsappNumber: string;
  supportEmail: string;
  supportLocation: string;
  tzsEnabled: boolean;
  usdEnabled: boolean;
  deliveryInfo: string;
  instagramUrl: string;
  tiktokUrl: string;
  xUrl: string;
}

export interface CartItem {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  categoryName?: string;
  sku: string;
  variantSku: string;
  size: string;
  quantity: number;
  priceTzs: number;
  priceUsd: number;
  imageUrl: string;
  maxStock: number;
  isDemo: boolean;
}

export interface OrderItemDTO {
  id: string;
  orderId: string;
  productId: string;
  variantId: string;
  productName: string;
  sku: string;
  size: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  deliveryLocation: string;
  currency: CurrencyCode;
  totalAmount: number;
  status: OrderStatus;
  whatsappReference: string;
  whatsappMessage: string;
  notes: string;
  createdAt: string;
  items: OrderItemDTO[];
}

export interface CustomerSummaryDTO {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  defaultLocation: string;
  orderCount: number;
  lastOrderAt: string | null;
  createdAt: string;
}

export interface ProfileDTO {
  id: string;
  uid: string;
  email: string;
  fullName: string;
  role: 'admin' | 'customer' | string;
}

export interface AdminOverviewDTO {
  totalProducts: number;
  activeProducts: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  totalRevenueTzs: number;
  totalRevenueUsd: number;
  lowStockCount: number;
  recentOrders: OrderDTO[];
  inquiriesCount: number;
  subscribersCount: number;
}
