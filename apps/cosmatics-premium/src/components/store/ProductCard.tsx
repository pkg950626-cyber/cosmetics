import { Link } from '@tanstack/react-router';
import { Heart, ShoppingBag, GitCompareArrows, Star } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { cn } from '@project/components/lib/utils';
import { money } from '../../lib/shared';
import { addToCart, compareStore, toggleCompare } from '../../lib/local';
import { useSite, useWishlist } from '../../lib/queries';

export type CardProduct = {
  id: string; slug: string; name: string; brand: string; subtitle?: string; image: string; price: number; compareAt: number | null;
  discount: number; inStock: boolean; hasVariants: boolean; newArrival?: boolean; bestSeller?: boolean; rating?: number; reviewCount?: number;
};

export function ProductImage({ src, name, className }: { src?: string; name: string; className?: string }) {
  if (src) return <img src={src} alt={name} className={cn('h-full w-full object-cover', className)} loading="lazy" />;
  return (
    <div className={cn('flex h-full w-full items-center justify-center bg-gradient-to-br from-secondary to-muted', className)}>
      <span className="display text-5xl text-accent/70">{name.slice(0, 1)}</span>
    </div>
  );
}

export function ProductCard({ p }: { p: CardProduct }) {
  const { settings } = useSite();
  const wish = useWishlist();
  const compare = compareStore.use();
  const sym = settings.general.currencySymbol;
  const quickAdd = () => {
    addToCart({ productId: p.id, quantity: 1 });
    toast.success(`${p.name} added to your bag`);
  };
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5 }} className="group relative">
      <Link to="/product/$slug" params={{ slug: p.slug }} className="block">
        <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-secondary">
          <ProductImage src={p.image} name={p.name} className="transition-transform duration-700 group-hover:scale-105" />
          <div className="absolute left-3 top-3 flex flex-col gap-1.5">
            {p.discount > 0 && <span className="bg-primary px-2 py-1 text-[10px] font-semibold uppercase tracking-widest text-primary-foreground">-{p.discount}%</span>}
            {p.newArrival && <span className="glass px-2 py-1 text-[10px] font-semibold uppercase tracking-widest">New</span>}
            {!p.inStock && <span className="bg-background/90 px-2 py-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Sold out</span>}
          </div>
        </div>
      </Link>
      <div className="absolute right-3 top-3 flex flex-col gap-2 opacity-100 md:opacity-0 md:transition-opacity md:group-hover:opacity-100">
        <IconBtn label="Wishlist" active={wish.ids.includes(p.id)} onClick={() => wish.toggle(p.id)}><Heart className={cn('h-4 w-4', wish.ids.includes(p.id) && 'fill-current')} /></IconBtn>
        <IconBtn label="Compare" active={compare.includes(p.id)} onClick={() => { toggleCompare(p.id); toast(compare.includes(p.id) ? 'Removed from compare' : 'Added to compare'); }}><GitCompareArrows className="h-4 w-4" /></IconBtn>
      </div>
      <div className="mt-4 space-y-1">
        {p.brand && <p className="eyebrow">{p.brand}</p>}
        <Link to="/product/$slug" params={{ slug: p.slug }} className="block font-serif text-xl leading-tight hover:text-accent">{p.name}</Link>
        {!!p.reviewCount && <p className="flex items-center gap-1 text-xs text-muted-foreground"><Star className="h-3 w-3 fill-accent text-accent" />{p.rating?.toFixed(1)} ({p.reviewCount})</p>}
        <div className="flex items-center justify-between pt-1">
          <p className="text-sm font-semibold">{money(p.price, sym)}{p.compareAt && <span className="ml-2 font-normal text-muted-foreground line-through">{money(p.compareAt, sym)}</span>}</p>
          {p.inStock && (p.hasVariants
            ? <Link to="/product/$slug" params={{ slug: p.slug }} className="text-xs uppercase tracking-widest underline-offset-4 hover:underline">Options</Link>
            : <button onClick={quickAdd} aria-label="Add to bag" className="rounded-full border border-border p-2 transition hover:bg-primary hover:text-primary-foreground"><ShoppingBag className="h-3.5 w-3.5" /></button>)}
        </div>
      </div>
    </motion.div>
  );
}

function IconBtn({ children, label, active, onClick }: { children: React.ReactNode; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button aria-label={label} onClick={onClick} className={cn('glass rounded-full p-2 shadow-sm transition hover:scale-105', active && 'bg-primary text-primary-foreground')}>
      {children}
    </button>
  );
}

export function ProductGrid({ products, empty }: { products: CardProduct[]; empty?: string }) {
  if (!products.length) return <div className="rounded-sm border border-dashed border-border py-20 text-center text-muted-foreground"><p className="display text-2xl text-foreground">Nothing here yet</p><p className="mt-2 text-sm">{empty ?? 'New pieces are being curated — check back soon.'}</p></div>;
  return <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 md:gap-x-6">{products.map(p => <ProductCard key={p.id} p={p} />)}</div>;
}
