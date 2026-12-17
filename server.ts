import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import * as dotenv from 'dotenv';
import sharp from 'sharp';
import { createServer as createViteServer } from 'vite';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { ensureInitialData } from './src/db/seed.ts';
import {
  categories,
  contactInquiries,
  customers,
  inventory,
  newsletterSubscribers,
  orderItems,
  orders,
  productCategoryAssignments,
  productImages,
  products,
  productVariants,
  profiles,
  skuSequences,
  storeSettings,
} from './src/db/schema.ts';
import {
  requireAdmin,
  requireAuth,
  syncUserProfile,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { formatCategorySku, getCategorySkuCode } from './src/lib/sku.ts';
import { cleanOptionalText } from './src/lib/format.ts';
import type {
  CurrencyCode,
  OrderDTO,
  ProductDTO,
  StoreSettingsDTO,
} from './src/types/velte.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env['PORT']) || 3000;
const UPLOADS_DIR = path.resolve(
  process.env['UPLOADS_DIR'] || path.join(process.cwd(), 'uploads')
);
const UPLOAD_VARIANTS_DIR = path.resolve(UPLOADS_DIR, 'variants');
const RESPONSIVE_WIDTHS = [480, 960] as const;

async function ensureResponsiveVariant(
  originalPath: string,
  filename: string,
  width: number
): Promise<string | null> {
  const baseName = path.parse(filename).name;
  const variantFilename = `${baseName}-${width}w.webp`;
  const variantPath = path.resolve(UPLOAD_VARIANTS_DIR, variantFilename);
  if (!variantPath.startsWith(UPLOAD_VARIANTS_DIR + path.sep)) {
    return null;
  }

  if (fs.existsSync(variantPath)) {
    return variantPath;
  }

  await fs.promises.mkdir(UPLOAD_VARIANTS_DIR, { recursive: true });
  await sharp(originalPath)
    .rotate()
    .resize({
      width,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: 86 })
    .toFile(variantPath);

  return variantPath;
}

app.use(express.json({ limit: '10mb' }));
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  next();
});
app.get('/uploads/:filename', async (req, res, next) => {
  const widthParam = Number(req.query['w']);
  if (!RESPONSIVE_WIDTHS.includes(widthParam as (typeof RESPONSIVE_WIDTHS)[number])) {
    next();
    return;
  }

  const filename = path.basename(req.params.filename || '');
  if (!filename || filename !== req.params.filename) {
    res.status(400).end();
    return;
  }

  const originalPath = path.resolve(UPLOADS_DIR, filename);
  if (!originalPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(originalPath)) {
    next();
    return;
  }

  try {
    const variantPath = await ensureResponsiveVariant(originalPath, filename, widthParam);
    if (variantPath) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.sendFile(variantPath);
      return;
    }
  } catch {
    // Fall back to serving the preserved original file untouched
  }
  next();
});
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '30d' }));

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function sanitizeWhatsappDigits(raw: string): string {
  return raw.replace(/[^\d]/g, '');
}

function formatPriceServer(amount: number, currency: CurrencyCode): string {
  if (currency === 'TZS') {
    return `TZS ${Math.round(amount).toLocaleString('en-US')}`;
  }
  return `USD $${Number(amount).toFixed(2)}`;
}

async function fetchProductsWithDetails(options: { includeInactive?: boolean } = {}): Promise<ProductDTO[]> {
  const categoryList = await db.select().from(categories).orderBy(categories.displayOrder);
  const categoryMap = new Map(categoryList.map((c) => [c.id, c]));

  const productRows = options.includeInactive
    ? await db.select().from(products).orderBy(desc(products.createdAt))
    : await db
        .select()
        .from(products)
        .where(eq(products.isActive, true))
        .orderBy(desc(products.createdAt));

  if (productRows.length === 0) {
    return [];
  }

  const productIds = productRows.map((p) => p.id);

  const imageRows = await db
    .select()
    .from(productImages)
    .where(inArray(productImages.productId, productIds))
    .orderBy(productImages.displayOrder);

  let assignmentRows: { productId: string; categoryId: string }[] = [];
  try {
    assignmentRows = await db
      .select({
        productId: productCategoryAssignments.productId,
        categoryId: productCategoryAssignments.categoryId,
      })
      .from(productCategoryAssignments)
      .where(inArray(productCategoryAssignments.productId, productIds));
  } catch {
    assignmentRows = [];
  }

  const assignedCatIdsByProduct = new Map<string, Set<string>>();
  for (const row of assignmentRows) {
    const set = assignedCatIdsByProduct.get(row.productId) ?? new Set<string>();
    set.add(row.categoryId);
    assignedCatIdsByProduct.set(row.productId, set);
  }

  const variantRows = await db
    .select({
      id: productVariants.id,
      productId: productVariants.productId,
      size: productVariants.size,
      variantSku: productVariants.variantSku,
      isActive: productVariants.isActive,
      quantity: inventory.quantity,
      lowStockThreshold: inventory.lowStockThreshold,
    })
    .from(productVariants)
    .leftJoin(inventory, eq(inventory.variantId, productVariants.id))
    .where(inArray(productVariants.productId, productIds));

  const imagesByProduct = new Map<string, ProductDTO['images']>();
  for (const img of imageRows) {
    const arr = imagesByProduct.get(img.productId) ?? [];
    arr.push({
      id: img.id,
      productId: img.productId,
      imageUrl: img.imageUrl,
      viewType: img.viewType,
      altText: img.altText,
      displayOrder: img.displayOrder,
    });
    imagesByProduct.set(img.productId, arr);
  }

  const sizeOrder = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  const variantsByProduct = new Map<string, ProductDTO['variants']>();
  for (const v of variantRows) {
    const arr = variantsByProduct.get(v.productId) ?? [];
    arr.push({
      id: v.id,
      productId: v.productId,
      size: v.size,
      variantSku: v.variantSku,
      isActive: v.isActive,
      quantity: v.quantity ?? 0,
      lowStockThreshold: v.lowStockThreshold ?? 5,
    });
    variantsByProduct.set(v.productId, arr);
  }

  return productRows.map((p) => {
    const primaryCat = categoryMap.get(p.categoryId);
    const assignedSet = new Set<string>(assignedCatIdsByProduct.get(p.id) ?? []);
    assignedSet.add(p.categoryId);

    const assignedCategories: ProductDTO['categories'] = [];
    if (primaryCat) {
      assignedCategories.push({
        id: primaryCat.id,
        name: primaryCat.name,
        slug: primaryCat.slug,
        isPrimary: true,
      });
    }
    for (const c of categoryList) {
      if (c.id !== p.categoryId && assignedSet.has(c.id)) {
        assignedCategories.push({
          id: c.id,
          name: c.name,
          slug: c.slug,
          isPrimary: false,
        });
      }
    }

    const categoryIds = assignedCategories.map((c) => c.id);
    if (!categoryIds.includes(p.categoryId)) {
      categoryIds.unshift(p.categoryId);
    }

    const pVariants = (variantsByProduct.get(p.id) ?? []).sort(
      (a, b) => sizeOrder.indexOf(a.size) - sizeOrder.indexOf(b.size)
    );
    const totalStock = pVariants.reduce((sum, v) => sum + (v.isActive ? v.quantity : 0), 0);

    return {
      id: p.id,
      categoryId: p.categoryId,
      primaryCategoryId: p.categoryId,
      categoryName: primaryCat?.name ?? 'Collection',
      categorySlug: primaryCat?.slug ?? '',
      categoryIds,
      categories: assignedCategories,
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      description: p.description,
      fabricDetails: p.fabricDetails,
      priceTzs: p.priceTzs,
      priceUsd: Number(p.priceUsd),
      isFeatured: p.isFeatured,
      isNewArrival: p.isNewArrival,
      isBestSeller: p.isBestSeller,
      isActive: p.isActive,
      isDemo: p.isDemo,
      totalStock,
      images: imagesByProduct.get(p.id) ?? [],
      variants: pVariants,
      createdAt: p.createdAt.toISOString(),
    };
  });
}

