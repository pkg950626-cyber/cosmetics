import { zite, type ProductsRecordType } from 'zitejs/db';
import { ZiteError } from 'zitejs/start';
import { effectivePrice, getSettings } from './core.server';
import { parseJson, type CartItem, type HistoryEntry, type OrderItem, type Variant } from './shared';

/** Prices a cart from the database: never trusts prices sent by the browser. */
export async function quote(items: CartItem[], couponCode: string | undefined, zoneId: string | undefined) {
  const settings = await getSettings();
  const ids = [...new Set(items.map(i => i.productId))];
  const { records } = ids.length
    ? await zite.products.findAll({ filters: { id: { in: ids } } as any, limit: 200 })
    : { records: [] as ProductsRecordType[] };
  const byId = new Map(records.map(r => [r.id, r]));
  const problems: string[] = [];
  const lines: (OrderItem & { categorySlug: string; available: number })[] = [];
  for (const item of items) {
    const p = byId.get(item.productId);
    if (!p || p.active === false) { problems.push('A product in your bag is no longer available.'); continue; }
    const variants = parseJson<Variant[]>(p.variants, []);
    const variant = item.variantId ? variants.find(v => v.id === item.variantId) : undefined;
    if (variants.length && !variant) { problems.push(`Please choose an option for ${p.name}.`); continue; }
    const base = effectivePrice(p).price;
    const price = variant?.price ? Number(variant.price) : base;
    const available = variant ? Number(variant.stock) || 0 : p.stock ?? 0;
    if (item.quantity > available) problems.push(`Only ${available} left of ${p.name}${variant ? ` (${variant.name})` : ''}.`);
    lines.push({
      productId: p.id, variantId: variant?.id, name: p.name ?? '', variantName: variant?.name, slug: p.slug ?? p.id,
      image: parseJson<string[]>(p.images, [])[0], price, quantity: item.quantity, categorySlug: p.categorySlug ?? '', available,
    });
  }
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);

  let discount = 0; let couponError = ''; let couponId: string | undefined;
  if (couponCode?.trim()) {
    const c = await zite.coupons.findOne({ filters: { code: couponCode.trim().toUpperCase() } });
    const now = Date.now();
    if (!c || !c.active) couponError = 'This code is not valid.';
    else if (c.starts && Date.parse(c.starts) > now) couponError = 'This code is not active yet.';
    else if (c.expires && Date.parse(c.expires) < now) couponError = 'This code has expired.';
    else if (c.usageLimit && (c.usedCount ?? 0) >= c.usageLimit) couponError = 'This code has reached its usage limit.';
    else {
      const productIds = parseJson<string[]>(c.productIds, []);
      const eligible = lines.filter(l => (!c.categorySlug || l.categorySlug === c.categorySlug) && (!productIds.length || productIds.includes(l.productId)));
      const base = eligible.reduce((s, l) => s + l.price * l.quantity, 0);
      if (!base) couponError = 'This code does not apply to items in your bag.';
      else if (c.minOrder && subtotal < c.minOrder) couponError = `Spend at least ${c.minOrder} to use this code.`;
      else {
        discount = c.type === 'Fixed' ? Math.min(c.value ?? 0, base) : Math.round(base * (c.value ?? 0)) / 100;
        couponId = c.id;
      }
    }
  }

  let shipping = 0; let zoneName = '';
  if (zoneId) {
    const z = await zite.shippingZones.findOne({ id: zoneId });
    if (!z || !z.active) problems.push('Please choose a delivery zone.');
    else {
      zoneName = z.name ?? '';
      const free = (z.freeThreshold || settings.store.freeShippingThreshold) || 0;
      shipping = free && subtotal - discount >= free ? 0 : z.charge ?? 0;
    }
  }
  const tax = Math.round((subtotal - discount) * (settings.store.taxPercent || 0)) / 100;
  const total = Math.max(0, subtotal - discount + shipping + tax);
  if (settings.store.minOrder && subtotal < settings.store.minOrder) problems.push(`The minimum order is ${settings.general.currencySymbol} ${settings.store.minOrder}.`);
  return { lines, subtotal, discount, couponError, couponId, shipping, zoneName, tax, total, problems, settings };
}

export async function adjustStock(lines: { productId: string; variantId?: string; quantity: number }[], direction: -1 | 1) {
  for (const l of lines) {
    const p = await zite.products.findOne({ id: l.productId });
    if (!p) continue;
    if (l.variantId) {
      const variants = parseJson<Variant[]>(p.variants, []);
      const v = variants.find(x => x.id === l.variantId);
      if (!v) continue;
      const next = (Number(v.stock) || 0) + direction * l.quantity;
      if (next < 0) throw new ZiteError('CONFLICT', `${p.name} just sold out. Please update your bag.`);
      v.stock = next;
      await zite.products.update({ id: p.id, record: { variants: JSON.stringify(variants), soldCount: Math.max(0, (p.soldCount ?? 0) - direction * l.quantity) } });
    } else {
      const next = (p.stock ?? 0) + direction * l.quantity;
      if (next < 0) throw new ZiteError('CONFLICT', `${p.name} just sold out. Please update your bag.`);
      await zite.products.update({ id: p.id, record: { stock: next, soldCount: Math.max(0, (p.soldCount ?? 0) - direction * l.quantity) } });
    }
  }
}

export function orderView(o: NonNullable<Awaited<ReturnType<typeof zite.orders.findOne>>>) {
  return {
    id: o.id, orderNumber: o.orderNumber ?? '', status: o.status ?? 'Pending', paymentStatus: o.paymentStatus ?? '', paymentMethod: o.paymentMethod ?? '',
    paymentReference: o.paymentReference ?? '', paymentProofUrl: o.paymentProofUrl ?? '', customerName: o.customerName ?? '', customerEmail: o.customerEmail ?? '',
    phone: o.phone ?? '', address: o.address ?? '', city: o.city ?? '', shippingZone: o.shippingZone ?? '', notes: o.notes ?? '',
    items: parseJson<OrderItem[]>(o.items, []), subtotal: o.subtotal ?? 0, discount: o.discount ?? 0, shipping: o.shipping ?? 0, tax: o.tax ?? 0, total: o.total ?? 0,
    couponCode: o.couponCode ?? '', trackingReference: o.trackingReference ?? '', history: parseJson<HistoryEntry[]>(o.history, []), created: o.created ?? '',
  };
}
export type OrderView = ReturnType<typeof orderView>;
