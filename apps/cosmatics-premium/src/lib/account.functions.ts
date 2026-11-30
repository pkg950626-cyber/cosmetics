import { z } from 'zod';
import { publicFn, signedInFn, ZiteError } from 'zitejs/start';
import { zite } from 'zitejs/db';
import { getAccess, requireActive, ensureProfile, notifyStaff, notifyCustomer } from './core.server';
import { quote, adjustStock, orderView } from './orders.server';
export type { OrderView } from './orders.server';
import { parseJson, type Address, type HistoryEntry, type OrderItem } from './shared';

const cartSchema = z.array(z.object({ productId: z.string(), variantId: z.string().optional(), quantity: z.number().int().min(1).max(50) })).max(50);

export const getMe = publicFn({ method: 'GET', description: 'The signed-in customer profile, wishlist and staff permissions' })
  .handler(async ({ context }) => {
    if (!context.user) return null;
    const a = await getAccess(context.user);
    await zite.customerProfiles.update({ id: a.profile.id, record: { lastSeen: new Date().toISOString() } });
    return {
      email: context.user.email, fullName: a.profile.fullName || context.user.name || '', phone: a.profile.phone ?? '',
      role: a.profile.role ?? 'Customer', suspended: a.suspended, permissions: a.permissions, isSuper: a.isSuper,
      wishlist: parseJson<string[]>(a.profile.wishlist, []), addresses: parseJson<Address[]>(a.profile.addresses, []),
      preferences: parseJson<Record<string, boolean>>(a.profile.preferences, { orderUpdates: true, promotions: false }),
      joined: a.profile.joined ?? '',
    };
  });

export const updateMyProfile = signedInFn({ method: 'POST', description: 'Updates the customer name, phone and preferences' })
  .validator(z.object({ fullName: z.string().min(2).max(100), phone: z.string().max(30), preferences: z.record(z.string(), z.boolean()).optional() }))
  .handler(async ({ data, context }) => {
    const { profile } = await requireActive(context.user);
    await zite.customerProfiles.update({ id: profile.id, record: { fullName: data.fullName, phone: data.phone, ...(data.preferences ? { preferences: JSON.stringify(data.preferences) } : {}) } });
  });

export const saveAddresses = signedInFn({ method: 'POST', description: 'Saves the customer address book' })
  .validator(z.object({ addresses: z.array(z.object({ id: z.string(), label: z.string().max(40), fullName: z.string().max(100), phone: z.string().max(30), address: z.string().max(300), city: z.string().max(80) })).max(10) }))
  .handler(async ({ data, context }) => {
    const { profile } = await requireActive(context.user);
    await zite.customerProfiles.update({ id: profile.id, record: { addresses: JSON.stringify(data.addresses) } });
  });

export const toggleWishlist = signedInFn({ method: 'POST', description: 'Adds or removes a product from the wishlist' })
  .validator(z.object({ productId: z.string() }))
  .handler(async ({ data, context }) => {
    const profile = await ensureProfile(context.user);
    const list = parseJson<string[]>(profile.wishlist, []);
    const next = list.includes(data.productId) ? list.filter(x => x !== data.productId) : [data.productId, ...list].slice(0, 100);
    await zite.customerProfiles.update({ id: profile.id, record: { wishlist: JSON.stringify(next) } });
    return next;
  });

export const quoteCart = publicFn({ method: 'POST', description: 'Prices the bag with live prices, stock, coupon, shipping and tax' })
  .validator(z.object({ items: cartSchema, coupon: z.string().max(40).optional(), zoneId: z.string().optional() }))
  .handler(async ({ data }) => {
    const q = await quote(data.items, data.coupon, data.zoneId);
    return { lines: q.lines, subtotal: q.subtotal, discount: q.discount, couponError: q.couponError, shipping: q.shipping, tax: q.tax, total: q.total, problems: q.problems };
  });

