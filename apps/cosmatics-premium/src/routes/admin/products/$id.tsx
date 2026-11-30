import { useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, ImagePlus, Loader2, Plus, Trash2, X } from 'lucide-react';
import { useUpload } from 'zitejs/upload';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Switch } from '@project/components/ui/switch';
import { Skeleton } from '@project/components/ui/skeleton';
import { DateTimePicker } from '@project/components/ui/date-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { adminGetProduct, adminListCategories, adminSaveProduct, type ProductInput } from '../../../lib/admin.functions';
import { Card, Field, PageHeader } from '../../../components/admin/kit';

const productQ = (id: string) => queryOptions({ queryKey: ['products', 'admin', id], queryFn: () => (id === 'new' ? null : adminGetProduct({ data: { id } })) });
const catsQ = queryOptions({ queryKey: ['categories', 'admin'], queryFn: () => adminListCategories() });

export const Route = createFileRoute('/admin/products/$id')({
  loader: ({ context, params }) => Promise.all([context.queryClient.query(productQ(params.id)), context.queryClient.query(catsQ)]),
  pendingComponent: () => <Skeleton className="h-[600px]" />,
  component: Editor,
});

const EMPTY: ProductInput = { name: '', slug: '', subtitle: '', shortDescription: '', description: '', images: [], videoUrl: '', categorySlug: '', subcategorySlug: '', brand: '', sku: '', barcode: '', regularPrice: 0, salePrice: null, saleStarts: null, saleEnds: null, stock: 0, lowStockThreshold: null, weight: '', size: '', variants: [], ingredients: '', howToUse: '', skinType: '', hairType: '', fragranceNotes: '', countryOfOrigin: '', expiryInfo: '', warnings: '', featured: false, bestSeller: false, newArrival: true, trending: false, active: true };
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];

