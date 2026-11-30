import { useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { updateProfile } from 'zitejs/auth';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Skeleton } from '@project/components/ui/skeleton';
import { listMyOrders, updateMyProfile } from '../../../../lib/account.functions';
import { useMe, useSite } from '../../../../lib/queries';
import { money } from '../../../../lib/shared';
import { StatusBadge, fmtDate } from '../../../../components/StatusBadge';

const myOrdersQuery = queryOptions({ queryKey: ['orders', 'mine'], queryFn: () => listMyOrders() });

export const Route = createFileRoute('/_store/_auth/account/')({ component: Overview });

function Overview() {
  const me = useMe();
  const { settings } = useSite();
  const { data: orders } = useQuery(myOrdersQuery);
  const spent = (orders ?? []).filter(o => !['Cancelled', 'Refunded'].includes(o.status)).reduce((s, o) => s + o.total, 0);
  const active = (orders ?? []).filter(o => !['Delivered', 'Cancelled', 'Refunded'].includes(o.status)).length;
  return (
    <div className="space-y-10">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Orders" value={orders ? String(orders.length) : '—'} />
        <Stat label="In progress" value={orders ? String(active) : '—'} />
        <Stat label="Total spent" value={orders ? money(spent, settings.general.currencySymbol) : '—'} />
      </div>
      <section>
        <div className="mb-4 flex items-center justify-between"><h2 className="font-serif text-2xl">Recent orders</h2><Link to="/account/orders" className="text-xs uppercase tracking-widest underline-offset-4 hover:underline">View all</Link></div>
        {!orders ? <Skeleton className="h-24" /> : !orders.length ? <p className="text-sm text-muted-foreground">No orders yet. <Link to="/shop" className="underline">Start shopping</Link></p> :
          <div className="divide-y divide-border rounded-sm border border-border">{orders.slice(0, 3).map(o => (
            <Link key={o.id} to="/account/orders/$orderNumber" params={{ orderNumber: o.orderNumber }} className="flex items-center justify-between gap-4 p-4 hover:bg-secondary/50">
              <div><p className="font-medium">{o.orderNumber}</p><p className="text-xs text-muted-foreground">{fmtDate(o.created)}</p></div>
              <StatusBadge status={o.status} /><p className="text-sm font-medium">{money(o.total, settings.general.currencySymbol)}</p>
            </Link>))}</div>}
      </section>
      {me && <ProfileForm key={me.email} me={me} />}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-sm border border-border bg-card p-6"><p className="eyebrow">{label}</p><p className="display mt-2 text-3xl">{value}</p></div>;
}

function ProfileForm({ me }: { me: NonNullable<ReturnType<typeof useMe>> }) {
  const qc = useQueryClient();
  const [fullName, setFullName] = useState(me.fullName);
  const [phone, setPhone] = useState(me.phone);
  const m = useMutation({
    mutationFn: async () => {
      if (fullName.trim().length < 2) throw new Error('Please enter your full name');
      await updateMyProfile({ data: { fullName: fullName.trim(), phone } });
      const [firstName, ...rest] = fullName.trim().split(' ');
      const { error } = await updateProfile({ firstName, lastName: rest.join(' ') });
      if (error) throw new Error(String(error.message ?? error));
    },
    onSuccess: () => { toast.success('Profile updated'); return qc.invalidateQueries({ queryKey: ['profiles'] }); },
    onError: e => toast.error(e.message),
  });
  return (
    <section className="rounded-sm border border-border p-6">
      <h2 className="font-serif text-2xl">Personal information</h2>
      <form onSubmit={e => { e.preventDefault(); m.mutate(); }} className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5"><Label>Full name</Label><Input value={fullName} onChange={e => setFullName(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Phone</Label><Input value={phone} onChange={e => setPhone(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Email</Label><Input value={me.email} disabled /></div>
        <div className="flex items-end"><Button disabled={m.isPending}>{m.isPending ? 'Saving…' : 'Save changes'}</Button></div>
      </form>
    </section>
  );
}
