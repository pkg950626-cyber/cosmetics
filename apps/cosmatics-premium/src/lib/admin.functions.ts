import { z } from 'zod';
import { signedInFn, ZiteError } from 'zitejs/start';
import { zite } from 'zitejs/db';
import { getAccess, requirePerm, logActivity, toCard, productStock, notifyCustomer, getSettings, SUPER_OWNER_EMAILS } from './core.server';
import { adjustStock, orderView } from './orders.server';
import { parseJson, slugify, ORDER_STATUSES, PERMISSIONS, mergeSettings, type HistoryEntry, type OrderItem, type Variant } from './shared';

const id = z.object({ id: z.string() });

// ---------- access & dashboard ----------
export const adminMe = signedInFn({ method: 'GET', description: 'Staff identity and permissions for the owner panel' })
  .handler(async ({ context }) => {
    const a = await getAccess(context.user);
    if (!a.permissions.length) throw new ZiteError('FORBIDDEN', 'This area is for store staff only.');
    const unread = await zite.notifications.findAll({ filters: { forStaff: true, read: false }, limit: 50, sort: [{ field: 'created', direction: 'desc' }] });
    return { email: context.user.email, name: a.profile.fullName || context.user.name || '', role: a.profile.role ?? '', isSuper: a.isSuper, permissions: a.permissions,
      notifications: unread.records.map(n => ({ id: n.id, title: n.title ?? '', message: n.message ?? '', link: n.link ?? '', created: n.created ?? '' })) };
  });

export const adminMarkStaffNotificationsRead = signedInFn({ method: 'POST', description: 'Clears staff notifications' })
  .handler(async ({ context }) => {
    await requirePerm(context.user, 'dashboard');
    const { records } = await zite.notifications.findAll({ filters: { forStaff: true, read: false }, limit: 200 });
    await Promise.all(records.map(n => zite.notifications.update({ id: n.id, record: { read: true } })));
  });

