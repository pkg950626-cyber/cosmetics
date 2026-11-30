import { useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { toast } from 'sonner';
import { Loader2, Upload } from 'lucide-react';
import { useUpload } from 'zitejs/upload';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Alert, AlertDescription } from '@project/components/ui/alert';
import { cn } from '@project/components/lib/utils';
import { useSite, useMe } from '../../../lib/queries';
import { useQuote } from '../../../lib/useQuote';
import { cartStore } from '../../../lib/local';
import { placeOrder } from '../../../lib/account.functions';
import { money } from '../../../lib/shared';
import { WhatsAppButton } from '../../../components/store/WhatsApp';

export const Route = createFileRoute('/_store/_auth/checkout')({ head: () => ({ meta: [{ title: 'Checkout — COSMATICS PREMIUM' }] }), component: Checkout });

const schema = z.object({
  fullName: z.string().min(2, { error: 'Enter your full name' }), phone: z.string().min(7, { error: 'Enter a valid phone number' }),
  address: z.string().min(5, { error: 'Enter your delivery address' }), city: z.string().min(2, { error: 'Enter your city' }),
});

function Checkout() {
  const { settings, shippingZones, paymentMethods } = useSite();
  const me = useMe();
  const sym = settings.general.currencySymbol;
  const addr = me?.addresses[0];
  const [form, setForm] = useState({ fullName: addr?.fullName ?? me?.fullName ?? '', phone: addr?.phone ?? me?.phone ?? '', address: addr?.address ?? '', city: addr?.city ?? '', notes: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [zoneId, setZoneId] = useState(shippingZones[0]?.id);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<string>();
  const [methodId, setMethodId] = useState(paymentMethods[0]?.id);
  const [reference, setReference] = useState('');
  const [proofUrl, setProofUrl] = useState<string>();
  const { upload, isUploading } = useUpload();
  const { items, data } = useQuote(coupon, zoneId);
  const method = paymentMethods.find(m => m.id === methodId);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const place = useMutation({
    mutationFn: () => placeOrder({ data: { items, coupon, zoneId: zoneId!, paymentMethodId: methodId!, ...form, paymentReference: reference || undefined, paymentProofUrl: proofUrl } }),
    onSuccess: async r => { cartStore.write([]); await qc.invalidateQueries({ queryKey: ['orders'] }); toast.success(`Order ${r.orderNumber} placed`); navigate({ to: '/account/orders/$orderNumber', params: { orderNumber: r.orderNumber }, search: { placed: true } }); },
    onError: e => toast.error(e.message),
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = schema.safeParse(form);
    if (!r.success) { setErrors(Object.fromEntries(r.error.issues.map(i => [i.path[0], i.message]))); return; }
    setErrors({});
    if (!zoneId) return toast.error('Choose a delivery zone');
    if (!methodId) return toast.error('Choose a payment method');
    place.mutate();
  };
  const onFile = async (f?: File) => {
    if (!f) return;
    if (!/^image\/|application\/pdf/.test(f.type) || f.size > 8 * 1024 * 1024) return toast.error('Upload an image or PDF under 8 MB');
    try { setProofUrl((await upload(f)).url); toast.success('Proof uploaded'); } catch { toast.error('Upload failed'); }
  };
  if (!items.length) return <div className="py-32 text-center"><p className="display text-4xl">Your bag is empty</p><Link to="/shop" className="mt-6 inline-block underline">Continue shopping</Link></div>;
  const field = (k: keyof typeof form, label: string, area = false) => (
    <div className="space-y-1.5"><Label>{label}</Label>
      {area ? <Textarea value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} /> : <Input value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} />}
      {errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>}</div>
  );
  return (
    <form onSubmit={submit} className="mx-auto grid max-w-7xl gap-12 px-4 py-12 md:px-8 lg:grid-cols-[1fr_400px]">
      <div className="space-y-10">
        <h1 className="display text-5xl">Checkout</h1>
        <Step n={1} title="Delivery details">
          {me && me.addresses.length > 1 && <div className="mb-4 flex flex-wrap gap-2">{me.addresses.map(a => <button type="button" key={a.id} onClick={() => setForm(f => ({ ...f, fullName: a.fullName, phone: a.phone, address: a.address, city: a.city }))} className="rounded-full border border-border px-3 py-1 text-xs">{a.label}</button>)}</div>}
          <div className="grid gap-4 md:grid-cols-2">{field('fullName', 'Full name')}{field('phone', 'Phone')}</div>
          <div className="mt-4 grid gap-4">{field('address', 'Address', true)}{field('city', 'City')}{field('notes', 'Order notes (optional)', true)}</div>
        </Step>
        <Step n={2} title="Delivery">
          {!shippingZones.length ? <Alert><AlertDescription>Delivery zones have not been configured yet. Please contact the store to place your order.</AlertDescription></Alert> :
            <div className="grid gap-3">{shippingZones.map(z => <Choice key={z.id} active={z.id === zoneId} onClick={() => setZoneId(z.id)} title={z.name} meta={z.charge ? money(z.charge, sym) : 'Free'} sub={[z.estimatedTime, z.freeThreshold ? `Free over ${money(z.freeThreshold, sym)}` : ''].filter(Boolean).join(' · ')} />)}</div>}
        </Step>
        <Step n={3} title="Payment">
          {!paymentMethods.length ? <Alert><AlertDescription>No payment methods are enabled yet. The store owner needs to configure them before orders can be placed.</AlertDescription></Alert> :
            <div className="grid gap-3">{paymentMethods.map(m => <Choice key={m.id} active={m.id === methodId} onClick={() => setMethodId(m.id)} title={m.name} logo={m.logoUrl} sub={m.isCod ? 'Pay when your order arrives' : 'Manual transfer — verified by our team'} />)}</div>}
          {method && !method.isCod && (
            <div className="mt-6 space-y-4 rounded-sm border border-accent/40 bg-secondary/50 p-6 text-sm">
              <p className="eyebrow">How to pay</p>
              {method.accountHolder && <p><span className="text-muted-foreground">Account holder:</span> {method.accountHolder}</p>}
              {method.accountDetails && <p className="whitespace-pre-line font-medium">{method.accountDetails}</p>}
              {method.instructions && <p className="whitespace-pre-line text-muted-foreground">{method.instructions}</p>}
              {method.qrCodeUrl && <img src={method.qrCodeUrl} alt="Payment QR code" className="h-40 w-40 rounded-sm border border-border bg-white object-contain p-2" />}
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1.5"><Label>Transaction reference{method.requiresProof ? '' : ' (optional)'}</Label><Input value={reference} onChange={e => setReference(e.target.value)} placeholder="e.g. TRX123456" /></div>
                <div className="space-y-1.5"><Label>Payment proof</Label>
                  <label className="flex h-10 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 text-muted-foreground">
                    {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}{proofUrl ? 'Uploaded ✓' : 'Upload screenshot'}
                    <input type="file" accept="image/*,application/pdf" className="hidden" onChange={e => onFile(e.target.files?.[0])} />
                  </label></div>
              </div>
              <p className="text-xs text-muted-foreground">You can also submit payment details later from your order page. Your order is processed only after we verify payment.</p>
            </div>
          )}
        </Step>
      </div>
      <aside className="h-fit space-y-4 rounded-sm bg-secondary/60 p-8 lg:sticky lg:top-28">
        <p className="eyebrow">Order summary</p>
        {data?.lines.map(l => <div key={l.productId + (l.variantId ?? '')} className="flex justify-between gap-3 text-sm"><span>{l.name}{l.variantName && ` · ${l.variantName}`} × {l.quantity}</span><span>{money(l.price * l.quantity, sym)}</span></div>)}
        <div className="flex gap-2 pt-2"><Input placeholder="Coupon code" value={couponInput} onChange={e => setCouponInput(e.target.value.toUpperCase())} /><Button type="button" variant="outline" onClick={() => setCoupon(couponInput || undefined)}>Apply</Button></div>
        {coupon && data?.couponError && <p className="text-xs text-destructive">{data.couponError}</p>}
        <div className="space-y-2 border-t border-border pt-4 text-sm">
          <Row k="Subtotal" v={money(data?.subtotal ?? 0, sym)} />
          {!!data?.discount && <Row k={`Discount (${coupon})`} v={`− ${money(data.discount, sym)}`} />}
          <Row k="Delivery" v={data?.shipping ? money(data.shipping, sym) : 'Free'} />
          {!!data?.tax && <Row k="Tax" v={money(data.tax, sym)} />}
          <div className="flex justify-between border-t border-border pt-3 text-lg font-semibold"><span>Total</span><span>{money(data?.total ?? 0, sym)}</span></div>
        </div>
        {data?.problems.map(p => <p key={p} className="text-sm text-destructive">{p}</p>)}
        <Button size="lg" className="w-full rounded-sm text-xs uppercase tracking-[0.25em]" disabled={place.isPending || isUploading || !!data?.problems.length || !paymentMethods.length || !shippingZones.length || (method?.requiresProof && !method.isCod && !reference && !proofUrl)}>
          {place.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Place order'}
        </Button>
        {method?.requiresProof && !method.isCod && !reference && !proofUrl && <p className="text-xs text-muted-foreground">This payment method requires a transaction reference or proof.</p>}
        <WhatsAppButton kind="support" label="Questions? WhatsApp us" className="w-full" />
      </aside>
    </form>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return <section><div className="mb-5 flex items-center gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">{n}</span><h2 className="font-serif text-2xl">{title}</h2></div>{children}</section>;
}
function Choice({ active, onClick, title, sub, meta, logo }: { active: boolean; onClick: () => void; title: string; sub?: string; meta?: string; logo?: string }) {
  return <button type="button" onClick={onClick} className={cn('flex items-center gap-4 rounded-sm border p-4 text-left transition', active ? 'border-primary ring-1 ring-primary' : 'border-border hover:border-foreground')}>
    <span className={cn('h-4 w-4 rounded-full border-2', active ? 'border-primary bg-primary' : 'border-border')} />
    {logo && <img src={logo} alt="" className="h-8 w-8 rounded object-contain" />}
    <span className="flex-1"><span className="block font-medium">{title}</span>{sub && <span className="text-xs text-muted-foreground">{sub}</span>}</span>
    {meta && <span className="text-sm font-medium">{meta}</span>}
  </button>;
}
function Row({ k, v }: { k: string; v: string }) { return <div className="flex justify-between"><span className="text-muted-foreground">{k}</span><span>{v}</span></div>; }
