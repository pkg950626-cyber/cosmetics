import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { SlidersHorizontal, Star } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@project/components/ui/sheet';
import { Checkbox } from '@project/components/ui/checkbox';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { productsQuery, useSite, type ListParams } from '../../lib/queries';
import { ProductGrid } from './ProductCard';

export type ShopSearch = { q?: string; sort?: NonNullable<ListParams>['sort']; brands?: string[]; min?: number; max?: number; rating?: number; stock?: boolean; sub?: string };

export function ShopView({ title, eyebrow, intro, base, search, image }: {
  title: string; eyebrow: string; intro?: string; image?: string;
  base: Pick<NonNullable<ListParams>, 'category' | 'collection'>; search: ShopSearch;
}) {
  const navigate = useNavigate();
  const { categories } = useSite();
  const set = (patch: Partial<ShopSearch>) => navigate({ to: '.', search: (prev: ShopSearch) => ({ ...prev, ...patch }), replace: true });
  const params: ListParams = { ...base, category: search.sub || base.category, q: search.q, sort: search.sort, brands: search.brands, minPrice: search.min, maxPrice: search.max, minRating: search.rating, inStock: search.stock };
  const { data, isLoading } = useQuery({ ...productsQuery(params), placeholderData: prev => prev });
  const subs = base.category ? categories.filter(c => c.parentSlug === base.category) : [];
  const filters = <Filters search={search} set={set} brands={data?.brands ?? []} />;
  return (
    <div>
      <section className="relative overflow-hidden border-b border-border bg-secondary/60">
        {image && <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
        <div className="relative mx-auto max-w-7xl px-4 py-14 text-center md:px-8 md:py-20">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="display mt-3 text-5xl md:text-6xl">{title}</h1>
          {intro && <p className="mx-auto mt-4 max-w-xl text-muted-foreground">{intro}</p>}
          {subs.length > 0 && (
            <div className="mt-8 flex flex-wrap justify-center gap-2">
              <Chip active={!search.sub} onClick={() => set({ sub: undefined })}>All</Chip>
              {subs.map(s => <Chip key={s.slug} active={search.sub === s.slug} onClick={() => set({ sub: s.slug })}>{s.name}</Chip>)}
            </div>
          )}
        </div>
      </section>
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Sheet>
              <SheetTrigger asChild><Button variant="outline" size="sm" className="lg:hidden"><SlidersHorizontal className="mr-2 h-4 w-4" />Filters</Button></SheetTrigger>
              <SheetContent side="left" className="overflow-y-auto"><SheetTitle className="font-serif text-2xl">Filters</SheetTitle><div className="mt-6">{filters}</div></SheetContent>
            </Sheet>
            <p className="text-sm text-muted-foreground">{data ? `${data.total} products` : 'Loading…'}</p>
          </div>
          <Select value={search.sort ?? 'newest'} onValueChange={v => set({ sort: v as ShopSearch['sort'] })}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest</SelectItem><SelectItem value="popular">Most popular</SelectItem>
              <SelectItem value="rating">Top rated</SelectItem><SelectItem value="price-asc">Price: low to high</SelectItem>
              <SelectItem value="price-desc">Price: high to low</SelectItem><SelectItem value="name">Name A–Z</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
          <aside className="hidden lg:block">{filters}</aside>
          {isLoading ? <GridSkeleton /> : <ProductGrid products={data?.products ?? []} empty={search.q ? `No results for "${search.q}".` : undefined} />}
        </div>
      </div>
    </div>
  );
}

function Chip({ children, active, onClick }: { children: React.ReactNode; active: boolean; onClick: () => void }) {
  return <button onClick={onClick} className={`rounded-full border px-4 py-1.5 text-xs uppercase tracking-widest transition ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:border-foreground'}`}>{children}</button>;
}

function Filters({ search, set, brands }: { search: ShopSearch; set: (p: Partial<ShopSearch>) => void; brands: string[] }) {
  const [q, setQ] = useState(search.q ?? '');
  const [min, setMin] = useState(search.min?.toString() ?? '');
  const [max, setMax] = useState(search.max?.toString() ?? '');
  return (
    <div className="space-y-8 text-sm">
      <form onSubmit={e => { e.preventDefault(); set({ q: q || undefined }); }}>
        <FilterTitle>Search</FilterTitle><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search products" />
      </form>
      {brands.length > 0 && <div><FilterTitle>Brand</FilterTitle><div className="space-y-2">{brands.map(b => (
        <label key={b} className="flex items-center gap-2"><Checkbox checked={search.brands?.includes(b) ?? false} onCheckedChange={c => set({ brands: c ? [...(search.brands ?? []), b] : search.brands?.filter(x => x !== b) })} />{b}</label>
      ))}</div></div>}
      <form onSubmit={e => { e.preventDefault(); set({ min: min ? Number(min) : undefined, max: max ? Number(max) : undefined }); }}>
        <FilterTitle>Price</FilterTitle>
        <div className="flex gap-2"><Input type="number" placeholder="Min" value={min} onChange={e => setMin(e.target.value)} /><Input type="number" placeholder="Max" value={max} onChange={e => setMax(e.target.value)} /></div>
        <Button type="submit" variant="outline" size="sm" className="mt-2 w-full">Apply</Button>
      </form>
      <div><FilterTitle>Rating</FilterTitle><div className="space-y-1">{[4, 3, 2].map(r => (
        <button key={r} onClick={() => set({ rating: search.rating === r ? undefined : r })} className={`flex items-center gap-1 ${search.rating === r ? 'text-accent' : ''}`}><Star className="h-3.5 w-3.5 fill-accent text-accent" />{r} & up</button>
      ))}</div></div>
      <label className="flex items-center gap-2"><Checkbox checked={!!search.stock} onCheckedChange={c => set({ stock: c ? true : undefined })} />In stock only</label>
      <button onClick={() => set({ q: undefined, brands: undefined, min: undefined, max: undefined, rating: undefined, stock: undefined })} className="text-xs uppercase tracking-widest underline underline-offset-4">Clear filters</button>
    </div>
  );
}
function FilterTitle({ children }: { children: React.ReactNode }) { return <p className="eyebrow mb-3">{children}</p>; }
function GridSkeleton() {
  return <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i}><Skeleton className="aspect-[4/5]" /><Skeleton className="mt-4 h-4 w-2/3" /></div>)}</div>;
}
