import { useQuery } from '@tanstack/react-query';
import { cartStore } from './local';
import { quoteCart } from './account.functions';

export function useQuote(coupon?: string, zoneId?: string) {
  const items = cartStore.use();
  return { items, ...useQuery({ queryKey: ['products', 'quote', items, coupon, zoneId], queryFn: () => quoteCart({ data: { items, coupon, zoneId } }), enabled: items.length > 0, placeholderData: p => p }) };
}
