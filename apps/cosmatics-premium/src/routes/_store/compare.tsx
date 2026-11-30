import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { compareStore, toggleCompare, addToCart } from '../../lib/local';
import { productsByIdsQuery, useSite } from '../../lib/queries';
import { money } from '../../lib/shared';
import { ProductImage } from '../../components/store/ProductCard';

export const Route = createFileRoute('/_store/compare')({ head: () => ({ meta: [{ title: 'Compare — COSMATICS PREMIUM' }] }), component: Compare });

function Compare() {
  const ids = compareStore.use();
  const { settings } = useSite();
  const { data = [] } = useQuery({ ...productsByIdsQuery(ids), enabled: ids.length > 0 });
  const rows: [string, (p: (typeof data)[number]) => React.ReactNode][] = [
    ['Price', p => money(p.price, settings.general.currencySymbol)], ['Brand', p => p.brand || '—'], ['Size', p => p.size || '—'],
    ['Skin type', p => p.skinType || '—'], ['Hair type', p => p.hairType || '—'], ['Origin', p => p.countryOfOrigin || '—'],
    ['Availability', p => (p.inStock ? 'In stock' : 'Out of stock')],
  ];
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 md:px-8">
      <h1 className="display text-5xl">Compare products</h1>
      {!ids.length ? <p className="mt-6 text-muted-foreground">Use the compare icon on products to add up to four here. <Link to="/shop" className="underline">Browse products</Link></p> : (
        <div className="mt-10 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr><th className="w-40" />{data.map(p => (
              <th key={p.id} className="p-3 text-left align-top font-normal">
                <div className="relative"><button aria-label="Remove" onClick={() => toggleCompare(p.id)} className="absolute right-1 top-1 z-10 rounded-full bg-background p-1"><X className="h-3 w-3" /></button>
                  <div className="aspect-[4/5] overflow-hidden rounded-sm"><ProductImage src={p.image} name={p.name} /></div></div>
                <Link to="/product/$slug" params={{ slug: p.slug }} className="mt-3 block font-serif text-lg">{p.name}</Link>
              </th>))}</tr></thead>
            <tbody>{rows.map(([label, fn]) => <tr key={label} className="border-t border-border"><td className="p-3 text-muted-foreground">{label}</td>{data.map(p => <td key={p.id} className="p-3">{fn(p)}</td>)}</tr>)}
              <tr className="border-t border-border"><td />{data.map(p => <td key={p.id} className="p-3">{p.hasVariants ? <Button asChild variant="outline" size="sm"><Link to="/product/$slug" params={{ slug: p.slug }}>Choose option</Link></Button> : <Button size="sm" disabled={!p.inStock} onClick={() => { addToCart({ productId: p.id, quantity: 1 }); toast.success('Added to bag'); }}>Add to bag</Button>}</td>)}</tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
