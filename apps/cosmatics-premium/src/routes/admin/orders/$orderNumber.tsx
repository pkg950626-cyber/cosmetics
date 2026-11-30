import { useState } from 'react';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Check, Printer, X } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { adminGetOrder, adminUpdateOrder, adminVerifyPayment } from '../../../lib/admin.functions';
import { ORDER_STATUSES, money, waLink } from '../../../lib/shared';
import { useSite } from '../../../lib/queries';
import { Card, Field, PageHeader } from '../../../components/admin/kit';
import { OrderProgress, StatusBadge, fmtDate } from '../../../components/StatusBadge';

const orderQ = (n: string) => queryOptions({ queryKey: ['orders', 'admin', n], queryFn: () => adminGetOrder({ data: { orderNumber: n } }) });

export const Route = createFileRoute('/admin/orders/$orderNumber')({
  loader: async ({ context, params }) => { const o = await context.queryClient.query(orderQ(params.orderNumber)); if (!o) throw notFound(); },
  pendingComponent: () => <Skeleton className="h-96" />,
  notFoundComponent: () => <p className="py-20 text-center">Order not found. <Link to="/admin/orders" className="underline">Back</Link></p>,
  component: OrderAdmin,
});

function OrderAdmin() {
  const { orderNumber } = Route.useParams();
  const { data } = useSuspenseQuery(orderQ(orderNumber));
  const o = data!;
  const qc = useQueryClient();
  const [status, setStatus] = useState<(typeof ORDER_STATUSES)[number]>(o.status as (typeof ORDER_STATUSES)[number]);
  const [tracking, setTracking] = useState(o.trackingReference);
  const [note, setNote] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['orders'] });
  const update = useMutation({ mutationFn: () => adminUpdateOrder({ data: { orderNumber, status, trackingReference: tracking, note: note || undefined } }), onSuccess: () => { toast.success('Order updated — customer notified'); setNote(''); return refresh(); }, onError: e => toast.error(e.message) });
  const verify = useMutation({ mutationFn: (approve: boolean) => adminVerifyPayment({ data: { orderNumber, approve, note: note || undefined } }), onSuccess: (_d, approve) => { toast.success(approve ? 'Payment verified' : 'Payment rejected'); setNote(''); return refresh().then(() => qc.invalidateQueries({ queryKey: ['orders', 'admin', orderNumber] })); }, onError: e => toast.error(e.message) });
  const { settings } = useSite();
  const wa = waLink({ ...settings.whatsapp, enabled: true, number: o.phone, countryCode: settings.whatsapp.countryCode }, `Hello ${o.customerName}, an update on your order ${o.orderNumber}: it is now ${o.status}.`);
  return (
    <div>
      <Link to="/admin/orders" className="mb-4 inline-flex items-center text-sm text-muted-foreground print:hidden"><ArrowLeft className="mr-1 h-4 w-4" />Orders</Link>
      <PageHeader title={`Order ${o.orderNumber}`} description={`Placed ${fmtDate(o.created, true)}`} actions={<><StatusBadge status={o.status} /><StatusBadge status={o.paymentStatus} /><Button variant="outline" size="sm" onClick={() => window.print()} className="print:hidden"><Printer className="mr-2 h-4 w-4" />Invoice</Button></>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card><OrderProgress status={o.status} /></Card>
          <Card title="Items">
            {o.items.map(i => <div key={i.productId + (i.variantId ?? '')} className="flex justify-between border-b border-border py-2 text-sm last:border-0"><span>{i.name}{i.variantName && ` · ${i.variantName}`} × {i.quantity}</span><span>{money(i.price * i.quantity)}</span></div>)}
            <div className="mt-3 space-y-1 text-sm">{[['Subtotal', o.subtotal], [`Discount ${o.couponCode}`, -o.discount], ['Delivery', o.shipping], ['Tax', o.tax]].filter(([, v]) => v).map(([k, v]) => <div key={k as string} className="flex justify-between text-muted-foreground"><span>{k}</span><span>{money(v as number)}</span></div>)}<div className="flex justify-between pt-2 text-base font-semibold"><span>Total</span><span>{money(o.total)}</span></div></div>
          </Card>
          <div className="grid gap-6 md:grid-cols-2">
            <Card title="Customer"><div className="space-y-1 text-sm"><p className="font-medium">{o.customerName}</p><p>{o.customerEmail}</p><p>{o.phone}</p><p className="whitespace-pre-line">{o.address}</p><p>{o.city} · {o.shippingZone}</p>{o.notes && <p className="mt-2 rounded bg-secondary p-2 text-xs">Note: {o.notes}</p>}{wa && <a href={wa} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs underline print:hidden">Message customer on WhatsApp</a>}</div></Card>
            <Card title="Payment"><div className="space-y-1 text-sm"><p>{o.paymentMethod}</p><StatusBadge status={o.paymentStatus} />{o.paymentReference && <p>Reference: <b>{o.paymentReference}</b></p>}{o.paymentProofUrl && <a href={o.paymentProofUrl} target="_blank" rel="noreferrer"><img src={o.paymentProofUrl} alt="Payment proof" className="mt-2 max-h-48 rounded border border-border object-contain" /></a>}</div></Card>
          </div>
          <Card title="Timeline"><ol className="space-y-2 border-l border-border pl-4 text-sm">{[...o.history].reverse().map((h, i) => <li key={i}><b>{h.status}</b> <span className="text-muted-foreground">· {fmtDate(h.at, true)}{h.note && ` — ${h.note}`}</span></li>)}</ol></Card>
        </div>
        <div className="space-y-6 print:hidden">
          {['Submitted', 'Unpaid', 'Rejected'].includes(o.paymentStatus) && (
            <Card title="Verify payment"><p className="mb-3 text-sm text-muted-foreground">{o.paymentStatus === 'Submitted' ? 'Check the reference/proof against your account before approving.' : 'No payment details submitted yet. You can still verify if you received payment.'}</p>
              <div className="flex gap-2"><Button className="flex-1" disabled={verify.isPending} onClick={() => verify.mutate(true)}><Check className="mr-1 h-4 w-4" />Verify</Button><Button variant="outline" className="flex-1" disabled={verify.isPending} onClick={() => verify.mutate(false)}><X className="mr-1 h-4 w-4" />Reject</Button></div></Card>
          )}
          <Card title="Update order"><div className="space-y-4">
            <Field label="Status"><Select value={status} onValueChange={v => setStatus(v as typeof status)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ORDER_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></Field>
            <Field label="Tracking reference"><Input value={tracking} onChange={e => setTracking(e.target.value)} placeholder="Courier tracking number" /></Field>
            <Field label="Note to customer (optional)" hint="Also used as the reason when rejecting a payment."><Input value={note} onChange={e => setNote(e.target.value)} /></Field>
            {['Cancelled', 'Refunded'].includes(status) && status !== o.status && <p className="text-xs text-amber-700">Stock for these items will be returned to inventory.</p>}
            <Button className="w-full" disabled={update.isPending} onClick={() => update.mutate()}>Save & notify customer</Button>
          </div></Card>
        </div>
      </div>
    </div>
  );
}
