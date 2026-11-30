import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { trackOrder } from '../../lib/store.functions';
import { useSite } from '../../lib/queries';
import { money } from '../../lib/shared';
import { OrderProgress, StatusBadge, fmtDate } from '../../components/StatusBadge';

export const Route = createFileRoute('/_store/track-order')({ head: () => ({ meta: [{ title: 'Track Order — COSMATICS PREMIUM' }] }), component: Track });

function Track() {
  const { settings } = useSite();
  const [orderNumber, setOrderNumber] = useState(''); const [email, setEmail] = useState('');
  const m = useMutation({ mutationFn: () => trackOrder({ data: { orderNumber, email } }) });
  const o = m.data;
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <p className="eyebrow text-center">Where is my order?</p>
      <h1 className="display mt-2 text-center text-5xl">Track your order</h1>
      <form onSubmit={e => { e.preventDefault(); m.mutate(); }} className="mx-auto mt-10 grid max-w-xl gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <Input required placeholder="Order number" value={orderNumber} onChange={e => setOrderNumber(e.target.value)} />
        <Input required type="email" placeholder="Email used at checkout" value={email} onChange={e => setEmail(e.target.value)} />
        <Button disabled={m.isPending}>{m.isPending ? 'Checking…' : 'Track'}</Button>
      </form>
      {m.error && <p className="mt-6 text-center text-sm text-destructive">{m.error.message}</p>}
      {o && (
        <div className="mt-12 space-y-6 rounded-sm border border-border p-8">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-serif text-2xl">{o.orderNumber}</p><p className="text-sm text-muted-foreground">Placed {fmtDate(o.created)} · {money(o.total, settings.general.currencySymbol)}</p></div><div className="flex gap-2"><StatusBadge status={o.status} /><StatusBadge status={o.paymentStatus} /></div></div>
          <OrderProgress status={o.status} />
          {o.trackingReference && <p className="text-sm">Courier tracking reference: <b>{o.trackingReference}</b></p>}
          <ul className="text-sm text-muted-foreground">{o.items.map((i, k) => <li key={k}>{i.name}{i.variantName && ` · ${i.variantName}`} × {i.quantity}</li>)}</ul>
          <ol className="space-y-2 border-l border-border pl-5 text-sm">{[...o.history].reverse().map((h, k) => <li key={k}><b>{h.status}</b> <span className="text-muted-foreground">— {fmtDate(h.at, true)}{h.note && ` · ${h.note}`}</span></li>)}</ol>
        </div>
      )}
    </div>
  );
}
