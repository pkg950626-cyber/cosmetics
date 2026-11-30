import { zite } from 'zitejs/db';
import { ZiteError, type User } from 'zitejs/start';
import { mergeSettings, parseJson, PERMISSIONS, type Permission, type Variant } from './shared';

export const SUPER_OWNER_EMAILS = ['pkg950626@gmail.com', 'sudais7881@gmail.com'];

export async function getSettings() {
  const row = await zite.siteSettings.findOne({ filters: { key: 'site' } });
  return mergeSettings(parseJson(row?.value, {}));
}

type ProductRow = Awaited<ReturnType<typeof zite.products.findOne>> & {};

export function effectivePrice(p: { regularPrice?: number; salePrice?: number; saleStarts?: string; saleEnds?: string }) {
  const now = Date.now();
  const onSale = !!p.salePrice && p.salePrice > 0 && p.salePrice < (p.regularPrice ?? 0)
    && (!p.saleStarts || Date.parse(p.saleStarts) <= now) && (!p.saleEnds || Date.parse(p.saleEnds) >= now);
  return { price: onSale ? p.salePrice! : p.regularPrice ?? 0, compareAt: onSale ? p.regularPrice ?? 0 : null };
}

export function productStock(p: { stock?: number; variants?: string }) {
  const variants = parseJson<Variant[]>(p.variants, []);
  return variants.length ? variants.reduce((s, v) => s + (Number(v.stock) || 0), 0) : p.stock ?? 0;
}

export function toCard(p: ProductRow) {
  const { price, compareAt } = effectivePrice(p);
  const stock = productStock(p);
  return {
    id: p.id, slug: p.slug ?? p.id, name: p.name ?? '', subtitle: p.subtitle ?? '', brand: p.brand ?? '',
    image: parseJson<string[]>(p.images, [])[0] ?? '', categorySlug: p.categorySlug ?? '',
    price, compareAt, discount: compareAt ? Math.round((1 - price / compareAt) * 100) : 0,
    stock, inStock: stock > 0, hasVariants: parseJson<Variant[]>(p.variants, []).length > 0,
    newArrival: !!p.newArrival, bestSeller: !!p.bestSeller,
  };
}
export type ProductCard = ReturnType<typeof toCard>;

export async function ensureProfile(user: User) {
  const email = user.email.toLowerCase();
  let profile = await zite.customerProfiles.findOne({ filters: { user: user.id } });
  const superOwner = SUPER_OWNER_EMAILS.includes(email);
  if (!profile) {
    profile = await zite.customerProfiles.create({
      record: { email, user: user.id, fullName: user.name ?? '', role: superOwner ? 'Super Owner' : 'Customer', status: 'Active', lastSeen: new Date().toISOString() },
    });
  } else if (superOwner && profile.role !== 'Super Owner') {
    await zite.customerProfiles.update({ id: profile.id, record: { role: 'Super Owner' } });
    profile = { ...profile, role: 'Super Owner' };
  }
  return profile;
}

export async function getAccess(user: User) {
  const profile = await ensureProfile(user);
  const isSuper = SUPER_OWNER_EMAILS.includes(user.email.toLowerCase());
  if (profile.status === 'Suspended' && !isSuper) return { profile, isSuper, suspended: true, permissions: [] as Permission[] };
  let permissions: Permission[] = [];
  if (isSuper) permissions = [...PERMISSIONS];
  else if (profile.role && profile.role !== 'Customer') {
    const role = await zite.roles.findOne({ filters: { name: profile.role } });
    permissions = parseJson<Permission[]>(role?.permissions, []).filter(p => PERMISSIONS.includes(p));
  }
  return { profile, isSuper, suspended: false, permissions };
}

export async function requirePerm(user: User, perm: Permission) {
  const access = await getAccess(user);
  if (!access.permissions.includes(perm)) throw new ZiteError('FORBIDDEN', 'You do not have permission for this action');
  return access;
}

export async function requireActive(user: User) {
  const access = await getAccess(user);
  if (access.suspended) throw new ZiteError('FORBIDDEN', 'Your account is suspended. Please contact support.');
  return access;
}

export async function logActivity(user: User, action: string, entity: string, details = '') {
  await zite.activityLogs.create({ record: { action, actorEmail: user.email, entity, details: details.slice(0, 2000) } });
}

export async function notifyStaff(title: string, message: string, link: string) {
  await zite.notifications.create({ record: { title, message, link, forStaff: true, read: false } });
}

export async function notifyCustomer(userId: string | string[] | undefined, title: string, message: string, link: string) {
  const id = [userId ?? []].flat()[0];
  if (id) await zite.notifications.create({ record: { title, message, link, recipient: id, forStaff: false, read: false } });
}