export const adminDashboard = signedInFn({ method: 'GET', description: 'Store KPIs, sales chart and recent activity from live data' })
  .handler(async ({ context }) => {
    await requirePerm(context.user, 'dashboard');
    const q = (query: string) => zite.sql({ query }).then(r => r.rows);
    const [kpi, sales, recent, logs, products, customers, items] = await Promise.all([
      q(`SELECT COUNT(*)::int AS orders,
          COALESCE(SUM(CASE WHEN "status" NOT IN ('Cancelled','Refunded') AND ("paymentStatus" = 'Verified' OR "status" = 'Delivered') THEN "total" END),0)::float AS revenue,
          COUNT(*) FILTER (WHERE "status" = 'Pending')::int AS pending,
          COUNT(*) FILTER (WHERE "paymentStatus" = 'Submitted')::int AS "pendingPayment" FROM "Orders"`),
      q(`SELECT to_char(date_trunc('day', "created"), 'YYYY-MM-DD') AS day, COUNT(*)::int AS orders,
          COALESCE(SUM("total") FILTER (WHERE "status" NOT IN ('Cancelled','Refunded')),0)::float AS sales
          FROM "Orders" WHERE "created" >= now() - interval '30 days' GROUP BY 1 ORDER BY 1`),
      zite.orders.findAll({ limit: 8, sort: [{ field: 'created', direction: 'desc' }] }),
      zite.activityLogs.findAll({ limit: 8, sort: [{ field: 'created', direction: 'desc' }] }),
      zite.products.findAll({ limit: 2000, fields: ['name', 'stock', 'variants', 'lowStockThreshold', 'soldCount', 'active', 'categorySlug', 'images', 'slug'] as any }),
      q(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE "joined" >= now() - interval '30 days')::int AS new FROM "CustomerProfiles" WHERE COALESCE("role",'Customer') = 'Customer'`),
      q(`SELECT "items" FROM "Orders" WHERE "status" NOT IN ('Cancelled','Refunded') ORDER BY "created" DESC LIMIT 2000`),
    ]);
    const settings = await getSettings();
    const stockOf = (p: any) => productStock(p);
    const low = products.records.filter(p => { const s = stockOf(p); return s > 0 && s <= (p.lowStockThreshold || settings.store.lowStockDefault); });
    const out = products.records.filter(p => stockOf(p) <= 0);
    const catRevenue = new Map<string, number>();
    const prodRevenue = new Map<string, { name: string; qty: number; revenue: number }>();
    const catOf = new Map(products.records.map(p => [p.id, p.categorySlug ?? 'uncategorised']));
    for (const row of items) for (const i of parseJson<OrderItem[]>(row.items as string, [])) {
      const c = catOf.get(i.productId) ?? 'uncategorised';
      catRevenue.set(c, (catRevenue.get(c) ?? 0) + i.price * i.quantity);
      const pr = prodRevenue.get(i.productId) ?? { name: i.name, qty: 0, revenue: 0 };
      pr.qty += i.quantity; pr.revenue += i.price * i.quantity; prodRevenue.set(i.productId, pr);
    }
    return {
      kpi: { ...(kpi[0] as any), products: products.records.length, customers: (customers[0] as any).total, newCustomers: (customers[0] as any).new, lowStock: low.length, outOfStock: out.length },
      sales: sales as { day: string; orders: number; sales: number }[],
      recentOrders: recent.records.map(orderView).map(o => ({ orderNumber: o.orderNumber, customerName: o.customerName, total: o.total, status: o.status, created: o.created })),
      activity: logs.records.map(l => ({ action: l.action ?? '', actor: l.actorEmail ?? '', entity: l.entity ?? '', created: l.created ?? '' })),
      lowStock: [...low, ...out].slice(0, 10).map(p => ({ id: p.id, name: p.name ?? '', stock: stockOf(p) })),
      categories: [...catRevenue].map(([slug, revenue]) => ({ slug, revenue })).sort((a, b) => b.revenue - a.revenue).slice(0, 6),
      topProducts: [...prodRevenue.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 6),
      currency: settings.general.currencySymbol,
    };
  });

// ---------- products ----------
const variantSchema = z.object({ id: z.string(), name: z.string().min(1).max(80), shade: z.string().max(40).optional(), color: z.string().max(40).optional(), stock: z.number().int().min(0), price: z.number().min(0).nullable().optional() });
const productSchema = z.object({
  name: z.string().min(2).max(200), slug: z.string().max(200).optional(), subtitle: z.string().max(200).default(''),
  shortDescription: z.string().max(1000).default(''), description: z.string().max(20000).default(''),
  images: z.array(z.string().url()).max(20).default([]), videoUrl: z.string().url().or(z.literal('')).default(''),
  categorySlug: z.string().default(''), subcategorySlug: z.string().default(''), brand: z.string().max(100).default(''),
  sku: z.string().max(80).default(''), barcode: z.string().max(80).default(''),
  regularPrice: z.number().min(0), salePrice: z.number().min(0).nullable().default(null),
  saleStarts: z.string().nullable().default(null), saleEnds: z.string().nullable().default(null),
  stock: z.number().int().min(0).default(0), lowStockThreshold: z.number().int().min(0).nullable().default(null),
  weight: z.string().max(60).default(''), size: z.string().max(60).default(''), variants: z.array(variantSchema).max(60).default([]),
  ingredients: z.string().max(10000).default(''), howToUse: z.string().max(5000).default(''), skinType: z.string().max(120).default(''),
  hairType: z.string().max(120).default(''), fragranceNotes: z.string().max(200).default(''), countryOfOrigin: z.string().max(80).default(''),
  expiryInfo: z.string().max(120).default(''), warnings: z.string().max(3000).default(''),
  featured: z.boolean().default(false), bestSeller: z.boolean().default(false), newArrival: z.boolean().default(false), trending: z.boolean().default(false), active: z.boolean().default(true),
});
export type ProductInput = z.infer<typeof productSchema>;

function productRecord(d: ProductInput) {
  return { ...d, slug: slugify(d.slug || d.name), images: JSON.stringify(d.images), variants: JSON.stringify(d.variants),
    videoUrl: d.videoUrl || null, stock: d.variants.length ? d.variants.reduce((s, v) => s + v.stock, 0) : d.stock };
}

export const adminListProducts = signedInFn({ method: 'GET', description: 'All products for the owner catalog table' })
  .handler(async ({ context }) => {
    await requirePerm(context.user, 'products');
    const { records } = await zite.products.findAll({ limit: 2000, sort: [{ field: 'created', direction: 'desc' }] });
    return records.map(p => ({ ...toCard(p), sku: p.sku ?? '', active: p.active !== false, featured: !!p.featured, trending: !!p.trending, regularPrice: p.regularPrice ?? 0, salePrice: p.salePrice ?? null, lowStockThreshold: p.lowStockThreshold ?? null, subcategorySlug: p.subcategorySlug ?? '', created: p.created ?? '' }));
  });

export const adminGetProduct = signedInFn({ method: 'GET', description: 'One product with every editable field' })
  .validator(id).handler(async ({ data, context }) => {
    await requirePerm(context.user, 'products');
    const p = await zite.products.findOne({ id: data.id });
    if (!p) return null;
    const out: ProductInput = {
      name: p.name ?? '', slug: p.slug ?? '', subtitle: p.subtitle ?? '', shortDescription: p.shortDescription ?? '', description: p.description ?? '',
      images: parseJson<string[]>(p.images, []), videoUrl: p.videoUrl ?? '', categorySlug: p.categorySlug ?? '', subcategorySlug: p.subcategorySlug ?? '',
      brand: p.brand ?? '', sku: p.sku ?? '', barcode: p.barcode ?? '', regularPrice: p.regularPrice ?? 0, salePrice: p.salePrice ?? null,
      saleStarts: p.saleStarts ?? null, saleEnds: p.saleEnds ?? null, stock: p.stock ?? 0, lowStockThreshold: p.lowStockThreshold ?? null,
      weight: p.weight ?? '', size: p.size ?? '', variants: parseJson<Variant[]>(p.variants, []), ingredients: p.ingredients ?? '', howToUse: p.howToUse ?? '',
      skinType: p.skinType ?? '', hairType: p.hairType ?? '', fragranceNotes: p.fragranceNotes ?? '', countryOfOrigin: p.countryOfOrigin ?? '',
      expiryInfo: p.expiryInfo ?? '', warnings: p.warnings ?? '', featured: !!p.featured, bestSeller: !!p.bestSeller, newArrival: !!p.newArrival, trending: !!p.trending, active: p.active !== false,
    };
    return out;
  });

export const adminSaveProduct = signedInFn({ method: 'POST', description: 'Creates or updates a product' })
  .validator(z.object({ id: z.string().optional(), product: productSchema }))
  .handler(async ({ data, context }) => {
    await requirePerm(context.user, 'products');
    const record = productRecord(data.product);
    const clash = await zite.products.findOne({ filters: { slug: record.slug } });
    if (clash && clash.id !== data.id) record.slug = `${record.slug}-${Math.random().toString(36).slice(2, 6)}`;
    if (data.id) { await zite.products.update({ id: data.id, record }); await logActivity(context.user, 'Updated product', record.name); return { id: data.id }; }
    const created = await zite.products.create({ record: { ...record, soldCount: 0 } });
    await logActivity(context.user, 'Created product', record.name);
    return { id: created.id };
  });

export const adminDeleteProduct = signedInFn({ method: 'POST', description: 'Deletes a product' })
  .validator(id).handler(async ({ data, context }) => {
    await requirePerm(context.user, 'products');
    const p = await zite.products.findOne({ id: data.id });
    await zite.products.delete({ id: data.id });
    await logActivity(context.user, 'Deleted product', p?.name ?? data.id);
  });

export const adminDuplicateProduct = signedInFn({ method: 'POST', description: 'Copies a product as an inactive draft' })
  .validator(id).handler(async ({ data, context }) => {
    await requirePerm(context.user, 'products');
    const p = await zite.products.findOne({ id: data.id });
    if (!p) throw new ZiteError('NOT_FOUND', 'Product not found');
    const { id: _id, created: _c, ...rest } = p;
    const copy = await zite.products.create({ record: { ...rest, name: `${p.name} (Copy)`, slug: `${p.slug}-copy-${Math.random().toString(36).slice(2, 6)}`, sku: p.sku ? `${p.sku}-COPY` : '', active: false, soldCount: 0 } as any });
    await logActivity(context.user, 'Duplicated product', p.name ?? '');
    return { id: copy.id };
  });

export const adminBulkProducts = signedInFn({ method: 'POST', description: 'Applies one change to many products at once' })
  .validator(z.object({ ids: z.array(z.string()).min(1).max(500), action: z.enum(['activate', 'deactivate', 'feature', 'unfeature', 'bestseller', 'newarrival', 'trending', 'clearflags', 'delete', 'percentOff', 'clearSale', 'setStock']), value: z.number().optional() }))
  .handler(async ({ data, context }) => {
    await requirePerm(context.user, 'products');
    const { records } = await zite.products.findAll({ filters: { id: { in: data.ids } } as any, limit: 500 });
    for (const p of records) {
      const a = data.action;
      if (a === 'delete') { await zite.products.delete({ id: p.id }); continue; }
      const rec: Record<string, unknown> =
        a === 'activate' ? { active: true } : a === 'deactivate' ? { active: false } : a === 'feature' ? { featured: true } : a === 'unfeature' ? { featured: false }
        : a === 'bestseller' ? { bestSeller: true } : a === 'newarrival' ? { newArrival: true } : a === 'trending' ? { trending: true }
        : a === 'clearflags' ? { featured: false, bestSeller: false, newArrival: false, trending: false }
        : a === 'percentOff' ? { salePrice: Math.round((p.regularPrice ?? 0) * (100 - (data.value ?? 0))) / 100 }
        : a === 'clearSale' ? { salePrice: null, saleStarts: null, saleEnds: null }
        : parseJson<Variant[]>(p.variants, []).length ? {} : { stock: Math.max(0, Math.round(data.value ?? 0)) };
      if (Object.keys(rec).length) await zite.products.update({ id: p.id, record: rec as any });
    }
    await logActivity(context.user, `Bulk ${data.action}`, `${records.length} products`, data.value !== undefined ? `value ${data.value}` : '');
  });

export const adminImportProducts = signedInFn({ method: 'POST', description: 'Imports products from CSV rows, updating matching SKUs' })
  .validator(z.object({ rows: z.array(z.record(z.string(), z.string())).min(1).max(500) }))
  .handler(async ({ data, context }) => {
    await requirePerm(context.user, 'products');
    const num = (v?: string) => (v && !isNaN(Number(v)) ? Number(v) : null);
    const bool = (v?: string) => ['true', 'yes', '1'].includes((v ?? '').toLowerCase());
    const records = data.rows.filter(r => r.name).map(r => ({
      name: r.name, slug: slugify(r.slug || r.name), subtitle: r.subtitle ?? '', shortDescription: r.shortDescription ?? '', description: r.description ?? '',
      images: JSON.stringify((r.images ?? '').split('|').map(s => s.trim()).filter(s => /^https?:\/\//.test(s))),
      categorySlug: r.categorySlug ?? '', subcategorySlug: r.subcategorySlug ?? '', brand: r.brand ?? '', sku: r.sku || `SKU-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      regularPrice: num(r.regularPrice) ?? 0, salePrice: num(r.salePrice), stock: num(r.stock) ?? 0, size: r.size ?? '',
      featured: bool(r.featured), bestSeller: bool(r.bestSeller), newArrival: bool(r.newArrival), active: r.active ? bool(r.active) : true,
    }));
    let count = 0;
    for (let i = 0; i < records.length; i += 100) count += (await zite.products.bulkCreate({ records: records.slice(i, i + 100), matchOn: ['sku'] })).records.length;
    await logActivity(context.user, 'Imported products', `${count} rows`);
    return { count };
  });