async function getStoreSettings(): Promise<StoreSettingsDTO> {
  const rows = await db
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.key, 'default'))
    .limit(1);

  if (rows.length === 0) {
    return {
      brandName: 'VELTE',
      tagline: 'WEAR YOUR IDENTITY.',
      whatsappNumber: '',
      supportEmail: 'concierge@velte.co.tz',
      supportLocation: 'Dar es Salaam, Tanzania',
      tzsEnabled: true,
      usdEnabled: true,
      deliveryInfo:
        'Dar es Salaam express dispatch within 24 hours. Upcountry Tanzania courier 2–4 business days. East Africa & international delivery 4–7 business days.',
      instagramUrl: '',
      tiktokUrl: '',
      xUrl: '',
    };
  }

  const s = rows[0];
  return {
    id: s.id,
    brandName: s.brandName,
    tagline: s.tagline,
    whatsappNumber: s.whatsappNumber,
    supportEmail: s.supportEmail,
    supportLocation: s.supportLocation,
    tzsEnabled: s.tzsEnabled,
    usdEnabled: s.usdEnabled,
    deliveryInfo: s.deliveryInfo,
    instagramUrl: s.instagramUrl,
    tiktokUrl: s.tiktokUrl,
    xUrl: s.xUrl,
  };
}

// ==========================================
// PUBLIC STOREFRONT ROUTES
// ==========================================

app.get('/api/storefront/bootstrap', async (_req, res) => {
  try {
    await ensureInitialData();
    const [settings, categoryRows, productList] = await Promise.all([
      getStoreSettings(),
      db
        .select()
        .from(categories)
        .where(eq(categories.isActive, true))
        .orderBy(categories.displayOrder),
      fetchProductsWithDetails({ includeInactive: false }),
    ]);

    res.json({
      settings,
      categories: categoryRows,
      products: productList,
    });
  } catch (error) {
    console.error('Storefront bootstrap failed:', error);
    res.status(500).json({ error: 'Unable to load storefront data.' });
  }
});

