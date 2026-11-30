import { useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { Search, Heart, ShoppingBag, User, Menu, LayoutDashboard, X } from 'lucide-react';
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@project/components/ui/sheet';
import { Dialog, DialogContent, DialogTitle } from '@project/components/ui/dialog';
import { loginWithRedirect } from 'zitejs/auth';
import { useSite, useMe } from '../../lib/queries';
import { cartStore } from '../../lib/local';
import { searchSuggestions } from '../../lib/store.functions';
import { money } from '../../lib/shared';
import { ProductImage } from './ProductCard';

export function Logo({ className = '' }: { className?: string }) {
  const { settings } = useSite();
  const g = settings.general;
  if (g.logoUrl) return <img src={g.logoUrl} alt={g.siteName} className={`h-9 w-auto ${className}`} />;
  const [first, ...rest] = g.siteName.split(' ');
  return <span className={`font-serif text-2xl tracking-[0.18em] ${className}`}>{first}<span className="text-accent"> {rest.join(' ')}</span></span>;
}

const COLLECTIONS = [
  { label: 'New Arrivals', type: 'new-arrivals' }, { label: 'Best Sellers', type: 'best-sellers' },
  { label: 'Trending', type: 'trending' }, { label: 'Offers', type: 'offers' },
] as const;

export function Header() {
  const { settings, categories } = useSite();
  const me = useMe();
  const cart = cartStore.use();
  const count = cart.reduce((s, i) => s + i.quantity, 0);
  const [searchOpen, setSearchOpen] = useState(false);
  const tops = categories.filter(c => !c.parentSlug);
  return (
    <header className="sticky top-0 z-40">
      {settings.design.announcement && <div className="bg-primary py-2 text-center text-[11px] uppercase tracking-[0.25em] text-primary-foreground">{settings.design.announcement}</div>}
      <div className="glass border-x-0 border-t-0 border-b-border/60">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:px-8">
          <MobileMenu tops={tops} />
          <Link to="/" className="shrink-0"><Logo className="text-lg md:text-2xl" /></Link>
          <nav className="hidden items-center gap-6 lg:flex">
            <Link to="/shop" className="nav-link text-xs uppercase tracking-[0.2em] hover:text-accent">Shop All</Link>
            {tops.map(c => <CategoryMenu key={c.slug} cat={c} subs={categories.filter(s => s.parentSlug === c.slug)} />)}
            <Link to="/collections/$type" params={{ type: 'offers' }} className="text-xs uppercase tracking-[0.2em] text-accent">Offers</Link>
          </nav>
          <div className="flex items-center gap-1">
            <HeaderIcon label="Search" onClick={() => setSearchOpen(true)}><Search className="h-5 w-5" /></HeaderIcon>
            {me?.permissions.length ? <Link to="/admin" aria-label="Owner panel" className="hidden rounded-full p-2 hover:bg-secondary sm:block"><LayoutDashboard className="h-5 w-5" /></Link> : null}
            {me ? <Link to="/account" aria-label="Account" className="rounded-full p-2 hover:bg-secondary"><User className="h-5 w-5" /></Link>
              : <HeaderIcon label="Sign in" onClick={() => loginWithRedirect()}><User className="h-5 w-5" /></HeaderIcon>}
            <Link to="/wishlist" aria-label="Wishlist" className="hidden rounded-full p-2 hover:bg-secondary sm:block"><Heart className="h-5 w-5" /></Link>
            <Link to="/cart" aria-label="Bag" className="relative rounded-full p-2 hover:bg-secondary">
              <ShoppingBag className="h-5 w-5" />
              {count > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">{count}</span>}
            </Link>
          </div>
        </div>
      </div>
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}

function HeaderIcon({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return <button aria-label={label} onClick={onClick} className="rounded-full p-2 hover:bg-secondary">{children}</button>;
}

type Cat = { slug: string; name: string; parentSlug: string; imageUrl: string };
function CategoryMenu({ cat, subs }: { cat: Cat; subs: Cat[] }) {
  return (
    <div className="group relative">
      <Link to="/category/$slug" params={{ slug: cat.slug }} className="text-xs uppercase tracking-[0.2em] hover:text-accent">{cat.name}</Link>
      {subs.length > 0 && (
        <div className="invisible absolute left-1/2 top-full z-50 w-[460px] -translate-x-1/2 pt-5 opacity-0 transition-all duration-300 group-hover:visible group-hover:opacity-100">
          <div className="grid grid-cols-[1fr_160px] gap-6 rounded-sm border border-border bg-background p-6 shadow-xl">
            <div className="grid grid-cols-2 gap-x-6 gap-y-2">
              {subs.map(s => <Link key={s.slug} to="/category/$slug" params={{ slug: s.slug }} className="text-sm text-muted-foreground hover:text-foreground">{s.name}</Link>)}
            </div>
            {cat.imageUrl && <img src={cat.imageUrl} alt={cat.name} className="aspect-[3/4] w-full rounded-sm object-cover" />}
          </div>
        </div>
      )}
    </div>
  );
}

function MobileMenu({ tops }: { tops: Cat[] }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild><button aria-label="Menu" className="rounded-full p-2 lg:hidden"><Menu className="h-5 w-5" /></button></SheetTrigger>
      <SheetContent side="left" className="w-80 overflow-y-auto">
        <SheetTitle className="font-serif text-2xl">Menu</SheetTitle>
        <nav className="mt-6 flex flex-col gap-4 text-sm uppercase tracking-[0.18em]">
          <Link to="/shop" onClick={close}>Shop All</Link>
          {COLLECTIONS.map(c => <Link key={c.type} to="/collections/$type" params={{ type: c.type }} onClick={close}>{c.label}</Link>)}
          <div className="gold-line my-2" />
          {tops.map(c => <Link key={c.slug} to="/category/$slug" params={{ slug: c.slug }} onClick={close}>{c.name}</Link>)}
          <div className="gold-line my-2" />
          <Link to="/wishlist" onClick={close}>Wishlist</Link>
          <Link to="/track-order" onClick={close}>Track Order</Link>
          <Link to="/contact" onClick={close}>Contact</Link>
        </nav>
      </SheetContent>
    </Sheet>
  );
}

function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [q, setQ] = useState('');
  const [debounced] = useDebounce(q, 250);
  const navigate = useNavigate();
  const { settings } = useSite();
  const { data = [] } = useQuery({ queryKey: ['products', 'suggest', debounced], queryFn: () => searchSuggestions({ data: { q: debounced } }), enabled: debounced.trim().length >= 2 });
  const go = () => { onOpenChange(false); navigate({ to: '/shop', search: { q } }); };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl gap-0 p-0">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <form onSubmit={e => { e.preventDefault(); go(); }} className="flex items-center gap-3 border-b border-border px-5">
          <Search className="h-5 w-5 text-muted-foreground" />
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search foundation, serums, perfume…" className="h-16 flex-1 bg-transparent font-serif text-xl outline-none" />
          {q && <button type="button" onClick={() => setQ('')}><X className="h-4 w-4" /></button>}
        </form>
        <div className="max-h-96 overflow-y-auto p-2">
          {data.map(p => (
            <Link key={p.id} to="/product/$slug" params={{ slug: p.slug }} onClick={() => onOpenChange(false)} className="flex items-center gap-4 rounded-sm p-3 hover:bg-secondary">
              <div className="h-14 w-12 overflow-hidden rounded-sm"><ProductImage src={p.image} name={p.name} /></div>
              <div className="flex-1"><p className="eyebrow">{p.brand}</p><p className="font-serif text-lg">{p.name}</p></div>
              <p className="text-sm font-medium">{money(p.price, settings.general.currencySymbol)}</p>
            </Link>
          ))}
          {debounced.length >= 2 && !data.length && <p className="p-6 text-center text-sm text-muted-foreground">No matches yet — press Enter to search everything.</p>}
          {debounced.length < 2 && <p className="p-6 text-center text-sm text-muted-foreground">Start typing to see suggestions.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