// ---------- categories ----------
export const adminListCategories = signedInFn({ method: 'GET', description: 'All categories including inactive ones' })
  .handler(async ({ context }) => {
    const a = await getAccess(context.user);
    if (!a.permissions.length) throw new ZiteError('FORBIDDEN', 'No permission');
    const { records } = await zite.categories.findAll({ limit: 1000, sort: [{ field: 'sortOrder', direction: 'asc' }] });
    return records.map(c => ({ id: c.id, name: c.name ?? '', slug: c.slug ?? '', parentSlug: c.parentSlug ?? '', sortOrder: c.sortOrder ?? 0, description: c.description ?? '', imageUrl: c.imageUrl ?? '', active: c.active !== false }));
  });

export const adminSaveCategory = signedInFn({ method: 'POST', description: 'Creates or renames a category or subcategory' })
  .validator(z.object({ id: z.string().optional(), name: z.string().min(2).max(80), parentSlug: z.string().default(''), description: z.string().max(1000).default(''), imageUrl: z.string().url().or(z.literal('')).default(''), active: z.boolean().default(true), sortOrder: z.number().int().default(999) }))
  .handler(async ({ data, context }) => {
    await requirePerm(context.user, 'categories');
    const { id: cid, ...rest } = data;
    const record = { ...rest, imageUrl: rest.imageUrl || null };
    if (cid) await zite.categories.update({ id: cid, record });
    else await zite.categories.create({ record: { ...record, slug: (data.parentSlug ? data.parentSlug + '-' : '') + slugify(data.name) } });
    await logActivity(context.user, cid ? 'Updated category' : 'Created category', data.name);
  });

