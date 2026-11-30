import { Fragment, useEffect, useState } from 'react';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { Heart, Minus, Plus, Star, GitCompareArrows, Truck, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@project/components/ui/accordion';
import { Textarea } from '@project/components/ui/textarea';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { cn } from '@project/components/lib/utils';
import { loginWithRedirect } from 'zitejs/auth';
import { productQuery, useMe, useSite, useWishlist } from '../../lib/queries';
import { addToCart, pushRecent, toggleCompare } from '../../lib/local';
import { money } from '../../lib/shared';
import { submitReview } from '../../lib/account.functions';
import { ProductGrid, ProductImage } from '../../components/store/ProductCard';
import { WhatsAppButton } from '../../components/store/WhatsApp';

export const Route = createFileRoute('/_store/product/$slug')({
  loader: async ({ context, params }) => {
    const p = await context.queryClient.query(productQuery(params.slug));
    if (!p) throw notFound();
    return { name: p.name, desc: p.shortDescription, image: p.images[0] };
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.name ?? 'Product'} — COSMATICS PREMIUM` }, { name: 'description', content: loaderData?.desc }, { property: 'og:image', content: loaderData?.image }] }),
  pendingComponent: () => <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-2 md:px-8"><Skeleton className="aspect-[4/5]" /><div className="space-y-4"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-6 w-1/3" /><Skeleton className="h-32" /></div></div>,
  notFoundComponent: () => <div className="py-32 text-center"><p className="display text-4xl">This product is unavailable</p><Link to="/shop" className="mt-6 inline-block underline">Continue shopping</Link></div>,
  component: ProductPage,
});

function ProductPage() {
  const { slug } = Route.useParams();
  const { data: p } = useProduct(slug);
  const { settings } = useSite();
  const wish = useWishlist();
  const sym = settings.general.currencySymbol;
  const [img, setImg] = useState(0);
  const [variantId, setVariantId] = useState<string | undefined>(p.variants.find(v => v.stock > 0)?.id);
  const [qty, setQty] = useState(1);
  useEffect(() => { pushRecent(p.id); setImg(0); }, [p.id]);
  const variant = p.variants.find(v => v.id === variantId);
  const price = variant?.price || p.price;
  const stock = p.variants.length ? variant?.stock ?? 0 : p.stock;
  const add = () => {
    if (p.variants.length && !variant) return toast.error('Please choose an option');
    addToCart({ productId: p.id, variantId, quantity: qty });
    toast.success(`${p.name} added to your bag`, { action: { label: 'View bag', onClick: () => (window.location.href = '/cart') } });
  };
  const inquiry = settings.whatsapp.inquiryMessage.replace('{product}', `${p.name}${variant ? ` (${variant.name})` : ''}`);
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8">
      <nav className="mb-8 text-xs uppercase tracking-widest text-muted-foreground"><Link to="/shop">Shop</Link>{p.categorySlug && <> / <Link to="/category/$slug" params={{ slug: p.categorySlug }}>{p.categorySlug.replace(/-/g, ' ')}</Link></>}</nav>
      <div className="grid gap-10 md:grid-cols-2 lg:gap-16">
        <div className="flex flex-col-reverse gap-4 md:flex-row">
          {p.images.length > 1 && <div className="flex gap-3 md:flex-col">{p.images.map((src, i) => (
            <button key={src} onClick={() => setImg(i)} className={cn('h-20 w-16 overflow-hidden rounded-sm border-2', i === img ? 'border-accent' : 'border-transparent opacity-70')}><img src={src} alt="" className="h-full w-full object-cover" /></button>
          ))}</div>}
          <div className="relative aspect-[4/5] flex-1 overflow-hidden rounded-sm bg-secondary">
            <ProductImage src={p.images[img]} name={p.name} />
            {p.discount > 0 && <span className="absolute left-4 top-4 bg-primary px-3 py-1 text-xs font-semibold uppercase tracking-widest text-primary-foreground">-{p.discount}%</span>}
          </div>
        </div>
        <div>
          {p.brand && <p className="eyebrow">{p.brand}</p>}
          <h1 className="display mt-2 text-4xl md:text-5xl">{p.name}</h1>
          {p.subtitle && <p className="mt-2 text-lg text-muted-foreground">{p.subtitle}</p>}
          {p.reviews.length > 0 && <a href="#reviews" className="mt-3 flex items-center gap-2 text-sm"><Stars value={p.rating} />{p.rating.toFixed(1)} · {p.reviews.length} reviews</a>}
          <p className="mt-6 text-2xl font-semibold">{money(price, sym)}{p.compareAt && !variant?.price && <span className="ml-3 text-lg font-normal text-muted-foreground line-through">{money(p.compareAt, sym)}</span>}</p>
          {p.shortDescription && <p className="mt-6 leading-relaxed text-muted-foreground">{p.shortDescription}</p>}
          {p.variants.length > 0 && (
            <div className="mt-8"><p className="eyebrow mb-3">{variant ? variant.name : 'Choose an option'}</p>
              <div className="flex flex-wrap gap-2">{p.variants.map(v => (
                <button key={v.id} disabled={v.stock <= 0} onClick={() => { setVariantId(v.id); setQty(1); }} className={cn('flex items-center gap-2 rounded-sm border px-4 py-2 text-sm transition', v.id === variantId ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-foreground', v.stock <= 0 && 'cursor-not-allowed opacity-40 line-through')}>
                  {v.color && <span className="h-4 w-4 rounded-full border border-border" style={{ background: v.color }} />}{v.name}{v.shade ? ` · ${v.shade}` : ''}
                </button>
              ))}</div>
            </div>
          )}
          <p className={cn('mt-6 text-sm', stock > 0 ? 'text-emerald-700' : 'text-destructive')}>{stock > 0 ? (stock <= 5 ? `Only ${stock} left` : 'In stock') : 'Out of stock'}</p>
          <div className="mt-4 flex gap-3">
            <div className="flex items-center rounded-sm border border-border">
              <button className="p-3" onClick={() => setQty(q => Math.max(1, q - 1))} aria-label="Decrease"><Minus className="h-4 w-4" /></button>
              <span className="w-8 text-center">{qty}</span>
              <button className="p-3" onClick={() => setQty(q => Math.min(stock, q + 1))} aria-label="Increase"><Plus className="h-4 w-4" /></button>
            </div>
            <Button size="lg" className="flex-1 rounded-sm text-xs uppercase tracking-[0.25em]" disabled={stock <= 0} onClick={add}>Add to bag</Button>
            <Button size="lg" variant="outline" className="rounded-sm" aria-label="Wishlist" onClick={() => wish.toggle(p.id)}><Heart className={cn('h-4 w-4', wish.ids.includes(p.id) && 'fill-current')} /></Button>
            <Button size="lg" variant="outline" className="rounded-sm" aria-label="Compare" onClick={() => { toggleCompare(p.id); toast('Compare list updated'); }}><GitCompareArrows className="h-4 w-4" /></Button>
          </div>
          <WhatsAppButton kind="inquiry" message={inquiry} label="Ask about this product" className="mt-3 w-full" />
          <div className="mt-6 grid grid-cols-2 gap-3 text-xs text-muted-foreground"><p className="flex items-center gap-2"><Truck className="h-4 w-4 text-accent" />Delivery options at checkout</p><p className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-accent" />Authentic, sealed products</p></div>
          <Accordion type="multiple" defaultValue={['desc']} className="mt-8">
            {p.description && <AccordionItem value="desc"><AccordionTrigger className="font-serif text-lg">Description</AccordionTrigger><AccordionContent className="whitespace-pre-line leading-relaxed text-muted-foreground">{p.description}</AccordionContent></AccordionItem>}
            {Object.entries(p.details).filter(([, v]) => v).map(([k, v]) => <AccordionItem key={k} value={k}><AccordionTrigger className="font-serif text-lg">{k}</AccordionTrigger><AccordionContent className="whitespace-pre-line leading-relaxed text-muted-foreground">{v}</AccordionContent></AccordionItem>)}
            {p.specs.length > 0 && <AccordionItem value="specs"><AccordionTrigger className="font-serif text-lg">Details</AccordionTrigger><AccordionContent><dl className="grid grid-cols-2 gap-2 text-sm">{p.specs.map(([k, v]) => <Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></Fragment>)}</dl></AccordionContent></AccordionItem>}
          </Accordion>
          {p.videoUrl && <a href={p.videoUrl} target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm underline underline-offset-4">Watch product video</a>}
        </div>
      </div>
      <Reviews productId={p.id} reviews={p.reviews} rating={p.rating} />
      {p.related.length > 0 && <section className="mt-20"><p className="eyebrow">You may also love</p><h2 className="display mb-8 mt-2 text-4xl">Related products</h2><ProductGrid products={p.related} /></section>}
    </div>
  );
}

function useProduct(slug: string) {
  const r = useSuspenseQuery(productQuery(slug));
  if (!r.data) throw notFound();
  return { data: r.data };
}

function Stars({ value, size = 'h-4 w-4' }: { value: number; size?: string }) {
  return <span className="flex">{[1, 2, 3, 4, 5].map(i => <Star key={i} className={cn(size, i <= Math.round(value) ? 'fill-accent text-accent' : 'text-border')} />)}</span>;
}

type R = { id: string; title: string; name: string; rating: number; body: string; verified: boolean; reply: string; created: string };
function Reviews({ productId, reviews, rating }: { productId: string; reviews: R[]; rating: number }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ rating: 5, title: '', body: '' });
  const m = useMutation({
    mutationFn: () => submitReview({ data: { productId, ...form } }),
    onSuccess: () => { toast.success('Thank you! Your review will appear after moderation.'); setOpen(false); setForm({ rating: 5, title: '', body: '' }); },
    onError: e => toast.error(e.message),
  });
  return (
    <section id="reviews" className="mt-20 border-t border-border pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">Reviews</p><h2 className="display mt-2 text-4xl">{reviews.length ? `${rating.toFixed(1)} out of 5` : 'No reviews yet'}</h2></div>
        <Button variant="outline" onClick={() => (me ? setOpen(o => !o) : loginWithRedirect())}>Write a review</Button>
      </div>
      {open && (
        <form onSubmit={e => { e.preventDefault(); m.mutate(); }} className="mt-6 max-w-xl space-y-3 rounded-sm border border-border p-6">
          <div className="flex gap-1">{[1, 2, 3, 4, 5].map(i => <button type="button" key={i} onClick={() => setForm(f => ({ ...f, rating: i }))}><Star className={cn('h-6 w-6', i <= form.rating ? 'fill-accent text-accent' : 'text-border')} /></button>)}</div>
          <Input placeholder="Title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} minLength={2} required />
          <Textarea placeholder="Share your experience (at least 10 characters)" value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))} minLength={10} required />
          <Button disabled={m.isPending}>{m.isPending ? 'Submitting…' : 'Submit review'}</Button>
        </form>
      )}
      <div className="mt-8 grid gap-6 md:grid-cols-2">{reviews.map(r => (
        <div key={r.id} className="rounded-sm border border-border p-6">
          <div className="flex items-center justify-between"><Stars value={r.rating} size="h-3.5 w-3.5" />{r.verified && <span className="text-[10px] uppercase tracking-widest text-emerald-700">Verified purchase</span>}</div>
          <p className="mt-3 font-serif text-xl">{r.title}</p><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{r.body}</p>
          <p className="mt-3 text-xs text-muted-foreground">— {r.name}</p>
          {r.reply && <div className="mt-4 border-l-2 border-accent pl-4 text-sm"><p className="eyebrow mb-1">Reply from the store</p>{r.reply}</div>}
        </div>
      ))}</div>
    </section>
  );
}