export const placeOrder = signedInFn({ method: 'POST', description: 'Creates an order after validating stock, prices and payment method' })
  .validator(z.object({
    items: cartSchema.min(1), coupon: z.string().max(40).optional(), zoneId: z.string(), paymentMethodId: z.string(),
    fullName: z.string().min(2).max(100), phone: z.string().min(7).max(30), address: z.string().min(5).max(400), city: z.string().min(2).max(80),
    notes: z.string().max(1000).optional(), paymentReference: z.string().max(120).optional(), paymentProofUrl: z.string().url().optional(),
  }))
  .handler(async ({ data, context }) => {
    await requireActive(context.user);
    const [q, method] = await Promise.all([quote(data.items, data.coupon, data.zoneId), zite.paymentMethods.findOne({ id: data.paymentMethodId })]);
    if (!method || !method.enabled) throw new ZiteError('BAD_REQUEST', 'Please choose an available payment method.');
    if (q.problems.length) throw new ZiteError('CONFLICT', q.problems[0]);
    if (q.couponError) throw new ZiteError('BAD_REQUEST', q.couponError);

    const done: typeof q.lines = [];
    try { for (const l of q.lines) { await adjustStock([l], -1); done.push(l); } }
    catch (e) { await adjustStock(done, 1); throw e; }

    const now = new Date();
    const orderNumber = `${q.settings.store.orderPrefix || 'CP'}${now.toISOString().slice(2, 10).replace(/-/g, '')}${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const submitted = !method.isCashOnDelivery && !!(data.paymentReference || data.paymentProofUrl);
    const status = submitted ? 'Payment Submitted' : 'Pending';
    const history: HistoryEntry[] = [{ status: 'Pending', at: now.toISOString(), note: 'Order placed' }];
    if (submitted) history.push({ status: 'Payment Submitted', at: now.toISOString(), note: 'Payment details submitted' });
    const items: OrderItem[] = q.lines.map(({ categorySlug, available, ...l }) => l);
    await zite.orders.create({ record: {
      orderNumber, customer: context.user.id, customerName: data.fullName, customerEmail: context.user.email, phone: data.phone,
      address: data.address, city: data.city, shippingZone: q.zoneName, items: JSON.stringify(items),
      subtotal: q.subtotal, discount: q.discount, shipping: q.shipping, tax: q.tax, total: q.total, couponCode: q.couponId ? data.coupon?.toUpperCase() : '',
      paymentMethod: method.name, paymentReference: data.paymentReference ?? '', paymentProofUrl: data.paymentProofUrl ?? null,
      paymentStatus: method.isCashOnDelivery ? 'Cash On Delivery' : submitted ? 'Submitted' : 'Unpaid', status,
      notes: data.notes ?? '', history: JSON.stringify(history),
    } });
    if (q.couponId) {
      const c = await zite.coupons.findOne({ id: q.couponId });
      await zite.coupons.update({ id: q.couponId, record: { usedCount: (c?.usedCount ?? 0) + 1 } });
    }
    await Promise.all([
      notifyStaff('New order', `${orderNumber} · ${data.fullName} · ${q.total}`, `/admin/orders/${orderNumber}`),
      notifyCustomer(context.user.id, 'Order received', `We received order ${orderNumber}.`, `/account/orders/${orderNumber}`),
    ]);
    return { orderNumber, total: q.total };
  });



export const listMyOrders = signedInFn({ method: 'GET', description: "The signed-in customer's orders" })
  .handler(async ({ context }) => {
    const { records } = await zite.orders.findAll({ filters: { customer: context.user.id }, limit: 200, sort: [{ field: 'created', direction: 'desc' }] });
    return records.map(orderView);
  });

async function ownOrder(orderNumber: string, userId: string) {
  const o = await zite.orders.findOne({ filters: { orderNumber } });
  if (!o || ![o.customer ?? []].flat().includes(userId)) throw new ZiteError('NOT_FOUND', 'Order not found');
  return o;
}

export const getMyOrder = signedInFn({ method: 'GET', description: 'One of the signed-in customer orders, with its payment instructions' })
  .validator(z.object({ orderNumber: z.string() }))
  .handler(async ({ data, context }) => {
    const o = await ownOrder(data.orderNumber, context.user.id);
    const m = await zite.paymentMethods.findOne({ filters: { name: o.paymentMethod ?? '' } });
    return { ...orderView(o), payment: m ? { name: m.name ?? '', accountHolder: m.accountHolder ?? '', accountDetails: m.accountDetails ?? '', instructions: m.instructions ?? '', qrCodeUrl: m.qrCodeUrl ?? '', requiresProof: !!m.requiresProof, isCod: !!m.isCashOnDelivery } : null };
  });

export const submitPaymentProof = signedInFn({ method: 'POST', description: 'Customer submits a transaction reference and proof for an order' })
  .validator(z.object({ orderNumber: z.string(), reference: z.string().min(3).max(120), proofUrl: z.string().url().optional() }))
  .handler(async ({ data, context }) => {
    const o = await ownOrder(data.orderNumber, context.user.id);
    if (!['Unpaid', 'Rejected'].includes(o.paymentStatus ?? '')) throw new ZiteError('BAD_REQUEST', 'Payment for this order is already submitted or not needed.');
    const history = parseJson<HistoryEntry[]>(o.history, []);
    history.push({ status: 'Payment Submitted', at: new Date().toISOString(), note: 'Customer submitted payment details' });
    await zite.orders.update({ id: o.id, record: { paymentReference: data.reference, paymentProofUrl: data.proofUrl ?? o.paymentProofUrl ?? null, paymentStatus: 'Submitted', status: 'Payment Submitted', history: JSON.stringify(history) } });
    await notifyStaff('Payment submitted', `${o.orderNumber} needs payment verification`, `/admin/orders/${o.orderNumber}`);
  });

export const cancelMyOrder = signedInFn({ method: 'POST', description: 'Customer cancels an order that has not been processed yet' })
  .validator(z.object({ orderNumber: z.string() }))
  .handler(async ({ data, context }) => {
    const o = await ownOrder(data.orderNumber, context.user.id);
    if (!['Pending', 'Payment Submitted'].includes(o.status ?? '')) throw new ZiteError('BAD_REQUEST', 'This order can no longer be cancelled online. Please contact support.');
    await adjustStock(parseJson<OrderItem[]>(o.items, []), 1);
    const history = parseJson<HistoryEntry[]>(o.history, []);
    history.push({ status: 'Cancelled', at: new Date().toISOString(), note: 'Cancelled by customer' });
    await zite.orders.update({ id: o.id, record: { status: 'Cancelled', history: JSON.stringify(history) } });
    await notifyStaff('Order cancelled', `${o.orderNumber} was cancelled by the customer`, `/admin/orders/${o.orderNumber}`);
  });

export const myNotifications = signedInFn({ method: 'GET', description: 'Notifications for the signed-in customer' })
  .handler(async ({ context }) => {
    const { records } = await zite.notifications.findAll({ filters: { recipient: context.user.id }, limit: 50, sort: [{ field: 'created', direction: 'desc' }] });
    return records.map(n => ({ id: n.id, title: n.title ?? '', message: n.message ?? '', link: n.link ?? '', read: !!n.read, created: n.created ?? '' }));
  });

export const markNotificationsRead = signedInFn({ method: 'POST', description: 'Marks all of the customer notifications as read' })
  .handler(async ({ context }) => {
    const { records } = await zite.notifications.findAll({ filters: { recipient: context.user.id, read: false }, limit: 100 });
    await Promise.all(records.map(n => zite.notifications.update({ id: n.id, record: { read: true } })));
  });

type Reply = { from: string; staff: boolean; message: string; at: string };
export const myTickets = signedInFn({ method: 'GET', description: 'Support requests the signed-in customer opened' })
  .handler(async ({ context }) => {
    const { records } = await zite.supportTickets.findAll({ filters: { customer: context.user.id }, limit: 100, sort: [{ field: 'created', direction: 'desc' }] });
    return records.map(t => ({ id: t.id, subject: t.subject ?? '', category: t.category ?? '', status: t.status ?? 'Open', orderNumber: t.orderNumber ?? '', message: t.message ?? '', replies: parseJson<Reply[]>(t.replies, []), created: t.created ?? '' }));
  });

export const createTicket = signedInFn({ method: 'POST', description: 'Customer opens a support request' })
  .validator(z.object({ subject: z.string().min(3).max(150), category: z.enum(['General', 'Order', 'Payment', 'Complaint', 'Product']), orderNumber: z.string().max(40).optional(), message: z.string().min(10).max(4000) }))
  .handler(async ({ data, context }) => {
    const { profile } = await requireActive(context.user);
    await zite.supportTickets.create({ record: { ...data, orderNumber: data.orderNumber ?? '', customer: context.user.id, name: profile.fullName || context.user.name || '', email: context.user.email, status: 'Open', priority: data.category === 'Complaint' ? 'High' : 'Normal', replies: '[]' } });
    await notifyStaff('New support request', data.subject, '/admin/support');
  });

export const replyMyTicket = signedInFn({ method: 'POST', description: 'Customer replies to their own support request' })
  .validator(z.object({ id: z.string(), message: z.string().min(1).max(4000) }))
  .handler(async ({ data, context }) => {
    const t = await zite.supportTickets.findOne({ id: data.id });
    if (!t || ![t.customer ?? []].flat().includes(context.user.id)) throw new ZiteError('NOT_FOUND', 'Request not found');
    const replies = parseJson<Reply[]>(t.replies, []);
    replies.push({ from: context.user.name || context.user.email, staff: false, message: data.message, at: new Date().toISOString() });
    await zite.supportTickets.update({ id: t.id, record: { replies: JSON.stringify(replies), status: t.status === 'Closed' || t.status === 'Resolved' ? 'Open' : t.status } });
  });

export const submitReview = signedInFn({ method: 'POST', description: 'Customer submits a product review for moderation' })
  .validator(z.object({ productId: z.string(), rating: z.number().int().min(1).max(5), title: z.string().min(2).max(120), body: z.string().min(10).max(3000) }))
  .handler(async ({ data, context }) => {
    const { profile } = await requireActive(context.user);
    const [existing, orders] = await Promise.all([
      zite.reviews.findOne({ filters: { productId: data.productId, customer: context.user.id } }),
      zite.orders.findAll({ filters: { customer: context.user.id, status: 'Delivered' }, limit: 200 }),
    ]);
    if (existing) throw new ZiteError('CONFLICT', 'You have already reviewed this product.');
    const verified = orders.records.some(o => parseJson<OrderItem[]>(o.items, []).some(i => i.productId === data.productId));
    await zite.reviews.create({ record: { ...data, customer: context.user.id, customerName: profile.fullName || context.user.name || 'Customer', status: 'Pending', verifiedPurchase: verified } });
    await notifyStaff('New review', `${data.rating}★ — ${data.title}`, '/admin/reviews');
  });