export const adminDeleteCategory = signedInFn({ method: 'POST', description: 'Deletes a category and its subcategories' })
  .validator(id).handler(async ({ data, context }) => {
    await requirePerm(context.user, 'categories');
    const c = await zite.categories.findOne({ id: data.id });
    if (!c) return;
    const subs = await zite.categories.findAll({ filters: { parentSlug: c.slug ?? '__' }, limit: 200 });
    await Promise.all([...subs.records, c].map(x => zite.categories.delete({ id: x.id })));
    await logActivity(context.user, 'Deleted category', c.name ?? '');
  });

export const adminReorderCategories = signedInFn({ method: 'POST', description: 'Saves a new category order' })
  .validator(z.object({ ids: z.array(z.string()).max(200) }))
  .handler(async ({ data, context }) => {
    await requirePerm(context.user, 'categories');
    await Promise.all(data.ids.map((cid, i) => zite.categories.update({ id: cid, record: { sortOrder: i } })));
  });

// ---------- orders ----------
export const adminListOrders = signedInFn({ method: 'GET', description: 'Orders for the owner order desk' })
  .handler(async ({ context }) => {
    await requirePerm(context.user, 'orders');
    const { records } = await zite.orders.findAll({ limit: 2000, sort: [{ field: 'created', direction: 'desc' }] });
    return records.map(orderView).map(({ items, history, ...o }) => ({ ...o, itemCount: items.reduce((s, i) => s + i.quantity, 0) }));
  });

export const adminGetOrder = signedInFn({ method: 'GET', description: 'Full order detail for staff' })
  .validator(z.object({ orderNumber: z.string() }))
  .handler(async ({ data, context }) => {
    await requirePerm(context.user, 'orders');
    const o = await zite.orders.findOne({ filters: { orderNumber: data.orderNumber } });
    return o ? orderView(o) : null;
  });

export const adminUpdateOrder = signedInFn({ method: 'POST', description: 'Changes an order status or tracking reference and tells the customer' })
  .validator(z.object({ orderNumber: z.string(), status: z.enum(ORDER_STATUSES), trackingReference: z.string().max(120).optional(), note: z.string().max(500).optional() }))
  .handler(async ({ data, context }) => {
    await requirePerm(context.user, 'orders');
    const o = await zite.orders.findOne({ filters: { orderNumber: data.orderNumber } });
    if (!o) throw new ZiteError('NOT_FOUND', 'Order not found');
    const wasClosed = ['Cancelled', 'Refunded'].includes(o.status ?? '');
    const closing = ['Cancelled', 'Refunded'].includes(data.status);
    if (closing && !wasClosed) await adjustStock(parseJson<OrderItem[]>(o.items, []), 1);
    if (!closing && wasClosed) await adjustStock(parseJson<OrderItem[]>(o.items, []), -1);
    const history = parseJson<HistoryEntry[]>(o.history, []);
    if (data.status !== o.status) history.push({ status: data.status, at: new Date().toISOString(), note: data.note });
    await zite.orders.update({ id: o.id, record: {
      status: data.status, trackingReference: data.trackingReference ?? o.trackingReference ?? '', history: JSON.stringify(history),
      ...(data.status === 'Refunded' ? { paymentStatus: 'Refunded' } : {}),
    } });
    if (data.status !== o.status) await notifyCustomer(o.customer, `Order ${data.status}`, `Order ${o.orderNumber} is now ${data.status}.${data.note ? ' ' + data.note : ''}`, `/account/orders/${o.orderNumber}`);
    await logActivity(context.user, `Order → ${data.status}`, o.orderNumber ?? '', data.note ?? '');
  });

