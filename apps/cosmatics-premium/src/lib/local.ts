import { useSyncExternalStore } from 'react';
import type { CartItem } from './shared';

// Small localStorage-backed stores for the bag, compare list and recently viewed.
function createStore<T>(key: string, initial: T) {
  const listeners = new Set<() => void>();
  let cache: T | null = null;
  const read = (): T => {
    if (cache !== null) return cache;
    try { cache = JSON.parse(localStorage.getItem(key) || 'null') ?? initial; } catch { cache = initial; }
    return cache as T;
  };
  const write = (value: T) => {
    cache = value;
    localStorage.setItem(key, JSON.stringify(value));
    listeners.forEach(l => l());
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    const onStorage = (e: StorageEvent) => { if (e.key === key) { cache = null; l(); } };
    window.addEventListener('storage', onStorage);
    return () => { listeners.delete(l); window.removeEventListener('storage', onStorage); };
  };
  const use = () => useSyncExternalStore(subscribe, read, () => initial);
  return { use, read, write };
}

export const cartStore = createStore<CartItem[]>('cp-cart', []);
export const compareStore = createStore<string[]>('cp-compare', []);
export const recentStore = createStore<string[]>('cp-recent', []);

export function addToCart(item: CartItem) {
  const cart = cartStore.read();
  const existing = cart.find(i => i.productId === item.productId && i.variantId === item.variantId);
  cartStore.write(existing
    ? cart.map(i => (i === existing ? { ...i, quantity: Math.min(50, i.quantity + item.quantity) } : i))
    : [...cart, item]);
}
export function setCartQty(productId: string, variantId: string | undefined, quantity: number) {
  const cart = cartStore.read();
  cartStore.write(quantity <= 0
    ? cart.filter(i => !(i.productId === productId && i.variantId === variantId))
    : cart.map(i => (i.productId === productId && i.variantId === variantId ? { ...i, quantity: Math.min(50, quantity) } : i)));
}
export function toggleCompare(id: string) {
  const list = compareStore.read();
  compareStore.write(list.includes(id) ? list.filter(x => x !== id) : [...list, id].slice(-4));
}
export function pushRecent(id: string) {
  recentStore.write([id, ...recentStore.read().filter(x => x !== id)].slice(0, 12));
}
