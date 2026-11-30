// Client-safe types, defaults and helpers shared by pages and server code.

export const PERMISSIONS = [
  'dashboard', 'products', 'categories', 'orders', 'payments', 'customers',
  'roles', 'settings', 'support', 'reviews', 'coupons', 'shipping', 'activity',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ORDER_STATUSES = [
  'Pending', 'Payment Submitted', 'Payment Verified', 'Processing', 'Packed',
  'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled', 'Refunded',
] as const;

export type Variant = { id: string; name: string; shade?: string; color?: string; stock: number; price?: number | null };
export type CartItem = { productId: string; variantId?: string; quantity: number };
export type OrderItem = {
  productId: string; variantId?: string; name: string; variantName?: string;
  image?: string; price: number; quantity: number; slug?: string;
};
export type HistoryEntry = { status: string; at: string; note?: string };
export type Address = { id: string; label: string; fullName: string; phone: string; address: string; city: string };

export const DEFAULT_SETTINGS = {
  general: {
    siteName: 'COSMATICS PREMIUM', tagline: 'Luxury beauty, thoughtfully curated',
    description: 'Premium makeup, skincare, haircare and fragrance — curated for a refined beauty ritual.',
    logoUrl: '', faviconUrl: '', contactEmail: '', contactPhone: '', address: '',
    currency: 'PKR', currencySymbol: 'Rs', timezone: 'Asia/Karachi', language: 'English', country: 'Pakistan',
  },
  design: {
    accentHsl: '142 76% 36%', announcement: 'Complimentary gift wrapping on every order',
    heroEyebrow: 'The Signature Collection', heroTitle: 'Beauty, refined to its essence',
    heroSubtitle: 'Discover luxurious makeup, skincare and fragrance curated for your everyday ritual.',
    heroCta: 'Shop the collection', heroImage: '',
    sections: { categories: true, featured: true, newArrivals: true, bestSellers: true, trending: true, offers: true },
    footerText: 'Crafted for those who treat beauty as a ritual.',
  },
  content: {
    about: 'COSMATICS PREMIUM was founded on a simple belief: that beauty products should feel as considered as the people who use them.\n\nWe curate makeup, skincare, haircare and fragrance from trusted brands, and we check every product we sell for authenticity and quality.',
    contactIntro: 'Our beauty advisors are here to help with orders, products and recommendations.',
    faqs: [
      { q: 'Are your products authentic?', a: 'Yes. Every product is sourced from authorised suppliers.' },
      { q: 'How do I pay?', a: 'Choose any enabled payment method at checkout. For bank transfers and wallets, upload your payment proof and we verify it before processing.' },
      { q: 'How can I track my order?', a: 'Use the Track Order page with your order number and email, or view it from My Orders.' },
    ] as { q: string; a: string }[],
    policies: {
      shipping: 'Orders are processed within 1–2 business days after payment verification. Delivery times and charges depend on your shipping zone and are shown at checkout.',
      returns: 'Unopened products may be returned within 7 days of delivery. For hygiene reasons opened cosmetics cannot be returned unless faulty. Contact support with your order number to start a return.',
      privacy: 'We collect only the information needed to process your orders and support requests. We never sell your personal data.',
      terms: 'By placing an order you agree to provide accurate information. Prices and availability may change without notice. Orders are confirmed once payment is verified or, for cash on delivery, once dispatched.',
    },
  },
  store: { taxPercent: 0, freeShippingThreshold: 0, minOrder: 0, lowStockDefault: 5, orderPrefix: 'CP', allowGuestTracking: true },
  whatsapp: {
    enabled: false, countryCode: '92', number: '',
    orderButton: true, inquiryButton: true, supportButton: true,
    defaultMessage: 'Hello COSMATICS PREMIUM, I need some help.',
    inquiryMessage: 'Hello, I would like to know more about {product}.',
    orderMessage: 'Hello, I just placed order {order} for {total}.',
  },
  social: { instagram: '', facebook: '', tiktok: '', youtube: '' },
  seo: { title: 'COSMATICS PREMIUM — Luxury Beauty', description: 'Shop premium makeup, skincare, haircare and fragrance.', keywords: 'cosmetics, makeup, skincare, perfume' },
  analytics: { gaId: '' },
  notifications: { newOrderAlert: true, lowStockAlert: true, customerStatusUpdates: true },
};
export type SiteSettings = typeof DEFAULT_SETTINGS;

export function mergeSettings(saved: unknown): SiteSettings {
  const merge = (a: any, b: any): any => {
    if (Array.isArray(a)) return Array.isArray(b) ? b : a;
    if (a && typeof a === 'object') {
      const out: any = { ...a };
      for (const k of Object.keys(a)) if (b && b[k] !== undefined) out[k] = merge(a[k], b[k]);
      return out;
    }
    return b === undefined || b === null ? a : b;
  };
  return merge(DEFAULT_SETTINGS, saved ?? {});
}

export function money(amount: number, symbol = 'Rs') {
  return `${symbol} ${Number(amount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

export function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}

export function waLink(wa: SiteSettings['whatsapp'], message: string) {
  const digits = (wa.number || '').replace(/\D/g, '').replace(/^0+/, '');
  if (!wa.enabled || !digits) return null;
  const cc = (wa.countryCode || '').replace(/\D/g, '');
  const full = digits.startsWith(cc) ? digits : cc + digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}
