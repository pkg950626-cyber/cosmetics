import { createFileRoute, Link } from '@tanstack/react-router';
import { Minus, Plus, X, ShoppingBag } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { setCartQty } from '../../lib/local';
import { useQuote } from '../../lib/useQuote';
import { useSite } from '../../lib/queries';
import { money } from '../../lib/shared';
import { ProductImage } from '../../components/store/ProductCard';
import { WhatsAppButton } from '../../components/store/WhatsApp';

export const Route = createFileRoute('/_store/cart')({ head: () => ({ meta: [{ title: 'Your Bag — COSMATICS PREMIUM' }] }), component: Cart });

function Cart() {
  const { settings } = useSite();
  const sym = settings.general.currencySymbol;
  const { items, data, isLoading } = useQuote();
  if (!items.length) return (
    <div className="mx-auto max-w-xl px-4 py-32 text-center">
      <ShoppingBag className="mx-auto h-10 w-10 text-accent" />
      <h1 className="display mt-6 text-5xl">Your bag is empty</h1>
      <p className="mt-3 text-muted-foreground">Discover something beautiful.</p>
      <Button asChild className="mt-8 rounded-sm"><Link to="/shop">Start shopping</Link></Button>
    </div>
  );
  const message = `Hello, I'd like to order:\n${(data?.lines ?? []).map(l => `• ${l.name}${l.variantName ? ` (${l.variantName})` : ''} × ${l.quantity}`).join('\n')}`;
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 md:px-8">
      <h1 className="display text-5xl">Your bag</h1>
      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_380px]">
        <div className="divide-y divide-border border-y border-border">
          {isLoading && !data ? <Skeleton className="my-6 h-28" /> : data?.lines.map(l => (
            <div key={l.productId + (l.variantId ?? '')} className="flex gap-5 py-6">
              <Link to="/product/$slug" params={{ slug: l.slug ?? l.productId }} className="h-32 w-24 shrink-0 overflow-hidden rounded-sm"><ProductImage src={l.image} name={l.name} /></Link>
              <div className="flex flex-1 flex-col">
                <div className="flex justify-between gap-4">
                  <div><p className="font-serif text-xl">{l.name}</p>{l.variantName && <p className="text-sm text-muted-foreground">{l.variantName}</p>}</div>
                  <button aria-label="Remove" onClick={() => setCartQty(l.productId, l.variantId, 0)}><X className="h-4 w-4" /></button>
                </div>
                {l.quantity > l.available && <p className="mt-1 text-xs text-destructive">Only {l.available} available</p>}
                <div className="mt-auto flex items-center justify-between">
                  <div className="flex items-center rounded-sm border border-border">
                    <button className="p-2" onClick={() => setCartQty(l.productId, l.variantId, l.quantity - 1)}><Minus className="h-3 w-3" /></button>
                    <span className="w-8 text-center text-sm">{l.quantity}</span>
                    <button className="p-2" disabled={l.quantity >= l.available} onClick={() => setCartQty(l.productId, l.variantId, l.quantity + 1)}><Plus className="h-3 w-3" /></button>
                  </div>
                  <p className="font-medium">{money(l.price * l.quantity, sym)}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
        <aside className="h-fit space-y-4 rounded-sm bg-secondary/60 p-8">
          <p className="eyebrow">Summary</p>
          <div className="flex justify-between"><span>Subtotal</span><span className="font-semibold">{money(data?.subtotal ?? 0, sym)}</span></div>
          <p className="text-xs text-muted-foreground">Delivery, discounts and taxes are calculated at checkout.</p>
          {data?.problems.map(p => <p key={p} className="text-sm text-destructive">{p}</p>)}
          <Button asChild size="lg" className="w-full rounded-sm text-xs uppercase tracking-[0.25em]" disabled={!!data?.problems.length}><Link to="/checkout">Checkout</Link></Button>
          <WhatsAppButton kind="order" message={message} label="Order via WhatsApp" className="w-full" />
          <Link to="/shop" className="block text-center text-xs uppercase tracking-widest underline-offset-4 hover:underline">Continue shopping</Link>
        </aside>
      </div>
    </div>
  );
}