export const adminVerifyPayment = signedInFn({ method: 'POST', description: 'Verifies or rejects the payment submitted for an order' })
  .validator(z.object({ orderNumber: z.string(), approve: z.boolean(), note: z.string().max(500).optional() }))
  .handler(async ({ data, context }) => {
    await requirePerm(context.user, 'payments');
    const o = await zite.orders.findOne({ filters: { orderNumber: data.orderNumber } });
    if (!o) throw new ZiteError('NOT_FOUND', 'Order not found');
    const history = parseJson<HistoryEntry[]>(o.history, []);
    const status = data.approve ? 'Payment Verified' : 'Pending';
    history.push({ status: data.approve ? 'Payment Verified' : 'Payment Rejected', at: new Date().toISOString(), note: data.note });
    await zite.orders.update({ id: o.id, record: { paymentStatus: data.approve ? 'Verified' : 'Rejected', status, history: JSON.stringify(history) } });
    await notifyCustomer(o.customer, data.approve ? 'Payment verified' : 'Payment not verified',
      data.approve ? `Payment for ${o.orderNumber} is verified.` : `We could not verify payment for ${o.orderNumber}. ${data.note ?? 'Please resubmit your payment details.'}`, `/account/orders/${o.orderNumber}`);
    await logActivity(context.user, data.approve ? 'Verified payment' : 'Rejected payment', o.orderNumber ?? '', data.note ?? '');
  });

// ---------- customers & roles ----------
export const adminListUsers = signedInFn({ method: 'GET', description: 'Customers and staff with order totals' })
  .handler(async ({ context }) => {
    const a = await getAccess(context.user);
    if (!a.permissions.includes('customers') && !a.permissions.includes('roles')) throw new ZiteError('FORBIDDEN', 'No permission');
    const { rows } = await zite.sql({ query: `SELECT p."id", p."email", p."fullName", p."phone", p."role", p."status", p."joined", p."lastSeen",
      COUNT(o."id")::int AS orders, COALESCE(SUM(o."total") FILTER (WHERE o."status" NOT IN ('Cancelled','Refunded')),0)::float AS spent
      FROM "CustomerProfiles" p LEFT JOIN "Orders" o ON lower(o."customerEmail") = lower(p."email")
      GROUP BY p."id" ORDER BY p."joined" DESC LIMIT 2000` });
    return rows.map(r => ({ id: String(r.id), email: String(r.email ?? ''), fullName: String(r.fullName ?? ''), phone: String(r.phone ?? ''), role: String(r.role ?? 'Customer'),
      status: String(r.status ?? 'Active'), joined: String(r.joined ?? ''), lastSeen: r.lastSeen ? String(r.lastSeen) : '', orders: Number(r.orders), spent: Number(r.spent),
      superOwner: SUPER_OWNER_EMAILS.includes(String(r.email ?? '').toLowerCase()) }));
  });

export const adminSetUserRole = signedInFn({ method: 'POST', description: 'Changes the role of a user' })
  .validator(z.object({ profileId: z.string(), role: z.string().min(2).max(60) }))
  .handler(async ({ data, context }) => {
    const a = await requirePerm(context.user, 'roles');
    const p = await zite.customerProfiles.findOne({ id: data.profileId });
    if (!p) throw new ZiteError('NOT_FOUND', 'User not found');
    if (SUPER_OWNER_EMAILS.includes((p.email ?? '').toLowerCase())) throw new ZiteError('FORBIDDEN', 'Initial super owners cannot be changed.');
    if (data.role === 'Super Owner' && !a.isSuper) throw new ZiteError('FORBIDDEN', 'Only a super owner can grant Super Owner.');
    if (p.role === 'Super Owner' && !a.isSuper) throw new ZiteError('FORBIDDEN', 'Only a super owner can change another super owner.');
    const role = await zite.roles.findOne({ filters: { name: data.role } });
    if (!role) throw new ZiteError('BAD_REQUEST', 'Unknown role');
    await zite.customerProfiles.update({ id: p.id, record: { role: data.role } });
    await logActivity(context.user, 'Changed role', p.email ?? '', `${p.role ?? 'Customer'} → ${data.role}`);
  });

export const adminSetUserStatus = signedInFn({ method: 'POST', description: 'Suspends or reactivates a user' })
  .validator(z.object({ profileId: z.string(), status: z.enum(['Active', 'Suspended']) }))
  .handler(async ({ data, context }) => {
    const a = await requirePerm(context.user, 'customers');
    const p = await zite.customerProfiles.findOne({ id: data.profileId });
    if (!p) throw new ZiteError('NOT_FOUND', 'User not found');
    if (SUPER_OWNER_EMAILS.includes((p.email ?? '').toLowerCase())) throw new ZiteError('FORBIDDEN', 'Initial super owners cannot be suspended.');
    if (p.role && p.role !== 'Customer' && !a.permissions.includes('roles')) throw new ZiteError('FORBIDDEN', 'Only role managers can suspend staff.');
    await zite.customerProfiles.update({ id: p.id, record: { status: data.status } });
    await logActivity(context.user, data.status === 'Suspended' ? 'Suspended user' : 'Reactivated user', p.email ?? '');
  });