app.get('/api/products/:slug', async (req, res) => {
  try {
    await ensureInitialData();
    const allProducts = await fetchProductsWithDetails({ includeInactive: false });
    const product = allProducts.find((p) => p.slug === req.params.slug);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const related = allProducts
      .filter(
        (p) =>
          p.id !== product.id &&
          p.categoryIds.some((cid) => product.categoryIds.includes(cid))
      )
      .slice(0, 3);

    res.json({ product, related });
  } catch (error) {
    console.error('Product detail failed:', error);
    res.status(500).json({ error: 'Unable to load product.' });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    await ensureInitialData();
    const {
      customerName,
      customerPhone,
      deliveryLocation,
      currency,
      items,
      notes,
    } = req.body ?? {};

    const cleanName = typeof customerName === 'string' ? customerName.trim() : '';
    const cleanPhone = typeof customerPhone === 'string' ? customerPhone.trim() : '';
    const cleanLocation = typeof deliveryLocation === 'string' ? deliveryLocation.trim() : '';
    const selectedCurrency: CurrencyCode = currency === 'USD' ? 'USD' : 'TZS';
    const cleanNotes = typeof notes === 'string' ? notes.trim() : '';

    const phoneDigits = cleanPhone.replace(/\D/g, '');
    const phoneAllowedChars = /^[+\d\s()-]+$/.test(cleanPhone);

    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!phoneAllowedChars || phoneDigits.length < 9 || phoneDigits.length > 15) {
      res.status(400).json({ error: 'Please enter a valid Tanzanian or international WhatsApp number.' });
      return;
    }
    if (cleanLocation.length < 2) {
      res.status(400).json({ error: 'Please enter your delivery location (city or area).' });
      return;
    }
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
    }

    const settings = await getStoreSettings();

    const createdOrder = await db.transaction(async (tx) => {
      // Upsert customer by normalized phone
      const normalizedPhone = cleanPhone.replace(/\s+/g, ' ');
      const [customer] = await tx
        .insert(customers)
        .values({
          fullName: cleanName,
          phone: normalizedPhone,
          defaultLocation: cleanLocation,
        })
        .onConflictDoUpdate({
          target: customers.phone,
          set: {
            fullName: cleanName,
            defaultLocation: cleanLocation,
            updatedAt: new Date(),
          },
        })
        .returning();

      let orderTotal = 0;
      const resolvedItems: Array<{
        productId: string;
        variantId: string;
        productName: string;
        sku: string;
        size: string;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
      }> = [];

      for (const reqItem of items) {
        const variantId = typeof reqItem?.variantId === 'string' ? reqItem.variantId : '';
        const qty = Number(reqItem?.quantity ?? 0);
        if (!variantId || !Number.isInteger(qty) || qty < 1 || qty > 50) {
          throw new Error('INVALID_CART_ITEM');
        }

        const variantRows = await tx
          .select({
            variantId: productVariants.id,
            productId: productVariants.productId,
            size: productVariants.size,
            variantSku: productVariants.variantSku,
            variantActive: productVariants.isActive,
            productName: products.name,
            productSku: products.sku,
            productActive: products.isActive,
            priceTzs: products.priceTzs,
            priceUsd: products.priceUsd,
            stockQty: inventory.quantity,
          })
          .from(productVariants)
          .innerJoin(products, eq(products.id, productVariants.productId))
          .leftJoin(inventory, eq(inventory.variantId, productVariants.id))
          .where(eq(productVariants.id, variantId))
          .limit(1);

        if (variantRows.length === 0) {
          throw new Error('PRODUCT_NOT_FOUND');
        }

        const row = variantRows[0];
        if (!row.productActive || !row.variantActive) {
          throw new Error(`UNAVAILABLE:${row.productName}`);
        }

        const available = row.stockQty ?? 0;
        if (available < qty) {
          throw new Error(`OUT_OF_STOCK:${row.productName} (${row.size})`);
        }

        if (selectedCurrency === 'USD' && Number(row.priceUsd) <= 0) {
          throw new Error(`USD_UNAVAILABLE:${row.productName}`);
        }

        const unitPrice =
          selectedCurrency === 'TZS' ? row.priceTzs : Number(row.priceUsd);
        const lineTotal =
          selectedCurrency === 'TZS'
            ? unitPrice * qty
            : Number((unitPrice * qty).toFixed(2));

        orderTotal =
          selectedCurrency === 'TZS'
            ? orderTotal + lineTotal
            : Number((orderTotal + lineTotal).toFixed(2));

        resolvedItems.push({
          productId: row.productId,
          variantId: row.variantId,
          productName: row.productName,
          sku: row.variantSku || row.productSku,
          size: row.size,
          quantity: qty,
          unitPrice,
          lineTotal,
        });

        const decremented = await tx
          .update(inventory)
          .set({
            quantity: sql`${inventory.quantity} - ${qty}`,
            updatedAt: new Date(),
          })
          .where(and(eq(inventory.variantId, row.variantId), sql`${inventory.quantity} >= ${qty}`))
          .returning();

        if (decremented.length === 0) {
          throw new Error(`OUT_OF_STOCK:${row.productName} (${row.size})`);
        }
      }

      const now = new Date();
      const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
      const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
      const orderNumber = `VLT-${datePart}-${randPart}`;

      const itemLines = resolvedItems.map(
        (item, idx) =>
          `${idx + 1}. Product: ${item.productName}\n   SKU: ${item.sku} | Size: ${item.size} | Quantity: ${item.quantity}\n   Unit Price: ${formatPriceServer(item.unitPrice, selectedCurrency)}\n   Subtotal: ${formatPriceServer(item.lineTotal, selectedCurrency)}`
      );

      const formattedOrderTotal = formatPriceServer(orderTotal, selectedCurrency);

      const whatsappMessage = [
        `VELTE — NEW ORDER`,
        ``,
        `Order Reference: ${orderNumber}`,
        ``,
        `CUSTOMER DETAILS`,
        `Name: ${cleanName}`,
        `WhatsApp: ${normalizedPhone}`,
        `Delivery Location: ${cleanLocation}`,
        ``,
        `ORDER ITEMS`,
        ``,
        ...itemLines,
        ``,
        `ORDER SUMMARY`,
        ``,
        `Subtotal: ${formattedOrderTotal}`,
        `Delivery: To be confirmed`,
        `Total: ${formattedOrderTotal} + delivery`,
        ``,
        `Currency: ${selectedCurrency}`,
        cleanNotes ? `Notes: ${cleanNotes}` : '',
        ``,
        `Please confirm this order and provide delivery arrangements.`,
        ``,
        `Thank you for choosing VELTE.`,
      ]
        .filter((line, idx, arr) => {
          if (line !== '') return true;
          return arr[idx - 1] !== '';
        })
        .join('\n');

      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber,
          customerId: customer.id,
          customerName: cleanName,
          customerPhone: normalizedPhone,
          deliveryLocation: cleanLocation,
          currency: selectedCurrency,
          totalAmount: orderTotal.toFixed(2),
          status: 'pending',
          whatsappReference: '',
          whatsappMessage,
          notes: cleanNotes,
        })
        .returning();

      const insertedItems = await tx
        .insert(orderItems)
        .values(
          resolvedItems.map((item) => ({
            orderId: order.id,
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            sku: item.sku,
            size: item.size,
            quantity: item.quantity,
            unitPrice: item.unitPrice.toFixed(2),
            lineTotal: item.lineTotal.toFixed(2),
          }))
        )
        .returning();

      return {
        id: order.id,
        orderNumber: order.orderNumber,
        customerId: order.customerId,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        deliveryLocation: order.deliveryLocation,
        currency: order.currency as CurrencyCode,
        totalAmount: Number(order.totalAmount),
        status: order.status as OrderDTO['status'],
        whatsappReference: order.whatsappReference,
        whatsappMessage: order.whatsappMessage,
        notes: order.notes,
        createdAt: order.createdAt.toISOString(),
        items: insertedItems.map((it) => ({
          id: it.id,
          orderId: it.orderId,
          productId: it.productId,
          variantId: it.variantId,
          productName: it.productName,
          sku: it.sku,
          size: it.size,
          quantity: it.quantity,
          unitPrice: Number(it.unitPrice),
          lineTotal: Number(it.lineTotal),
        })),
      };
    });

    const waDigits = sanitizeWhatsappDigits(settings.whatsappNumber);
    const whatsappConfigured = waDigits.length >= 8;
    const whatsappUrl = whatsappConfigured
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(createdOrder.whatsappMessage)}`
      : null;

    res.status(201).json({
      order: createdOrder,
      whatsappConfigured,
      whatsappUrl,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : '';
    if (msg === 'INVALID_CART_ITEM') {
      res.status(400).json({ error: 'Invalid item or quantity in shopping bag.' });
      return;
    }
    if (msg === 'PRODUCT_NOT_FOUND') {
      res.status(404).json({ error: 'One or more products in your bag could not be found.' });
      return;
    }
    if (msg.startsWith('UNAVAILABLE:')) {
      res.status(400).json({ error: `${msg.replace('UNAVAILABLE:', '')} is currently unavailable.` });
      return;
    }
    if (msg.startsWith('OUT_OF_STOCK:')) {
      res.status(400).json({ error: `Insufficient stock for ${msg.replace('OUT_OF_STOCK:', '')}.` });
      return;
    }
    if (msg.startsWith('USD_UNAVAILABLE:')) {
      res.status(400).json({
        error: `${msg.replace('USD_UNAVAILABLE:', '')} is priced in TZS only. Switch currency to TZS to order.`,
      });
      return;
    }
    console.error('Order creation failed:', error);
    res.status(500).json({ error: 'Unable to record order. Please try again.' });
  }
});

app.post('/api/orders/lookup', async (req, res) => {
  try {
    const orderNumber = typeof req.body?.orderNumber === 'string' ? req.body.orderNumber.trim().toUpperCase() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.replace(/[^\d]/g, '') : '';

    if (!orderNumber || phone.length < 6) {
      res.status(400).json({ error: 'Provide both your order number and phone number.' });
      return;
    }

    const found = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);

    if (found.length === 0) {
      res.status(404).json({ error: 'No matching order was found.' });
      return;
    }

    const order = found[0];
    const storedDigits = order.customerPhone.replace(/[^\d]/g, '');
    if (!storedDigits.endsWith(phone.slice(-6)) && !phone.endsWith(storedDigits.slice(-6))) {
      res.status(404).json({ error: 'No matching order was found for those details.' });
      return;
    }

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));

    res.json({
      order: {
        orderNumber: order.orderNumber,
        status: order.status,
        currency: order.currency,
        totalAmount: Number(order.totalAmount),
        deliveryLocation: order.deliveryLocation,
        whatsappReference: order.whatsappReference,
        createdAt: order.createdAt.toISOString(),
        items: items.map((it) => ({
          productName: it.productName,
          sku: it.sku,
          size: it.size,
          quantity: it.quantity,
          unitPrice: Number(it.unitPrice),
          lineTotal: Number(it.lineTotal),
        })),
      },
    });
  } catch (error) {
    console.error('Order lookup failed:', error);
    res.status(500).json({ error: 'Unable to check order status.' });
  }
});

app.post('/api/newsletter', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    await db
      .insert(newsletterSubscribers)
      .values({ email })
      .onConflictDoNothing();

    res.status(201).json({ message: 'Subscribed to VELTE releases.' });
  } catch (error) {
    console.error('Newsletter subscription failed:', error);
    res.status(500).json({ error: 'Unable to subscribe right now.' });
  }
});

app.post('/api/contact', async (req, res) => {
  try {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 5) {
      res.status(400).json({ error: 'Please complete your name, email, and message.' });
      return;
    }

    await db.insert(contactInquiries).values({
      fullName,
      email,
      phone,
      subject: subject || 'General Enquiry',
      message,
    });

    res.status(201).json({ message: 'Your message has been received by the VELTE team.' });
  } catch (error) {
    console.error('Contact enquiry failed:', error);
    res.status(500).json({ error: 'Unable to send message right now.' });
  }
});

// ==========================================
// AUTHENTICATION & ADMIN BOOTSTRAP
// ==========================================

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const fullName = typeof req.user!.name === 'string' ? req.user!.name : '';
    const profile = await syncUserProfile(uid, email, fullName);

    const adminCountRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(profiles)
      .where(eq(profiles.role, 'admin'));

    res.json({
      profile,
      hasAdmin: (adminCountRows[0]?.count ?? 0) > 0,
    });
  } catch (error) {
    console.error('Auth profile check failed:', error);
    res.status(500).json({ error: 'Failed to load account profile.' });
  }
});

app.post('/api/admin/bootstrap', requireAuth, async (req: AuthRequest, res) => {
  try {
    const adminCountRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(profiles)
      .where(eq(profiles.role, 'admin'));

    if ((adminCountRows[0]?.count ?? 0) > 0) {
      res.status(403).json({ error: 'An administrator account already exists.' });
      return;
    }

    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const fullName = typeof req.user!.name === 'string' ? req.user!.name : '';
    await syncUserProfile(uid, email, fullName);

    const [promoted] = await db
      .update(profiles)
      .set({ role: 'admin', updatedAt: new Date() })
      .where(eq(profiles.uid, uid))
      .returning();

    res.json({ profile: promoted });
  } catch (error) {
    console.error('Admin bootstrap failed:', error);
    res.status(500).json({ error: 'Failed to claim administrator access.' });
  }
});

// ==========================================
// PROTECTED ADMIN ROUTES
// ==========================================

app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req, res) => {
  try {
    await ensureInitialData();
    const [allProducts, allOrders, allItems, inquiryRows, subscriberRows, lowStockRows] =
      await Promise.all([
        db.select().from(products),
        db.select().from(orders).orderBy(desc(orders.createdAt)),
        db.select().from(orderItems),
        db.select({ count: sql<number>`count(*)::int` }).from(contactInquiries),
        db.select({ count: sql<number>`count(*)::int` }).from(newsletterSubscribers),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(inventory)
          .where(sql`${inventory.quantity} <= ${inventory.lowStockThreshold}`),
      ]);

    const itemsByOrder = new Map<string, OrderDTO['items']>();
    for (const it of allItems) {
      const list = itemsByOrder.get(it.orderId) ?? [];
      list.push({
        id: it.id,
        orderId: it.orderId,
        productId: it.productId,
        variantId: it.variantId,
        productName: it.productName,
        sku: it.sku,
        size: it.size,
        quantity: it.quantity,
        unitPrice: Number(it.unitPrice),
        lineTotal: Number(it.lineTotal),
      });
      itemsByOrder.set(it.orderId, list);
    }

    const totalRevenueTzs = allOrders
      .filter((o) => o.currency === 'TZS' && o.status !== 'cancelled')
      .reduce((sum, o) => sum + Number(o.totalAmount), 0);
    const totalRevenueUsd = allOrders
      .filter((o) => o.currency === 'USD' && o.status !== 'cancelled')
      .reduce((sum, o) => sum + Number(o.totalAmount), 0);

    res.json({
      totalProducts: allProducts.length,
      activeProducts: allProducts.filter((p) => p.isActive).length,
      totalOrders: allOrders.length,
      pendingOrders: allOrders.filter((o) => o.status === 'pending').length,
      completedOrders: allOrders.filter((o) => o.status === 'completed').length,
      totalRevenueTzs,
      totalRevenueUsd,
      lowStockCount: lowStockRows[0]?.count ?? 0,
      inquiriesCount: inquiryRows[0]?.count ?? 0,
      subscribersCount: subscriberRows[0]?.count ?? 0,
      recentOrders: allOrders.slice(0, 8).map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerId: o.customerId,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        deliveryLocation: o.deliveryLocation,
        currency: o.currency as CurrencyCode,
        totalAmount: Number(o.totalAmount),
        status: o.status as OrderDTO['status'],
        whatsappReference: o.whatsappReference,
        whatsappMessage: o.whatsappMessage,
        notes: o.notes,
        createdAt: o.createdAt.toISOString(),
        items: itemsByOrder.get(o.id) ?? [],
      })),
    });
  } catch (error) {
    console.error('Admin overview failed:', error);
    res.status(500).json({ error: 'Unable to load dashboard overview.' });
  }
});

async function generateNextSkuForCategory(
  txOrDb: typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0],
  categoryId: string,
  reserve: boolean
): Promise<{ sku: string; categoryCode: string; sequenceNumber: number }> {
  const catRows = await txOrDb
    .select()
    .from(categories)
    .where(eq(categories.id, categoryId))
    .limit(1);

  if (catRows.length === 0) {
    throw new Error('CATEGORY_NOT_FOUND');
  }

  const categoryCode = getCategorySkuCode(catRows[0]);

  if (reserve) {
    await txOrDb.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${`velte-sku:${categoryCode}`}))`
    );
  }

  let seqLast = 0;
  try {
    const seqRows = await txOrDb
      .select()
      .from(skuSequences)
      .where(eq(skuSequences.categoryCode, categoryCode))
      .limit(1);
    seqLast = seqRows[0]?.lastNumber ?? 0;
  } catch {
    seqLast = 0;
  }

  const allProductSkus = await txOrDb
    .select({ sku: products.sku })
    .from(products);

  const existingSet = new Set(allProductSkus.map((r) => r.sku.trim().toUpperCase()));
  const pattern = new RegExp(`^VLT-${categoryCode}-(\\d+)$`, 'i');
  let maxExisting = 0;

  for (const row of allProductSkus) {
    const match = row.sku.trim().match(pattern);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isFinite(num) && num > maxExisting) {
        maxExisting = num;
      }
    }
  }

  let candidateNum = Math.max(seqLast, maxExisting) + 1;
  let candidateSku = formatCategorySku(categoryCode, candidateNum);
  while (existingSet.has(candidateSku)) {
    candidateNum += 1;
    candidateSku = formatCategorySku(categoryCode, candidateNum);
  }

  if (reserve) {
    try {
      await txOrDb
        .insert(skuSequences)
        .values({
          categoryCode,
          lastNumber: candidateNum,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: skuSequences.categoryCode,
          set: {
            lastNumber: candidateNum,
            updatedAt: new Date(),
          },
        });
    } catch {
      // Fallback if sku_sequences table is not yet present
    }
  }

  return { sku: candidateSku, categoryCode, sequenceNumber: candidateNum };
}

