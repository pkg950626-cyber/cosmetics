import { queryOptions, useSuspenseQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getSiteData, listProducts, getProduct, getProductsByIds } from './store.functions';
import { getMe, toggleWishlist } from './account.functions';
import { loginWithRedirect } from 'zitejs/auth';

export const siteQuery = queryOptions({ queryKey: ['site'], queryFn: () => getSiteData(), staleTime: 60_000 });
export const meQuery = queryOptions({ queryKey: ['profiles', 'me'], queryFn: () => getMe() });

export type ListParams = Parameters<typeof listProducts>[0]['data'];
export const productsQuery = (data: ListParams) => queryOptions({ queryKey: ['products', 'list', data], queryFn: () => listProducts({ data }) });
export const productQuery = (slug: string) => queryOptions({ queryKey: ['products', 'detail', slug], queryFn: () => getProduct({ data: { slug } }) });
export const productsByIdsQuery = (ids: string[]) => queryOptions({ queryKey: ['products', 'ids', ids], queryFn: () => getProductsByIds({ data: { ids } }) });

export function useSite() { return useSuspenseQuery(siteQuery).data; }
export function useMe() { return useQuery(meQuery).data ?? null; }

export function useWishlist() {
  const me = useMe();
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (productId: string) => toggleWishlist({ data: { productId } }),
    onMutate: async productId => {
      const prev = qc.getQueryData(meQuery.queryKey);
      if (prev) qc.setQueryData(meQuery.queryKey, old => old && ({ ...old, wishlist: old.wishlist.includes(productId) ? old.wishlist.filter(x => x !== productId) : [productId, ...old.wishlist] }));
      return { prev };
    },
    onError: (e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(meQuery.queryKey, ctx.prev); toast.error(e.message); },
    onSettled: () => qc.invalidateQueries({ queryKey: ['profiles'] }),
  });
  return {
    ids: me?.wishlist ?? [],
    toggle: (id: string) => {
      if (!me) { toast('Sign in to save your wishlist', { action: { label: 'Sign in', onClick: () => loginWithRedirect() } }); return; }
      m.mutate(id);
    },
  };
}