function Editor() {
  const { id } = Route.useParams();
  const { data: existing } = useSuspenseQuery(productQ(id));
  const { data: cats } = useSuspenseQuery(catsQ);
  const [p, setP] = useState<ProductInput>(existing ?? EMPTY);
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => setP(x => ({ ...x, [k]: v }));
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { upload, isUploading } = useUpload();
  const save = useMutation({
    mutationFn: () => adminSaveProduct({ data: { id: id === 'new' ? undefined : id, product: p } }),
    onSuccess: async r => { toast.success('Product saved'); await qc.invalidateQueries({ queryKey: ['products'] }); if (id === 'new') navigate({ to: '/admin/products/$id', params: { id: r.id } }); },
    onError: e => toast.error(e.message),
  });
  const onFiles = async (files: FileList | null) => {
    for (const f of Array.from(files ?? [])) {
      if (!ALLOWED.includes(f.type)) { toast.error(`${f.name}: use JPG, PNG, WebP, AVIF or GIF`); continue; }
      if (f.size > 10 * 1024 * 1024) { toast.error(`${f.name} is over 10 MB`); continue; }
      try { const { url } = await upload(f); setP(x => ({ ...x, images: [...x.images, url].slice(0, 20) })); } catch { toast.error(`Could not upload ${f.name}`); }
    }
  };
  const tops = cats.filter(c => !c.parentSlug);
  const subs = cats.filter(c => c.parentSlug === p.categorySlug);
  const discount = p.salePrice && p.regularPrice ? Math.round((1 - p.salePrice / p.regularPrice) * 100) : 0;
  const text = (k: keyof ProductInput, label: string, area = false, className?: string) => (
    <Field label={label} className={className}>{area ? <Textarea rows={4} value={p[k] as string} onChange={e => set(k, e.target.value as never)} /> : <Input value={p[k] as string} onChange={e => set(k, e.target.value as never)} />}</Field>
  );
  const submit = () => { if (p.name.trim().length < 2) return toast.error('Product name is required'); if (p.salePrice && p.salePrice >= p.regularPrice) return toast.error('Sale price must be lower than the regular price'); save.mutate(); };
  return (
    <div className="pb-24">
      <Link to="/admin/products" className="mb-4 inline-flex items-center text-sm text-muted-foreground"><ArrowLeft className="mr-1 h-4 w-4" />Products</Link>
      <PageHeader title={id === 'new' ? 'New product' : p.name || 'Edit product'} actions={<>{id !== 'new' && p.slug && <Button asChild variant="outline" size="sm"><a href={`/product/${p.slug}`} target="_blank" rel="noreferrer">View in store</a></Button>}<Button onClick={submit} disabled={save.isPending || isUploading}>{save.isPending ? 'Saving…' : 'Save product'}</Button></>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card title="Basics"><div className="grid gap-4 md:grid-cols-2">
            {text('name', 'Product name')}{text('subtitle', 'Subtitle')}{text('brand', 'Brand')}{text('slug', 'URL slug (optional)')}
            {text('shortDescription', 'Short description', true, 'md:col-span-2')}{text('description', 'Full description', true, 'md:col-span-2')}
          </div></Card>
          <Card title="Images & video">
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
              {p.images.map((src, i) => <div key={src} className="group relative aspect-square overflow-hidden rounded-md border border-border"><img src={src} alt="" className="h-full w-full object-cover" />{i === 0 && <span className="absolute left-1 top-1 rounded bg-primary px-1.5 text-[10px] text-primary-foreground">Main</span>}
                <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/50 p-1 opacity-0 group-hover:opacity-100">{i > 0 && <button className="text-[10px] text-white" onClick={() => set('images', [src, ...p.images.filter(x => x !== src)])}>Make main</button>}<button aria-label="Remove" className="ml-auto text-white" onClick={() => set('images', p.images.filter(x => x !== src))}><X className="h-3 w-3" /></button></div></div>)}
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border text-xs text-muted-foreground hover:border-accent">{isUploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}Upload<input type="file" multiple accept={ALLOWED.join(',')} className="hidden" onChange={e => { onFiles(e.target.files); e.target.value = ''; }} /></label>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">JPG, PNG, WebP, AVIF or GIF · up to 10 MB each · up to 20 images.</p>
            <Field label="Product video URL (optional)" className="mt-4"><Input value={p.videoUrl} placeholder="https://youtube.com/…" onChange={e => set('videoUrl', e.target.value)} /></Field>
          </Card>
          <Card title="Pricing & promotion"><div className="grid gap-4 md:grid-cols-3">
            <Field label="Regular price"><Input type="number" min={0} value={p.regularPrice} onChange={e => set('regularPrice', Number(e.target.value))} /></Field>
            <Field label="Sale price"><Input type="number" min={0} value={p.salePrice ?? ''} onChange={e => set('salePrice', e.target.value ? Number(e.target.value) : null)} /></Field>
            <Field label="Discount %" hint="Sets the sale price"><Input type="number" min={0} max={95} value={discount || ''} onChange={e => set('salePrice', e.target.value ? Math.round(p.regularPrice * (100 - Number(e.target.value))) / 100 : null)} /></Field>
            <Field label="Sale starts (optional)"><DateTimePicker value={p.saleStarts ? new Date(p.saleStarts) : undefined} onChange={d => set('saleStarts', d?.toISOString() ?? null)} /></Field>
            <Field label="Sale ends (optional)"><DateTimePicker value={p.saleEnds ? new Date(p.saleEnds) : undefined} onChange={d => set('saleEnds', d?.toISOString() ?? null)} /></Field>
          </div></Card>
          <Card title="Inventory"><div className="grid gap-4 md:grid-cols-3">
            {text('sku', 'SKU')}{text('barcode', 'Barcode (optional)')}
            <Field label="Stock quantity" hint={p.variants.length ? 'Calculated from variants' : undefined}><Input type="number" min={0} disabled={p.variants.length > 0} value={p.variants.length ? p.variants.reduce((s, v) => s + v.stock, 0) : p.stock} onChange={e => set('stock', Math.max(0, Math.round(Number(e.target.value))))} /></Field>
            <Field label="Low-stock alert at"><Input type="number" min={0} value={p.lowStockThreshold ?? ''} placeholder="Store default" onChange={e => set('lowStockThreshold', e.target.value ? Number(e.target.value) : null)} /></Field>
            {text('weight', 'Weight')}{text('size', 'Size / volume')}
          </div></Card>
          <VariantsCard variants={p.variants} onChange={v => set('variants', v)} />
          <Card title="Product details"><div className="grid gap-4 md:grid-cols-2">
            {text('ingredients', 'Ingredients', true)}{text('howToUse', 'How to use', true)}
            {text('skinType', 'Skin type')}{text('hairType', 'Hair type')}{text('fragranceNotes', 'Fragrance notes')}{text('countryOfOrigin', 'Country of origin')}
            {text('expiryInfo', 'Expiry information')}{text('warnings', 'Warnings', true)}
          </div></Card>
        </div>
        <div className="space-y-6">
          <Card title="Visibility"><div className="space-y-3">
            {([['active', 'Active (visible in store)'], ['featured', 'Featured on homepage'], ['bestSeller', 'Best seller'], ['newArrival', 'New arrival'], ['trending', 'Trending']] as const).map(([k, l]) => <label key={k} className="flex items-center justify-between text-sm">{l}<Switch checked={p[k]} onCheckedChange={v => set(k, v)} /></label>)}
          </div></Card>
          <Card title="Organisation"><div className="space-y-4">
            <Field label="Category"><Select value={p.categorySlug || undefined} onValueChange={v => setP(x => ({ ...x, categorySlug: v, subcategorySlug: '' }))}><SelectTrigger><SelectValue placeholder="Choose category" /></SelectTrigger><SelectContent>{tops.map(c => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}</SelectContent></Select></Field>
            <Field label="Subcategory"><Select value={p.subcategorySlug || undefined} onValueChange={v => set('subcategorySlug', v)} disabled={!subs.length}><SelectTrigger><SelectValue placeholder="Choose subcategory" /></SelectTrigger><SelectContent>{subs.map(c => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}</SelectContent></Select></Field>
          </div></Card>
        </div>
      </div>
    </div>
  );
}

function VariantsCard({ variants, onChange }: { variants: ProductInput['variants']; onChange: (v: ProductInput['variants']) => void }) {
  const upd = (i: number, patch: Partial<ProductInput['variants'][number]>) => onChange(variants.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  return (
    <Card title="Variants, shades & colours" actions={<Button size="sm" variant="outline" onClick={() => onChange([...variants, { id: crypto.randomUUID().slice(0, 8), name: '', shade: '', color: '', stock: 0, price: null }])}><Plus className="mr-1 h-4 w-4" />Add variant</Button>}>
      {!variants.length ? <p className="text-sm text-muted-foreground">No variants — the product is sold as a single item. Add variants for shades, sizes or colours with their own stock.</p> : (
        <div className="space-y-2">
          <div className="hidden grid-cols-[1.5fr_1fr_90px_90px_100px_40px] gap-2 text-xs uppercase tracking-wider text-muted-foreground md:grid"><span>Name</span><span>Shade</span><span>Colour</span><span>Stock</span><span>Price (opt.)</span><span /></div>
          {variants.map((v, i) => (
            <div key={v.id} className="grid grid-cols-2 gap-2 md:grid-cols-[1.5fr_1fr_90px_90px_100px_40px]">
              <Input placeholder="e.g. 30ml / Ivory" value={v.name} onChange={e => upd(i, { name: e.target.value })} />
              <Input placeholder="Shade" value={v.shade ?? ''} onChange={e => upd(i, { shade: e.target.value })} />
              <Input type="color" value={v.color || '#d4b483'} onChange={e => upd(i, { color: e.target.value })} className="p-1" />
              <Input type="number" min={0} value={v.stock} onChange={e => upd(i, { stock: Math.max(0, Math.round(Number(e.target.value))) })} />
              <Input type="number" min={0} placeholder="Default" value={v.price ?? ''} onChange={e => upd(i, { price: e.target.value ? Number(e.target.value) : null })} />
              <Button size="icon" variant="ghost" aria-label="Remove" onClick={() => onChange(variants.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