app.get('/api/admin/products', requireAuth, requireAdmin, async (_req, res) => {
  try {
    await ensureInitialData();
    const allProducts = await fetchProductsWithDetails({ includeInactive: true });
    res.json({ products: allProducts });
  } catch (error) {
    console.error('Admin products fetch failed:', error);
    res.status(500).json({ error: 'Unable to load products.' });
  }
});

app.get('/api/admin/products/next-sku', requireAuth, requireAdmin, async (req, res) => {
  try {
    await ensureInitialData();
    const categoryId = typeof req.query['categoryId'] === 'string' ? req.query['categoryId'].trim() : '';
    if (!categoryId) {
      res.status(400).json({ error: 'categoryId is required.' });
      return;
    }
    const preview = await generateNextSkuForCategory(db, categoryId, false);
    res.json(preview);
  } catch (error) {
    const msg = error instanceof Error ? error.message : '';
    if (msg === 'CATEGORY_NOT_FOUND') {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    console.error('Next SKU preview failed:', error);
    res.status(500).json({ error: 'Unable to preview SKU.' });
  }
});

app.post('/api/admin/products', requireAuth, requireAdmin, async (req, res) => {
  try {
    await ensureInitialData();
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const rawPrimary =
      typeof body.primaryCategoryId === 'string' && body.primaryCategoryId.trim()
        ? body.primaryCategoryId.trim()
        : typeof body.categoryId === 'string'
          ? body.categoryId.trim()
          : '';
    const rawExtraIds: string[] = Array.isArray(body.categoryIds)
      ? body.categoryIds.filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0).map((x: string) => x.trim())
      : Array.isArray(body.additionalCategoryIds)
        ? body.additionalCategoryIds.filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0).map((x: string) => x.trim())
        : [];
    const requestedCategoryIds = Array.from(new Set([rawPrimary, ...rawExtraIds].filter(Boolean)));
    const primaryCategoryId = rawPrimary || requestedCategoryIds[0] || '';

    const description = cleanOptionalText(typeof body.description === 'string' ? body.description : '');
    const fabricDetails = cleanOptionalText(
      typeof body.fabricDetails === 'string' ? body.fabricDetails : ''
    );
    const parsedTzs = body.priceTzs === '' || body.priceTzs === undefined || body.priceTzs === null ? 0 : Number(body.priceTzs);
    const parsedUsd = body.priceUsd === '' || body.priceUsd === undefined || body.priceUsd === null ? 0 : Number(body.priceUsd);

    if (
      !name ||
      !primaryCategoryId ||
      requestedCategoryIds.length === 0 ||
      !Number.isFinite(parsedTzs) ||
      !Number.isFinite(parsedUsd) ||
      parsedTzs < 0 ||
      parsedUsd < 0 ||
      (parsedTzs <= 0 && parsedUsd <= 0)
    ) {
      res.status(400).json({
        error: 'Please enter product name, at least one category, and a valid positive TZS or USD price.',
      });
      return;
    }

    const createdId = await db.transaction(async (tx) => {
      const validCategories = await tx
        .select({ id: categories.id })
        .from(categories)
        .where(inArray(categories.id, requestedCategoryIds));
      if (validCategories.length !== requestedCategoryIds.length) {
        throw new Error('CATEGORY_NOT_FOUND');
      }

      // SKU is determined strictly by the Primary Category
      const { sku: generatedSku } = await generateNextSkuForCategory(tx, primaryCategoryId, true);
      const baseSlug = slugify(name) || slugify(generatedSku);
      const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;

      const [inserted] = await tx
        .insert(products)
        .values({
          categoryId: primaryCategoryId,
          name,
          slug,
          sku: generatedSku,
          description,
          fabricDetails,
          priceTzs: Math.round(parsedTzs),
          priceUsd: parsedUsd.toFixed(2),
          isFeatured: Boolean(body.isFeatured),
          isNewArrival: Boolean(body.isNewArrival),
          isBestSeller: Boolean(body.isBestSeller),
          isActive: body.isActive !== false,
          isDemo: Boolean(body.isDemo),
        })
        .returning();

      await tx
        .insert(productCategoryAssignments)
        .values(
          requestedCategoryIds.map((catId) => ({
            productId: inserted.id,
            categoryId: catId,
          }))
        )
        .onConflictDoNothing();

      const imgs = Array.isArray(body.images) ? body.images : [];
      const cleanImgs = imgs.filter(
        (img: { imageUrl?: string }) => typeof img?.imageUrl === 'string' && img.imageUrl.trim().length > 0
      );

      if (cleanImgs.length > 0) {
        await tx.insert(productImages).values(
          cleanImgs.map((img: { imageUrl: string; viewType?: string; altText?: string }, idx: number) => ({
            productId: inserted.id,
            imageUrl: img.imageUrl.trim(),
            viewType: img.viewType || 'front',
            altText: img.altText?.trim() || `${name} — ${img.viewType || 'front'} view`,
            displayOrder: idx,
          }))
        );
      }

      const sizes = Array.isArray(body.sizes) ? body.sizes : [];
      for (const s of sizes) {
        const sizeLabel = typeof s?.size === 'string' ? s.size.trim().toUpperCase() : '';
        if (!sizeLabel) continue;
        const qty = Math.max(0, Math.floor(Number(s?.quantity ?? 0)));
        const [variant] = await tx
          .insert(productVariants)
          .values({
            productId: inserted.id,
            size: sizeLabel,
            variantSku: `${generatedSku}-${sizeLabel}`,
            isActive: s?.isActive !== false,
          })
          .returning();

        await tx.insert(inventory).values({
          variantId: variant.id,
          quantity: qty,
          lowStockThreshold: 4,
        });
      }

      return inserted.id;
    });

    const refreshed = await fetchProductsWithDetails({ includeInactive: true });
    const product = refreshed.find((p) => p.id === createdId);
    res.status(201).json({ product });
  } catch (error) {
    const msg = error instanceof Error ? error.message : '';
    if (msg === 'CATEGORY_NOT_FOUND') {
      res.status(400).json({ error: 'One or more selected categories were not found.' });
      return;
    }
    console.error('Create product failed:', error);
    res.status(500).json({ error: 'Unable to create product.' });
  }
});

