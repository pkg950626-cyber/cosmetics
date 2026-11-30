import { z } from 'zod';
import { publicFn, ZiteError } from 'zitejs/start';
import { zite } from 'zitejs/db';
import { getSettings, toCard, effectivePrice, notifyStaff, type ProductCard } from './core.server';
import { parseJson, type HistoryEntry, type OrderItem, type Variant } from './shared';

async function ratings() {
  const { rows } = await zite.sql({
    query: `SELECT "productId" AS pid, AVG("rating")::float AS avg, COUNT(*)::int AS n FROM "Reviews" WHERE "status" = 'Approved' GROUP BY 1`,
  });
  return new Map(rows.map(r => [String(r.pid), { avg: Number(r.avg), count: Number(r.n) }]));
}

async function activeProducts() {
  const { records } = await zite.products.findAll({ filters: { active: true }, limit: 2000, sort: [{ field: 'created', direction: 'desc' }] });
  return records;
}

export const getSiteData = publicFn({ method: 'GET', description: 'Public store settings, categories, payment and shipping options' })
  .handler(async () => {
    const [settings, cats, methods, zones] = await Promise.all([
      getSettings(),
      zite.categories.findAll({ filters: { active: true }, limit: 500, sort: [{ field: 'sortOrder', direction: 'asc' }] }),
      zite.paymentMethods.findAll({ filters: { enabled: true }, limit: 50, sort: [{ field: 'sortOrder', direction: 'asc' }] }),
      zite.shippingZones.findAll({ filters: { active: true }, limit: 100 }),
    ]);
    return {
      settings,
      categories: cats.records.map(c => ({ id: c.id, name: c.name ?? '', slug: c.slug ?? '', parentSlug: c.parentSlug ?? '', imageUrl: c.imageUrl ?? '', description: c.description ?? '' })),
      paymentMethods: methods.records.map(m => ({
        id: m.id, name: m.name ?? '', accountHolder: m.accountHolder ?? '', accountDetails: m.accountDetails ?? '',
        instructions: m.instructions ?? '', qrCodeUrl: m.qrCodeUrl ?? '', logoUrl: m.logoUrl ?? '',
        requiresProof: !!m.requiresProof, isCod: !!m.isCashOnDelivery,
      })),
      shippingZones: zones.records.map(z => ({ id: z.id, name: z.name ?? '', type: z.type ?? '', charge: z.charge ?? 0, freeThreshold: z.freeThreshold ?? 0, estimatedTime: z.estimatedTime ?? '', instructions: z.instructions ?? '' })),
    };
  });

const listInput = z.object({
  q: z.string().optional(), category: z.string().optional(),
  collection: z.enum(['all', 'new-arrivals', 'best-sellers', 'trending', 'offers', 'featured']).optional(),
  brands: z.array(z.string()).optional(), minPrice: z.number().optional(), maxPrice: z.number().optional(),
  minRating: z.number().optional(), inStock: z.boolean().optional(),
  sort: z.enum(['newest', 'price-asc', 'price-desc', 'rating', 'popular', 'name']).optional(),
  limit: z.number().max(200).optional(),
});