export const adminListRoles = signedInFn({ method: 'GET', description: 'Roles and their permissions' })
  .handler(async ({ context }) => {
    const a = await getAccess(context.user);
    if (!a.permissions.length) throw new ZiteError('FORBIDDEN', 'No permission');
    const { records } = await zite.roles.findAll({ limit: 100 });
    return records.map(r => ({ id: r.id, name: r.name ?? '', description: r.description ?? '', system: !!r.system, permissions: parseJson<string[]>(r.permissions, []) }));
  });

export const adminSaveRole = signedInFn({ method: 'POST', description: 'Creates or edits a role and its permissions' })
  .validator(z.object({ id: z.string().optional(), name: z.string().min(2).max(60), description: z.string().max(300).default(''), permissions: z.array(z.enum(PERMISSIONS)) }))
  .handler(async ({ data, context }) => {
    await requirePerm(context.user, 'roles');
    if (data.id) {
      const r = await zite.roles.findOne({ id: data.id });
      if (!r) throw new ZiteError('NOT_FOUND', 'Role not found');
      if (['Super Owner', 'Customer'].includes(r.name ?? '')) throw new ZiteError('FORBIDDEN', `${r.name} is built in and cannot be edited.`);
      if (r.name !== data.name) {
        const users = await zite.customerProfiles.findAll({ filters: { role: r.name ?? '' }, limit: 2000 });
        await Promise.all(users.records.map(u => zite.customerProfiles.update({ id: u.id, record: { role: data.name } })));
      }
      await zite.roles.update({ id: data.id, record: { name: data.name, description: data.description, permissions: JSON.stringify(data.permissions) } });
    } else {
      if (await zite.roles.findOne({ filters: { name: data.name } })) throw new ZiteError('CONFLICT', 'A role with this name exists.');
      await zite.roles.create({ record: { name: data.name, description: data.description, permissions: JSON.stringify(data.permissions), system: false } });
    }
    await logActivity(context.user, data.id ? 'Edited role' : 'Created role', data.name, data.permissions.join(', '));
  });

export const adminDeleteRole = signedInFn({ method: 'POST', description: 'Deletes a custom role that nobody holds' })
  .validator(id).handler(async ({ data, context }) => {
    await requirePerm(context.user, 'roles');
    const r = await zite.roles.findOne({ id: data.id });
    if (!r) return;
    if (r.system) throw new ZiteError('FORBIDDEN', 'Built-in roles cannot be deleted.');
    const holders = await zite.customerProfiles.findAll({ filters: { role: r.name ?? '' }, limit: 1 });
    if (holders.records.length) throw new ZiteError('CONFLICT', 'Move users off this role before deleting it.');
    await zite.roles.delete({ id: r.id });
    await logActivity(context.user, 'Deleted role', r.name ?? '');
  });

// ---------- payment methods, shipping, coupons ----------
const paymentSchema = z.object({ id: z.string().optional(), name: z.string().min(2).max(80), accountHolder: z.string().max(120).default(''), accountDetails: z.string().max(1000).default(''), instructions: z.string().max(3000).default(''), qrCodeUrl: z.string().url().or(z.literal('')).default(''), logoUrl: z.string().url().or(z.literal('')).default(''), enabled: z.boolean(), requiresProof: z.boolean(), isCashOnDelivery: z.boolean(), sortOrder: z.number().int().default(0) });
export const adminListPaymentMethods = signedInFn({ method: 'GET', description: 'All configured payment methods' })
  .handler(async ({ context }) => {
    await requirePerm(context.user, 'payments');
    const { records } = await zite.paymentMethods.findAll({ limit: 50, sort: [{ field: 'sortOrder', direction: 'asc' }] });
    return records.map(m => ({ id: m.id, name: m.name ?? '', accountHolder: m.accountHolder ?? '', accountDetails: m.accountDetails ?? '', instructions: m.instructions ?? '', qrCodeUrl: m.qrCodeUrl ?? '', logoUrl: m.logoUrl ?? '', enabled: !!m.enabled, requiresProof: !!m.requiresProof, isCashOnDelivery: !!m.isCashOnDelivery, sortOrder: m.sortOrder ?? 0 }));
  });
export const adminSavePaymentMethod = signedInFn({ method: 'POST', description: 'Creates or updates a payment method' })
  .validator(paymentSchema).handler(async ({ data, context }) => {
    await requirePerm(context.user, 'payments');
    const { id: mid, ...rest } = data;
    const record = { ...rest, qrCodeUrl: rest.qrCodeUrl || null, logoUrl: rest.logoUrl || null };
    if (mid) await zite.paymentMethods.update({ id: mid, record }); else await zite.paymentMethods.create({ record });
    await logActivity(context.user, mid ? 'Updated payment method' : 'Added payment method', data.name, data.enabled ? 'enabled' : 'disabled');
  });