app.patch('/api/admin/products/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const productId = req.params.id;
    const body = req.body ?? {};
    const existing = await db
      .select()
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);

    if (existing.length === 0) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const current = existing[0];
    const primaryProvided =
      (typeof body.primaryCategoryId === 'string' && body.primaryCategoryId.trim()) ||
      (typeof body.categoryId === 'string' && body.categoryId.trim()) ||
      '';
    const nextCategoryId = primaryProvided || current.categoryId;
    const hasCategoryListInBody = Array.isArray(body.categoryIds) || Array.isArray(body.additionalCategoryIds);
    const shouldUpdateCategories = Boolean(primaryProvided) || hasCategoryListInBody;
    const nextName = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : current.name;

    await db.transaction(async (tx) => {
      // Preserve existing SKU permanently across primary & additional category changes
      const preservedSku = current.sku?.trim()
        ? current.sku.trim()
        : (await generateNextSkuForCategory(tx, nextCategoryId, true)).sku;

      if (shouldUpdateCategories) {
        let targetIds: string[];
        if (hasCategoryListInBody) {
          const submitted = Array.isArray(body.categoryIds)
            ? body.categoryIds
            : body.additionalCategoryIds;
          const cleanIds: string[] = (submitted as unknown[])
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .map((x) => x.trim());
          targetIds = Array.from(new Set([nextCategoryId, ...cleanIds]));
        } else {
          const existingAssignments = await tx
            .select({ categoryId: productCategoryAssignments.categoryId })
            .from(productCategoryAssignments)
            .where(eq(productCategoryAssignments.productId, productId));
          targetIds = Array.from(
            new Set([nextCategoryId, ...existingAssignments.map((r) => r.categoryId)])
          );
        }

        const validCategories = await tx
          .select({ id: categories.id })
          .from(categories)
          .where(inArray(categories.id, targetIds));
        if (validCategories.length !== targetIds.length) {
          throw new Error('CATEGORY_NOT_FOUND');
        }

        await tx
          .delete(productCategoryAssignments)
          .where(eq(productCategoryAssignments.productId, productId));
        await tx
          .insert(productCategoryAssignments)
          .values(
            targetIds.map((catId) => ({
              productId,
              categoryId: catId,
            }))
          )
          .onConflictDoNothing();
      }

      const nextTzs =
        body.priceTzs !== undefined && body.priceTzs !== '' && body.priceTzs !== null
          ? Math.max(0, Math.round(Number(body.priceTzs)))
          : body.priceTzs === ''
            ? 0
            : current.priceTzs;

      const nextUsd =
        body.priceUsd !== undefined && body.priceUsd !== '' && body.priceUsd !== null
          ? Math.max(0, Number(body.priceUsd)).toFixed(2)
          : body.priceUsd === ''
            ? '0.00'
            : current.priceUsd;

      await tx
        .update(products)
        .set({
          categoryId: nextCategoryId,
          name: nextName,
          sku: preservedSku,
          description:
            typeof body.description === 'string'
              ? cleanOptionalText(body.description)
              : current.description,
          fabricDetails:
            typeof body.fabricDetails === 'string'
              ? cleanOptionalText(body.fabricDetails)
              : current.fabricDetails,
          priceTzs: Number.isFinite(nextTzs) ? nextTzs : current.priceTzs,
          priceUsd: Number.isFinite(Number(nextUsd)) ? nextUsd : current.priceUsd,
          isFeatured: body.isFeatured !== undefined ? Boolean(body.isFeatured) : current.isFeatured,
          isNewArrival:
            body.isNewArrival !== undefined ? Boolean(body.isNewArrival) : current.isNewArrival,
          isBestSeller:
            body.isBestSeller !== undefined ? Boolean(body.isBestSeller) : current.isBestSeller,
          isActive: body.isActive !== undefined ? Boolean(body.isActive) : current.isActive,
          isDemo: body.isDemo !== undefined ? Boolean(body.isDemo) : current.isDemo,
          updatedAt: new Date(),
        })
        .where(eq(products.id, productId));

      if (Array.isArray(body.images)) {
        await tx.delete(productImages).where(eq(productImages.productId, productId));
        const cleanImgs = body.images.filter(
          (img: { imageUrl?: string }) => typeof img?.imageUrl === 'string' && img.imageUrl.trim().length > 0
        );
        if (cleanImgs.length > 0) {
          await tx.insert(productImages).values(
            cleanImgs.map((img: { imageUrl: string; viewType?: string; altText?: string }, idx: number) => ({
              productId,
              imageUrl: img.imageUrl.trim(),
              viewType: img.viewType || 'front',
              altText: img.altText?.trim() || `${nextName} — ${img.viewType || 'front'} view`,
              displayOrder: idx,
            }))
          );
        }
      }

      if (Array.isArray(body.sizes)) {
        const existingVariants = await tx
          .select()
          .from(productVariants)
          .where(eq(productVariants.productId, productId));

        const existingBySize = new Map(existingVariants.map((v) => [v.size, v]));

        for (const s of body.sizes) {
          const sizeLabel = typeof s?.size === 'string' ? s.size.trim().toUpperCase() : '';
          if (!sizeLabel) continue;
          const qty = Math.max(0, Math.floor(Number(s?.quantity ?? 0)));
          const isActive = s?.isActive !== false;
          const found = existingBySize.get(sizeLabel);

          if (found) {
            await tx
              .update(productVariants)
              .set({ isActive, variantSku: `${preservedSku}-${sizeLabel}` })
              .where(eq(productVariants.id, found.id));

            await tx
              .insert(inventory)
              .values({ variantId: found.id, quantity: qty, lowStockThreshold: 4 })
              .onConflictDoUpdate({
                target: inventory.variantId,
                set: { quantity: qty, updatedAt: new Date() },
              });
          } else {
            const [createdVariant] = await tx
              .insert(productVariants)
              .values({
                productId,
                size: sizeLabel,
                variantSku: `${preservedSku}-${sizeLabel}`,
                isActive,
              })
              .returning();

            await tx.insert(inventory).values({
              variantId: createdVariant.id,
              quantity: qty,
              lowStockThreshold: 4,
            });
          }
        }
      }
    });

    const refreshed = await fetchProductsWithDetails({ includeInactive: true });
    const product = refreshed.find((p) => p.id === productId);
    res.json({ product });
  } catch (error) {
    console.error('Update product failed:', error);
    res.status(500).json({ error: 'Unable to update product.' });
  }
});