export const listProducts = publicFn({ method: 'GET', description: 'Lists storefront products with search, filters and sorting' })
  .validator(listInput)
  .handler(async ({ data }) => {
    const [rows, rate] = await Promise.all([activeProducts(), ratings()]);
    const q = data.q?.trim().toLowerCase();
    let items = rows.filter(p => {
      if (data.category && p.categorySlug !== data.category && p.subcategorySlug !== data.category) return false;
      if (q && ![p.name, p.brand, p.subtitle, p.shortDescription, p.sku].some(f => f?.toLowerCase().includes(q))) return false;
      const c = data.collection;
      if (c === 'new-arrivals' && !p.newArrival) return false;
      if (c === 'best-sellers' && !p.bestSeller) return false;
      if (c === 'trending' && !p.trending) return false;
      if (c === 'featured' && !p.featured) return false;
      if (c === 'offers' && !effectivePrice(p).compareAt) return false;
      return true;
    });
    const brands = [...new Set(items.map(p => p.brand).filter(Boolean))].sort() as string[];
    let cards = items.map(p => ({ ...toCard(p), rating: rate.get(p.id)?.avg ?? 0, reviewCount: rate.get(p.id)?.count ?? 0, sold: p.soldCount ?? 0 }));
    const maxPriceAvailable = Math.max(0, ...cards.map(c => c.price));
    cards = cards.filter(c =>
      (!data.brands?.length || data.brands.includes(c.brand)) &&
      (data.minPrice === undefined || c.price >= data.minPrice) &&
      (data.maxPrice === undefined || c.price <= data.maxPrice) &&
      (!data.minRating || c.rating >= data.minRating) &&
      (!data.inStock || c.inStock));
    const sorters: Record<string, (a: typeof cards[0], b: typeof cards[0]) => number> = {
      'price-asc': (a, b) => a.price - b.price, 'price-desc': (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating, popular: (a, b) => b.sold - a.sold, name: (a, b) => a.name.localeCompare(b.name),
    };
    if (data.sort && sorters[data.sort]) cards.sort(sorters[data.sort]);
    return { products: cards.slice(0, data.limit ?? 200), total: cards.length, brands, maxPriceAvailable };
  });

export const searchSuggestions = publicFn({ method: 'GET', description: 'Quick product name suggestions for the search box' })
  .validator(z.object({ q: z.string().max(80) }))
  .handler(async ({ data }) => {
    const q = data.q.trim().toLowerCase();
    if (q.length < 2) return [] as ProductCard[];
    const rows = await activeProducts();
    return rows.filter(p => [p.name, p.brand].some(f => f?.toLowerCase().includes(q))).slice(0, 6).map(toCard);
  });

export const getProductsByIds = publicFn({ method: 'GET', description: 'Product cards for wishlist, compare and recently viewed' })
  .validator(z.object({ ids: z.array(z.string()).max(60) }))
  .handler(async ({ data }) => {
    if (!data.ids.length) return [];
    const { records } = await zite.products.findAll({ filters: { id: { in: data.ids }, active: true } as any, limit: 60 });
    const byId = new Map(records.map(r => [r.id, r]));
    return data.ids.map(id => byId.get(id)).filter(Boolean).map(p => ({
      ...toCard(p!), skinType: p!.skinType ?? '', hairType: p!.hairType ?? '', size: p!.size ?? '', countryOfOrigin: p!.countryOfOrigin ?? '',
    }));
  });

export const getProduct = publicFn({ method: 'GET', description: 'Full product page: details, variants, reviews and related products' })
  .validator(z.object({ slug: z.string() }))
  .handler(async ({ data }) => {
    const p = (await zite.products.findOne({ filters: { slug: data.slug, active: true } }))
      ?? (/^[0-9a-f-]{36}$/i.test(data.slug) ? await zite.products.findOne({ id: data.slug }) : undefined);
    if (!p || p.active === false) return null;
    const [reviews, related] = await Promise.all([
      zite.reviews.findAll({ filters: { productId: p.id, status: 'Approved' }, limit: 100, sort: [{ field: 'created', direction: 'desc' }] }),
      zite.products.findAll({ filters: { active: true, categorySlug: p.categorySlug ?? '' }, limit: 9 }),
    ]);
    const card = toCard(p);
    const r = reviews.records;
    return {
      ...card,
      images: parseJson<string[]>(p.images, []), videoUrl: p.videoUrl ?? '', shortDescription: p.shortDescription ?? '',
      description: p.description ?? '', subcategorySlug: p.subcategorySlug ?? '', sku: p.sku ?? '',
      variants: parseJson<Variant[]>(p.variants, []).map(v => ({ ...v, price: v.price ? Number(v.price) : null })),
      details: {
        Ingredients: p.ingredients ?? '', 'How to use': p.howToUse ?? '', Warnings: p.warnings ?? '',
      },
      specs: [
        ['Size', p.size], ['Weight', p.weight], ['Skin type', p.skinType], ['Hair type', p.hairType],
        ['Fragrance notes', p.fragranceNotes], ['Country of origin', p.countryOfOrigin], ['Expiry', p.expiryInfo], ['SKU', p.sku],
      ].filter(([, v]) => v) as [string, string][],
      rating: r.length ? r.reduce((s, x) => s + (x.rating ?? 0), 0) / r.length : 0,
      reviews: r.map(x => ({ id: x.id, title: x.title ?? '', name: x.customerName ?? 'Customer', rating: x.rating ?? 0, body: x.body ?? '', verified: !!x.verifiedPurchase, reply: x.adminReply ?? '', created: x.created ?? '' })),
      related: related.records.filter(x => x.id !== p.id).slice(0, 8).map(toCard),
    };
  });

export const trackOrder = publicFn({ method: 'GET', description: 'Looks up an order by number and the email used to place it' })
  .validator(z.object({ orderNumber: z.string().min(3).max(40), email: z.string().email() }))
  .handler(async ({ data }) => {
    const o = await zite.orders.findOne({ filters: { orderNumber: data.orderNumber.trim().toUpperCase() } });
    if (!o || o.customerEmail?.toLowerCase() !== data.email.trim().toLowerCase()) {
      throw new ZiteError('NOT_FOUND', 'No order matches that number and email.');
    }
    return {
      orderNumber: o.orderNumber ?? '', status: o.status ?? 'Pending', paymentStatus: o.paymentStatus ?? '',
      trackingReference: o.trackingReference ?? '', total: o.total ?? 0, created: o.created ?? '',
      items: parseJson<OrderItem[]>(o.items, []).map(i => ({ name: i.name, variantName: i.variantName, quantity: i.quantity })),
      history: parseJson<HistoryEntry[]>(o.history, []),
    };
  });

export const submitContact = publicFn({ method: 'POST', description: 'Saves a contact form message as a support ticket' })
  .validator(z.object({
    name: z.string().min(2).max(100), email: z.string().email(), subject: z.string().min(3).max(150),
    orderNumber: z.string().max(40).optional(), category: z.enum(['General', 'Order', 'Payment', 'Complaint', 'Product']),
    message: z.string().min(10).max(4000),
  }))
  .handler(async ({ data, context }) => {
    await zite.supportTickets.create({ record: {
      ...data, orderNumber: data.orderNumber ?? '', customer: context.user?.id ?? null, status: 'Open', priority: 'Normal', replies: '[]',
    } });
    await notifyStaff('New support message', `${data.name}: ${data.subject}`, '/admin/support');
    return { ok: true };
  });