export const adminDeletePaymentMethod = signedInFn({ method: 'POST', description: 'Removes a payment method' })
  .validator(id).handler(async ({ data, context }) => {
    await requirePerm(context.user, 'payments');
    await zite.paymentMethods.delete({ id: data.id });
    await logActivity(context.user, 'Deleted payment method', data.id);
  });

const zoneSchema = z.object({ id: z.string().optional(), name: z.string().min(2).max(80), type: z.enum(['Local', 'Nationwide', 'International']), charge: z.number().min(0), freeThreshold: z.number().min(0).default(0), estimatedTime: z.string().max(80).default(''), instructions: z.string().max(1000).default(''), active: z.boolean() });
export const adminListZones = signedInFn({ method: 'GET', description: 'Shipping zones' })
  .handler(async ({ context }) => {
    await requirePerm(context.user, 'shipping');
    const { records } = await zite.shippingZones.findAll({ limit: 100 });
    return records.map(z => ({ id: z.id, name: z.name ?? '', type: (z.type ?? 'Nationwide') as 'Local' | 'Nationwide' | 'International', charge: z.charge ?? 0, freeThreshold: z.freeThreshold ?? 0, estimatedTime: z.estimatedTime ?? '', instructions: z.instructions ?? '', active: !!z.active }));
  });
export const adminSaveZone = signedInFn({ method: 'POST', description: 'Creates or updates a shipping zone' })
  .validator(zoneSchema).handler(async ({ data, context }) => {
    await requirePerm(context.user, 'shipping');
    const { id: zid, ...record } = data;
    if (zid) await zite.shippingZones.update({ id: zid, record }); else await zite.shippingZones.create({ record });
    await logActivity(context.user, zid ? 'Updated shipping zone' : 'Added shipping zone', data.name);
  });
export const adminDeleteZone = signedInFn({ method: 'POST', description: 'Removes a shipping zone' })
  .validator(id).handler(async ({ data, context }) => {
    await requirePerm(context.user, 'shipping');
    await zite.shippingZones.delete({ id: data.id });
    await logActivity(context.user, 'Deleted shipping zone', data.id);
  });

const couponSchema = z.object({ id: z.string().optional(), code: z.string().min(3).max(40), type: z.enum(['Percentage', 'Fixed']), value: z.number().min(0), minOrder: z.number().min(0).default(0), starts: z.string().nullable().default(null), expires: z.string().nullable().default(null), usageLimit: z.number().int().min(0).default(0), categorySlug: z.string().default(''), productIds: z.array(z.string()).default([]), active: z.boolean() });
export const adminListCoupons = signedInFn({ method: 'GET', description: 'Coupon codes and usage' })
  .handler(async ({ context }) => {
    await requirePerm(context.user, 'coupons');
    const { records } = await zite.coupons.findAll({ limit: 500 });
    return records.map(c => ({ id: c.id, code: c.code ?? '', type: (c.type ?? 'Percentage') as 'Percentage' | 'Fixed', value: c.value ?? 0, minOrder: c.minOrder ?? 0, starts: c.starts ?? null, expires: c.expires ?? null, usageLimit: c.usageLimit ?? 0, usedCount: c.usedCount ?? 0, categorySlug: c.categorySlug ?? '', productIds: parseJson<string[]>(c.productIds, []), active: !!c.active }));
  });
export const adminSaveCoupon = signedInFn({ method: 'POST', description: 'Creates or updates a coupon' })
  .validator(couponSchema).handler(async ({ data, context }) => {
    await requirePerm(context.user, 'coupons');
    const { id: cid, productIds, ...rest } = data;
    const record = { ...rest, code: rest.code.toUpperCase().replace(/\s/g, ''), productIds: JSON.stringify(productIds) };
    const clash = await zite.coupons.findOne({ filters: { code: record.code } });
    if (clash && clash.id !== cid) throw new ZiteError('CONFLICT', 'That code already exists.');
    if (cid) await zite.coupons.update({ id: cid, record }); else await zite.coupons.create({ record: { ...record, usedCount: 0 } });
    await logActivity(context.user, cid ? 'Updated coupon' : 'Created coupon', record.code);
  });
export const adminDeleteCoupon = signedInFn({ method: 'POST', description: 'Deletes a coupon' })
  .validator(id).handler(async ({ data, context }) => {
    await requirePerm(context.user, 'coupons');
    await zite.coupons.delete({ id: data.id });
    await logActivity(context.user, 'Deleted coupon', data.id);
  });

// ---------- reviews & support ----------
export const adminListReviews = signedInFn({ method: 'GET', description: 'All reviews for moderation' })
  .handler(async ({ context }) => {
    await requirePerm(context.user, 'reviews');
    const { rows } = await zite.sql({ query: `SELECT r."id", r."title", r."body", r."rating", r."status", r."verifiedPurchase", r."adminReply", r."customerName", r."created", p."name" AS product
      FROM "Reviews" r LEFT JOIN "Products" p ON p."id"::text = r."productId" ORDER BY r."created" DESC LIMIT 1000` });
    return rows.map(r => ({ id: String(r.id), title: String(r.title ?? ''), body: String(r.body ?? ''), rating: Number(r.rating ?? 0), status: String(r.status ?? 'Pending'), verified: !!r.verifiedPurchase, reply: String(r.adminReply ?? ''), name: String(r.customerName ?? ''), created: String(r.created ?? ''), product: String(r.product ?? 'Deleted product') }));
  });