async function cleanupUnusedUploadFiles(imageUrls: string[]): Promise<void> {
  const uploadFilenames = Array.from(
    new Set(
      imageUrls
        .map((raw) => raw.split('?')[0].trim())
        .filter((u) => u.startsWith('/uploads/'))
        .map((u) => path.basename(u))
        .filter(Boolean)
    )
  );
  if (uploadFilenames.length === 0) return;

  for (const filename of uploadFilenames) {
    const publicPath = `/uploads/${filename}`;
    const [imgRefs, catRefs] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(productImages)
        .where(eq(productImages.imageUrl, publicPath)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(categories)
        .where(eq(categories.imageUrl, publicPath)),
    ]);

    if ((imgRefs[0]?.count ?? 0) > 0 || (catRefs[0]?.count ?? 0) > 0) {
      continue;
    }

    const originalPath = path.resolve(UPLOADS_DIR, filename);
    if (originalPath.startsWith(UPLOADS_DIR + path.sep)) {
      await fs.promises.unlink(originalPath).catch(() => {});
    }
    const baseName = path.parse(filename).name;
    for (const width of RESPONSIVE_WIDTHS) {
      const variantPath = path.resolve(UPLOAD_VARIANTS_DIR, `${baseName}-${width}w.webp`);
      if (variantPath.startsWith(UPLOAD_VARIANTS_DIR + path.sep)) {
        await fs.promises.unlink(variantPath).catch(() => {});
      }
    }
  }
}

