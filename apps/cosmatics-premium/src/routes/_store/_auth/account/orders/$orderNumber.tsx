import { useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { toast } from 'sonner';
import { CheckCircle2, Printer, Upload, Loader2 } from 'lucide-react';
import { useUpload } from 'zitejs/upload';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@project/components/ui/alert-dialog';
import { cancelMyOrder, getMyOrder, submitPaymentProof } from '../../../../../lib/account.functions';
import { useSite } from '../../../../../lib/queries';
import { money } from '../../../../../lib/shared';
import { OrderProgress, StatusBadge, fmtDate } from '../../../../../components/StatusBadge';
import { WhatsAppButton } from '../../../../../components/store/WhatsApp';

const orderQ = (n: string) => queryOptions({ queryKey: ['orders', 'detail', n], queryFn: () => getMyOrder({ data: { orderNumber: n } }) });

export const Route = createFileRoute('/_store/_auth/account/orders/$orderNumber')({
  validateSearch: z.object({ placed: z.boolean().optional() }),
  loader: ({ context, params }) => context.queryClient.query(orderQ(params.orderNumber)),
  pendingComponent: () => <Skeleton className="h-96" />,
  errorComponent: () => <div className="py-16 text-center"><p className="display text-3xl">Order not found</p><Link to="/account/orders" className="mt-4 inline-block underline">Back to orders</Link></div>,
  component: OrderDetail,
});

function OrderDetail() {
  const { orderNumber } = Route.useParams();
  const { placed } = Route.useSearch();
  const { data: o } = useSuspenseQuery(orderQ(orderNumber));
  const { settings } = useSite();
  const sym = settings.general.currencySymbol;
  const qc = useQueryClient();
  const cancel = useMutation({ mutationFn: () => cancelMyOrder({ data: { orderNumber } }), onSuccess: () => { toast.success('Order cancelled'); return qc.invalidateQueries({ queryKey: ['orders'] }); }, onError: e => toast.error(e.message) });
  const waMsg = settings.whatsapp.orderMessage.replace('{order}', o.orderNumber).replace('{total}', money(o.total, sym));
  return (
    <div className="space-y-8 print:space-y-4">
      {placed && <div className="flex items-start gap-4 rounded-sm border border-accent/50 bg-secondary/60 p-6 print:hidden"><CheckCircle2 className="h-6 w-6 text-accent" /><div><p className="font-serif text-2xl">Thank you — your order is placed</p><p className="mt-1 text-sm text-muted-foreground">{o.payment?.isCod ? 'We will confirm and prepare it shortly.' : 'We process your order once payment is verified.'}</p><WhatsAppButton kind="order" message={waMsg} label="Send confirmation on WhatsApp" className="mt-4" /></div></div>}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><Link to="/account/orders" className="text-xs uppercase tracking-widest text-muted-foreground print:hidden">← All orders</Link><h2 className="display mt-2 text-4xl">Order {o.orderNumber}</h2><p className="text-sm text-muted-foreground">Placed {fmtDate(o.created, true)}</p></div>
        <div className="flex gap-2 print:hidden">
          <Button variant="outline" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Invoice</Button>
          {['Pending', 'Payment Submitted'].includes(o.status) && (
            <AlertDialog><AlertDialogTrigger asChild><Button variant="outline">Cancel order</Button></AlertDialogTrigger>
              <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Cancel this order?</AlertDialogTitle><AlertDialogDescription>This cannot be undone. If you already paid, our team will contact you about a refund.</AlertDialogDescription></AlertDialogHeader>
                <AlertDialogFooter><AlertDialogCancel>Keep order</AlertDialogCancel><AlertDialogAction onClick={() => cancel.mutate()}>Cancel order</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
          )}
        </div>
      </div>
      <div className="rounded-sm border border-border p-6"><div className="mb-4 flex flex-wrap gap-2"><StatusBadge status={o.status} /><StatusBadge status={o.paymentStatus} />{o.trackingReference && <span className="text-sm">Tracking: <b>{o.trackingReference}</b></span>}</div><OrderProgress status={o.status} /></div>
      {o.payment && !o.payment.isCod && ['Unpaid', 'Rejected'].includes(o.paymentStatus) && <PaymentBox orderNumber={o.orderNumber} payment={o.payment} rejected={o.paymentStatus === 'Rejected'} total={money(o.total, sym)} />}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-sm border border-border p-6 text-sm"><p className="eyebrow mb-3">Delivery</p><p className="font-medium">{o.customerName}</p><p>{o.phone}</p><p className="whitespace-pre-line">{o.address}</p><p>{o.city}</p><p className="mt-2 text-muted-foreground">{o.shippingZone}</p></div>
        <div className="rounded-sm border border-border p-6 text-sm"><p className="eyebrow mb-3">Payment</p><p>{o.paymentMethod}</p>{o.paymentReference && <p className="text-muted-foreground">Ref: {o.paymentReference}</p>}{o.paymentProofUrl && <a href={o.paymentProofUrl} target="_blank" rel="noreferrer" className="underline">View proof</a>}</div>
      </div>
      <div className="rounded-sm border border-border">
        {o.items.map(i => <div key={i.productId + (i.variantId ?? '')} className="flex justify-between gap-4 border-b border-border p-4 text-sm last:border-0"><span>{i.slug ? <Link to="/product/$slug" params={{ slug: i.slug }} className="hover:underline">{i.name}</Link> : i.name}{i.variantName && ` · ${i.variantName}`} × {i.quantity}</span><span>{money(i.price * i.quantity, sym)}</span></div>)}
        <div className="space-y-1 bg-secondary/50 p-4 text-sm">
          <Line k="Subtotal" v={money(o.subtotal, sym)} />{o.discount > 0 && <Line k={`Discount ${o.couponCode}`} v={`− ${money(o.discount, sym)}`} />}
          <Line k="Delivery" v={money(o.shipping, sym)} />{o.tax > 0 && <Line k="Tax" v={money(o.tax, sym)} />}
          <div className="flex justify-between pt-2 text-base font-semibold"><span>Total</span><span>{money(o.total, sym)}</span></div>
        </div>
      </div>
      <div><p className="eyebrow mb-3">Timeline</p><ol className="space-y-3 border-l border-border pl-5">{[...o.history].reverse().map((h, i) => <li key={i} className="text-sm"><p className="font-medium">{h.status}</p><p className="text-xs text-muted-foreground">{fmtDate(h.at, true)}{h.note && ` — ${h.note}`}</p></li>)}</ol></div>
    </div>
  );
}
function Line({ k, v }: { k: string; v: string }) { return <div className="flex justify-between"><span className="text-muted-foreground">{k}</span><span>{v}</span></div>; }

function PaymentBox({ orderNumber, payment, rejected, total }: { orderNumber: string; payment: NonNullable<Awaited<ReturnType<typeof getMyOrder>>['payment']>; rejected: boolean; total: string }) {
  const [ref, setRef] = useState(''); const [proof, setProof] = useState<string>();
  const { upload, isUploading } = useUpload();
  const qc = useQueryClient();
  const m = useMutation({ mutationFn: () => submitPaymentProof({ data: { orderNumber, reference: ref, proofUrl: proof } }), onSuccess: () => { toast.success('Payment details submitted for verification'); return qc.invalidateQueries({ queryKey: ['orders'] }); }, onError: e => toast.error(e.message) });
  return (
    <div className="rounded-sm border border-accent/50 bg-secondary/40 p-6 text-sm print:hidden">
      <p className="font-serif text-2xl">{rejected ? 'Payment could not be verified' : 'Complete your payment'}</p>
      <p className="mt-1 text-muted-foreground">Send {total} using {payment.name}, then share the transaction reference below.</p>
      <div className="mt-4 grid gap-4 md:grid-cols-[1fr_auto]">
        <div className="space-y-1">{payment.accountHolder && <p>Account holder: <b>{payment.accountHolder}</b></p>}{payment.accountDetails && <p className="whitespace-pre-line">{payment.accountDetails}</p>}{payment.instructions && <p className="whitespace-pre-line text-muted-foreground">{payment.instructions}</p>}</div>
        {payment.qrCodeUrl && <img src={payment.qrCodeUrl} alt="QR" className="h-32 w-32 rounded-sm bg-white object-contain p-1" />}
      </div>
      <form onSubmit={e => { e.preventDefault(); if (ref.trim().length < 3) return toast.error('Enter the transaction reference'); m.mutate(); }} className="mt-4 flex flex-wrap gap-2">
        <Input className="max-w-xs" placeholder="Transaction reference" value={ref} onChange={e => setRef(e.target.value)} />
        <label className="flex h-10 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3">{isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}{proof ? 'Proof attached ✓' : 'Attach proof'}
          <input type="file" accept="image/*,application/pdf" className="hidden" onChange={async e => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 8 * 1024 * 1024) return toast.error('Max 8 MB'); try { setProof((await upload(f)).url); } catch { toast.error('Upload failed'); } }} /></label>
        <Button disabled={m.isPending || isUploading}>Submit payment</Button>
      </form>
    </div>
  );
}