export const adminModerateReview = signedInFn({ method: 'POST', description: 'Approves, rejects, hides or replies to a review' })
  .validator(z.object({ id: z.string(), status: z.enum(['Pending', 'Approved', 'Rejected', 'Hidden']).optional(), reply: z.string().max(2000).optional(), remove: z.boolean().optional() }))
  .handler(async ({ data, context }) => {
    await requirePerm(context.user, 'reviews');
    if (data.remove) { await zite.reviews.delete({ id: data.id }); await logActivity(context.user, 'Deleted review', data.id); return; }
    await zite.reviews.update({ id: data.id, record: { ...(data.status ? { status: data.status } : {}), ...(data.reply !== undefined ? { adminReply: data.reply } : {}) } });
    await logActivity(context.user, data.status ? `Review ${data.status}` : 'Replied to review', data.id);
  });

type Reply = { from: string; staff: boolean; message: string; at: string };
export const adminListTickets = signedInFn({ method: 'GET', description: 'Support tickets and contact messages' })
  .handler(async ({ context }) => {
    await requirePerm(context.user, 'support');
    const { records } = await zite.supportTickets.findAll({ limit: 1000, sort: [{ field: 'created', direction: 'desc' }] });
    return records.map(t => ({ id: t.id, subject: t.subject ?? '', name: t.name ?? '', email: t.email ?? '', orderNumber: t.orderNumber ?? '', category: t.category ?? 'General', message: t.message ?? '', status: t.status ?? 'Open', priority: t.priority ?? 'Normal', replies: parseJson<Reply[]>(t.replies, []), created: t.created ?? '' }));
  });
export const adminUpdateTicket = signedInFn({ method: 'POST', description: 'Replies to a ticket or changes its status and priority' })
  .validator(z.object({ id: z.string(), status: z.enum(['Open', 'In Progress', 'Resolved', 'Closed']).optional(), priority: z.enum(['Low', 'Normal', 'High', 'Urgent']).optional(), reply: z.string().max(4000).optional() }))
  .handler(async ({ data, context }) => {
    await requirePerm(context.user, 'support');
    const t = await zite.supportTickets.findOne({ id: data.id });
    if (!t) throw new ZiteError('NOT_FOUND', 'Ticket not found');
    const replies = parseJson<Reply[]>(t.replies, []);
    if (data.reply) replies.push({ from: 'COSMATICS PREMIUM Support', staff: true, message: data.reply, at: new Date().toISOString() });
    await zite.supportTickets.update({ id: t.id, record: { replies: JSON.stringify(replies), ...(data.status ? { status: data.status } : data.reply ? { status: 'In Progress' } : {}), ...(data.priority ? { priority: data.priority } : {}) } });
    if (data.reply) await notifyCustomer(t.customer, 'Support replied', `New reply on "${t.subject}"`, '/account/support');
    await logActivity(context.user, data.reply ? 'Replied to ticket' : 'Updated ticket', t.subject ?? '');
  });

// ---------- settings, logs, backup ----------
export const adminGetSettings = signedInFn({ method: 'GET', description: 'All website settings' })
  .handler(async ({ context }) => { await requirePerm(context.user, 'settings'); return getSettings(); });

export const adminSaveSettings = signedInFn({ method: 'POST', description: 'Saves website settings, which update the live store' })
  .validator(z.object({ settings: z.record(z.string(), z.unknown()) }))
  .handler(async ({ data, context }) => {
    await requirePerm(context.user, 'settings');
    const merged = mergeSettings(data.settings);
    await zite.siteSettings.bulkCreate({ records: [{ key: 'site', value: JSON.stringify(merged) }], matchOn: ['key'] });
    await logActivity(context.user, 'Updated settings', 'Website settings');
  });

export const adminListActivity = signedInFn({ method: 'GET', description: 'Admin activity log' })
  .handler(async ({ context }) => {
    await requirePerm(context.user, 'activity');
    const { records } = await zite.activityLogs.findAll({ limit: 1000, sort: [{ field: 'created', direction: 'desc' }] });
    return records.map(l => ({ id: l.id, action: l.action ?? '', actor: l.actorEmail ?? '', entity: l.entity ?? '', details: l.details ?? '', created: l.created ?? '' }));
  });

export const adminExportBackup = signedInFn({ method: 'GET', description: 'Exports store data as a JSON backup' })
  .handler(async ({ context }) => {
    await requirePerm(context.user, 'settings');
    const [products, categories, orders, coupons, zones, methods, roles, settings] = await Promise.all([
      zite.products.findAll({ limit: 2000 }), zite.categories.findAll({ limit: 2000 }), zite.orders.findAll({ limit: 2000 }),
      zite.coupons.findAll({ limit: 2000 }), zite.shippingZones.findAll({ limit: 500 }), zite.paymentMethods.findAll({ limit: 100 }),
      zite.roles.findAll({ limit: 100 }), getSettings(),
    ]);
    await logActivity(context.user, 'Exported backup', 'All store data');
    return { exportedAt: new Date().toISOString(), settings, products: products.records, categories: categories.records, orders: orders.records, coupons: coupons.records, shippingZones: zones.records, paymentMethods: methods.records, roles: roles.records };
  });