app.delete('/api/admin/products/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const productId = req.params.id?.trim();
    if (!productId) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const existingRows = await tx
        .select({
          id: products.id,
          name: products.name,
          sku: products.sku,
        })
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);

      if (existingRows.length === 0) {
        return { status: 'NOT_FOUND' as const };
      }

      const targetProduct = existingRows[0];

      const variantRows = await tx
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(eq(productVariants.productId, productId));
      const variantIds = variantRows.map((v) => v.id);

      const refsByProduct = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(orderItems)
        .where(eq(orderItems.productId, productId));

      let refsByVariantCount = 0;
      if (variantIds.length > 0) {
        const refsByVariant = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(orderItems)
          .where(inArray(orderItems.variantId, variantIds));
        refsByVariantCount = refsByVariant[0]?.count ?? 0;
      }

      const orderRefCount = Math.max(refsByProduct[0]?.count ?? 0, refsByVariantCount);

      if (orderRefCount > 0) {
        return {
          status: 'HAS_ORDERS' as const,
          product: targetProduct,
          orderCount: orderRefCount,
        };
      }

      const imageRows = await tx
        .select({ imageUrl: productImages.imageUrl })
        .from(productImages)
        .where(eq(productImages.productId, productId));
      const imageUrls = imageRows.map((r) => r.imageUrl);

      if (variantIds.length > 0) {
        await tx.delete(inventory).where(inArray(inventory.variantId, variantIds));
        await tx.delete(productVariants).where(eq(productVariants.productId, productId));
      }
      await tx.delete(productImages).where(eq(productImages.productId, productId));
      await tx
        .delete(productCategoryAssignments)
        .where(eq(productCategoryAssignments.productId, productId));

      const deletedRows = await tx
        .delete(products)
        .where(eq(products.id, productId))
        .returning({ id: products.id, name: products.name, sku: products.sku });

      if (deletedRows.length === 0) {
        return { status: 'NOT_FOUND' as const };
      }

      return {
        status: 'DELETED' as const,
        product: deletedRows[0],
        imageUrls,
      };
    });

    if (result.status === 'NOT_FOUND') {
      res.status(404).json({ error: 'Product was not found or has already been deleted.' });
      return;
    }

    if (result.status === 'HAS_ORDERS') {
      res.status(409).json({
        deleted: false,
        hasOrderHistory: true,
        orderCount: result.orderCount,
        canArchive: true,
        error: `Cannot permanently delete "${result.product.name}" because it is linked to ${result.orderCount} historical order item${result.orderCount === 1 ? '' : 's'}. Archive the product instead to remove it from the storefront while preserving financial and order records.`,
      });
      return;
    }

    await cleanupUnusedUploadFiles(result.imageUrls);

    res.json({
      deleted: true,
      deletedId: result.product.id,
      sku: result.product.sku,
      message: `${result.product.name} (${result.product.sku}) was permanently deleted.`,
    });
  } catch (error) {
    console.error('Delete product failed:', error);
    res.status(500).json({
      error:
        error instanceof Error && error.message
          ? `Unable to delete product: ${error.message}`
          : 'Unable to delete product due to a database error.',
    });
  }
});

app.get('/api/admin/categories', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const list = await db.select().from(categories).orderBy(categories.displayOrder);
    res.json({ categories: list });
  } catch (error) {
    console.error('Admin categories failed:', error);
    res.status(500).json({ error: 'Unable to load categories.' });
  }
});

function sanitizeImagePosition(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, 32);
  if (!trimmed) return undefined;
  if (!/^[a-zA-Z0-9%\s.-]+$/.test(trimmed)) return undefined;
  return trimmed;
}

app.post('/api/admin/categories', requireAuth, requireAdmin, async (req, res) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const slug = slugify(typeof req.body?.slug === 'string' && req.body.slug.trim() ? req.body.slug : name);
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
    const imagePosition = sanitizeImagePosition(req.body?.imagePosition) ?? '50% 25%';
    const displayOrder = Number(req.body?.displayOrder ?? 10);

    if (!name || !slug) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }

    const [created] = await db
      .insert(categories)
      .values({
        name,
        slug,
        description,
        imageUrl,
        imagePosition,
        displayOrder: Number.isFinite(displayOrder) ? displayOrder : 10,
        isActive: req.body?.isActive !== false,
      })
      .returning();

    res.status(201).json({ category: created });
  } catch (error) {
    console.error('Create category failed:', error);
    res.status(500).json({ error: 'Unable to create category.' });
  }
});

app.patch('/api/admin/categories/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const categoryId = req.params.id;
    const existing = await db
      .select()
      .from(categories)
      .where(eq(categories.id, categoryId))
      .limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const current = existing[0];
    const nextPosition = sanitizeImagePosition(req.body?.imagePosition) ?? current.imagePosition;
    const [updated] = await db
      .update(categories)
      .set({
        name: typeof req.body?.name === 'string' ? req.body.name.trim() : current.name,
        description:
          typeof req.body?.description === 'string'
            ? req.body.description.trim()
            : current.description,
        imageUrl:
          typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : current.imageUrl,
        imagePosition: nextPosition,
        displayOrder:
          req.body?.displayOrder !== undefined
            ? Number(req.body.displayOrder)
            : current.displayOrder,
        isActive:
          req.body?.isActive !== undefined ? Boolean(req.body.isActive) : current.isActive,
        updatedAt: new Date(),
      })
      .where(eq(categories.id, categoryId))
      .returning();

    res.json({ category: updated });
  } catch (error) {
    console.error('Update category failed:', error);
    res.status(500).json({ error: 'Unable to update category.' });
  }
});

