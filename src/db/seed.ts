import { sql } from 'drizzle-orm';
import { db } from './index.ts';
import { categories, storeSettings } from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureInitialData(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      // Ensure store settings row exists (whatsappNumber intentionally empty until configured)
      await db
        .insert(storeSettings)
        .values({
          key: 'default',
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
        })
        .onConflictDoNothing();

      try {
        await db.execute(
          sql`ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_position text NOT NULL DEFAULT '50% 25%'`
        );
        await db.execute(
          sql`CREATE TABLE IF NOT EXISTS sku_sequences (
            category_code text PRIMARY KEY NOT NULL,
            last_number integer NOT NULL DEFAULT 0,
            updated_at timestamp NOT NULL DEFAULT now()
          )`
        );
        await db.execute(
          sql`CREATE TABLE IF NOT EXISTS product_category_assignments (
            product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
            category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
            created_at timestamp NOT NULL DEFAULT now(),
            PRIMARY KEY (product_id, category_id)
          )`
        );
        await db.execute(
          sql`CREATE INDEX IF NOT EXISTS idx_pca_category_id ON product_category_assignments (category_id)`
        );
      } catch {
        // Non-owner runtime DB roles apply schema updates via drizzle-kit push
      }

      try {
        await db.execute(
          sql`INSERT INTO product_category_assignments (product_id, category_id)
              SELECT id, category_id FROM products
              ON CONFLICT (product_id, category_id) DO NOTHING`
        );
      } catch {
        // Ignore if table not yet pushed
      }

      const existingCategories = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(categories);

      if ((existingCategories[0]?.count ?? 0) > 0) {
        await db.execute(
          sql`UPDATE categories SET image_url = '/src/assets/images/campaign_lifestyle_velte_1797514539297.jpg', image_position = '50% 20%' WHERE slug = 'lifestyle' AND image_url = '/src/assets/images/product_lifestyle_track_set_1797415424551.jpg'`
        );
        await db.execute(
          sql`UPDATE categories SET image_url = '/src/assets/images/campaign_running_collection_1797514516003.jpg', image_position = '50% 18%' WHERE slug = 'running' AND image_url = '/src/assets/images/product_running_kit_1797415424859.jpg'`
        );
        return;
      }

      await db
        .insert(categories)
        .values([
          {
            name: 'Tanzania Collection',
            slug: 'tanzania',
            description:
              'Signature national-inspired matchday silhouettes pairing obsidian structure with champagne gold and subtle Tanzanian tricolour detailing.',
            imageUrl: '/assets/aistudio/image_86b3e0f7.png',
            imagePosition: '50% 25%',
            displayOrder: 1,
            isActive: true,
          },
          {
            name: 'Football Jerseys',
            slug: 'football',
            description:
              'Engineered matchday and training jerseys built for pitch agility and off-pitch culture.',
            imageUrl: '/assets/aistudio/Premium_VELTE_Kilimanjaro_Jersey_37e23949.png',
            imagePosition: '50% 28%',
            displayOrder: 2,
            isActive: true,
          },
          {
            name: 'Lifestyle / Streetwear',
            slug: 'lifestyle',
            description:
              'Heavyweight studio fleece, track outerwear, and tailored off-pitch silhouettes.',
            imageUrl: '/src/assets/images/campaign_lifestyle_velte_1797514539297.jpg',
            imagePosition: '50% 20%',
            displayOrder: 3,
            isActive: true,
          },
          {
            name: 'Running Collection',
            slug: 'running',
            description:
              'Ultralight breathable singlets and technical split shorts tested for East African endurance.',
            imageUrl: '/src/assets/images/campaign_running_collection_1797514516003.jpg',
            imagePosition: '50% 18%',
            displayOrder: 4,
            isActive: true,
          },
        ])
        .onConflictDoNothing();
    } catch (error) {
      seedPromise = null;
      console.error('Failed to ensure initial VELTE data:', error);
      throw error;
    }
  })();

  return seedPromise;
}
