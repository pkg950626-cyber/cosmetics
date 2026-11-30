import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '@project/components/ui/skeleton';
import { productsByIdsQuery, useMe } from '../../../lib/queries';
import { ProductGrid, type CardProduct } from '../../../components/store/ProductCard';

export const Route = createFileRoute('/_store/_auth/wishlist')({ head: () => ({ meta: [{ title: 'Wishlist — COSMATICS PREMIUM' }] }), component: Wishlist });

function Wishlist() {
  const me = useMe();
  const ids = me?.wishlist ?? [];
  const { data, isLoading } = useQuery({ ...productsByIdsQuery(ids), enabled: ids.length > 0, placeholderData: p => p });
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 md:px-8">
      <p className="eyebrow">Saved for later</p>
      <h1 className="display mt-2 text-5xl">Wishlist</h1>
      <div className="mt-10">
        {!ids.length ? <div className="py-16 text-center text-muted-foreground"><p>Tap the heart on any product to save it here.</p><Link to="/shop" className="mt-4 inline-block underline">Explore the collection</Link></div>
          : isLoading && !data ? <Skeleton className="h-80" /> : <ProductGrid products={(data ?? []).filter(p => ids.includes(p.id)) as CardProduct[]} />}
      </div>
    </div>
  );
}