app.get('/api/admin/orders', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const [orderRows, itemRows] = await Promise.all([
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(orderItems),
    ]);

    const itemsByOrder = new Map<string, OrderDTO['items']>();
    for (const it of itemRows) {
      const list = itemsByOrder.get(it.orderId) ?? [];
      list.push({
        id: it.id,
        orderId: it.orderId,
        productId: it.productId,
        variantId: it.variantId,
        productName: it.productName,
        sku: it.sku,
        size: it.size,
        quantity: it.quantity,
        unitPrice: Number(it.unitPrice),
        lineTotal: Number(it.lineTotal),
      });
      itemsByOrder.set(it.orderId, list);
    }

    res.json({
      orders: orderRows.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerId: o.customerId,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        deliveryLocation: o.deliveryLocation,
        currency: o.currency as CurrencyCode,
        totalAmount: Number(o.totalAmount),
        status: o.status as OrderDTO['status'],
        whatsappReference: o.whatsappReference,
        whatsappMessage: o.whatsappMessage,
        notes: o.notes,
        createdAt: o.createdAt.toISOString(),
        items: itemsByOrder.get(o.id) ?? [],
      })),
    });
  } catch (error) {
    console.error('Admin orders failed:', error);
    res.status(500).json({ error: 'Unable to load orders.' });
  }
});

app.patch('/api/admin/orders/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const orderId = req.params.id;
    const validStatuses = ['pending', 'confirmed', 'processing', 'shipped', 'completed', 'cancelled'];
    const nextStatus = typeof req.body?.status === 'string' ? req.body.status : undefined;

    if (nextStatus && !validStatuses.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }

    const existing = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const current = existing[0];

    const [updated] = await db
      .update(orders)
      .set({
        status: nextStatus ?? current.status,
        whatsappReference:
          typeof req.body?.whatsappReference === 'string'
            ? req.body.whatsappReference.trim()
            : current.whatsappReference,
        notes: typeof req.body?.notes === 'string' ? req.body.notes.trim() : current.notes,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, orderId))
      .returning();

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));

    res.json({
      order: {
        id: updated.id,
        orderNumber: updated.orderNumber,
        customerId: updated.customerId,
        customerName: updated.customerName,
        customerPhone: updated.customerPhone,
        deliveryLocation: updated.deliveryLocation,
        currency: updated.currency,
        totalAmount: Number(updated.totalAmount),
        status: updated.status,
        whatsappReference: updated.whatsappReference,
        whatsappMessage: updated.whatsappMessage,
        notes: updated.notes,
        createdAt: updated.createdAt.toISOString(),
        items: items.map((it) => ({
          id: it.id,
          orderId: it.orderId,
          productId: it.productId,
          variantId: it.variantId,
          productName: it.productName,
          sku: it.sku,
          size: it.size,
          quantity: it.quantity,
          unitPrice: Number(it.unitPrice),
          lineTotal: Number(it.lineTotal),
        })),
      },
    });
  } catch (error) {
    console.error('Update order failed:', error);
    res.status(500).json({ error: 'Unable to update order.' });
  }
});

app.get('/api/admin/customers', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const [customerRows, orderRows] = await Promise.all([
      db.select().from(customers).orderBy(desc(customers.createdAt)),
      db.select().from(orders).orderBy(desc(orders.createdAt)),
    ]);

    const statsByCustomer = new Map<string, { count: number; lastOrderAt: string | null }>();
    for (const o of orderRows) {
      const prev = statsByCustomer.get(o.customerId);
      const iso = o.createdAt.toISOString();
      statsByCustomer.set(o.customerId, {
        count: (prev?.count ?? 0) + 1,
        lastOrderAt: prev?.lastOrderAt ?? iso,
      });
    }

    res.json({
      customers: customerRows.map((c) => {
        const st = statsByCustomer.get(c.id);
        return {
          id: c.id,
          fullName: c.fullName,
          phone: c.phone,
          email: c.email,
          defaultLocation: c.defaultLocation,
          orderCount: st?.count ?? 0,
          lastOrderAt: st?.lastOrderAt ?? null,
          createdAt: c.createdAt.toISOString(),
        };
      }),
    });
  } catch (error) {
    console.error('Admin customers failed:', error);
    res.status(500).json({ error: 'Unable to load customers.' });
  }
});

app.get('/api/admin/settings', requireAuth, requireAdmin, async (_req, res) => {
  try {
    await ensureInitialData();
    const settings = await getStoreSettings();
    res.json({ settings });
  } catch (error) {
    console.error('Get settings failed:', error);
    res.status(500).json({ error: 'Unable to load store settings.' });
  }
});

app.put('/api/admin/settings', requireAuth, requireAdmin, async (req, res) => {
  try {
    await ensureInitialData();
    const b = req.body ?? {};
    const [updated] = await db
      .update(storeSettings)
      .set({
        brandName: typeof b.brandName === 'string' && b.brandName.trim() ? b.brandName.trim() : 'VELTE',
        tagline:
          typeof b.tagline === 'string' && b.tagline.trim()
            ? b.tagline.trim()
            : 'WEAR YOUR IDENTITY.',
        whatsappNumber: typeof b.whatsappNumber === 'string' ? b.whatsappNumber.trim() : '',
        supportEmail: typeof b.supportEmail === 'string' ? b.supportEmail.trim() : '',
        supportLocation:
          typeof b.supportLocation === 'string'
            ? b.supportLocation.trim()
            : 'Dar es Salaam, Tanzania',
        tzsEnabled: b.tzsEnabled !== false,
        usdEnabled: b.usdEnabled !== false,
        deliveryInfo: typeof b.deliveryInfo === 'string' ? b.deliveryInfo.trim() : '',
        instagramUrl: typeof b.instagramUrl === 'string' ? b.instagramUrl.trim() : '',
        tiktokUrl: typeof b.tiktokUrl === 'string' ? b.tiktokUrl.trim() : '',
        xUrl: typeof b.xUrl === 'string' ? b.xUrl.trim() : '',
        updatedAt: new Date(),
      })
      .where(eq(storeSettings.key, 'default'))
      .returning();

    res.json({ settings: updated });
  } catch (error) {
    console.error('Update settings failed:', error);
    res.status(500).json({ error: 'Unable to save store settings.' });
  }
});

app.post('/api/admin/upload', requireAuth, requireAdmin, async (req, res) => {
  try {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, or WEBP image uploads are supported.' });
      return;
    }

    const ext = match[2] === 'jpeg' ? 'jpg' : match[2];
    const buffer = Buffer.from(match[3], 'base64');
    if (buffer.length > 6 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be 6MB or smaller.' });
      return;
    }

    await fs.promises.mkdir(UPLOADS_DIR, { recursive: true });
    const filename = `velte-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);

    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    // Preserve the exact original uploaded image without cropping or distortion
    await fs.promises.writeFile(targetPath, buffer);

    // Pre-generate aspect-ratio-preserving responsive display sizes
    await Promise.all(
      RESPONSIVE_WIDTHS.map((width) =>
        ensureResponsiveVariant(targetPath, filename, width).catch(() => null)
      )
    );

    res.status(201).json({ imageUrl: `/uploads/${filename}` });
  } catch (error) {
    console.error('Upload failed:', error);
    res.status(500).json({ error: 'Unable to upload image.' });
  }
});

// ==========================================
// VITE / STATIC SERVING
// ==========================================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VELTE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
