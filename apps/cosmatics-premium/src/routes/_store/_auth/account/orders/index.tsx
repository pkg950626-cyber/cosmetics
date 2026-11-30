import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { Skeleton } from '@project/components/ui/skeleton';
import { listMyOrders } from '../../../../../lib/account.functions';
import { useSite } from '../../../../../lib/queries';
import { money } from '../../../../../lib/shared';
import { StatusBadge, fmtDate } from '../../../../../components/StatusBadge';

const q = queryOptions({ queryKey: ['orders', 'mine'], queryFn: () => listMyOrders() });

export const Route = createFileRoute('/_store/_auth/account/orders/')({
  loader: ({ context }) => context.queryClient.query(q),
  pendingComponent: () => <Skeleton className="h-64" />,
  component: Orders,
});

function Orders() {
  const { data: orders } = useSuspenseQuery(q);
  const { settings } = useSite();
  if (!orders.length) return <div className="rounded-sm border border-dashed border-border py-16 text-center"><p className="display text-3xl">No orders yet</p><Link to="/shop" className="mt-4 inline-block text-sm underline">Discover the collection</Link></div>;
  return (
    <div>
      <h2 className="font-serif text-3xl">Order history</h2>
      <div className="mt-6 divide-y divide-border rounded-sm border border-border">
        {orders.map(o => (
          <Link key={o.id} to="/account/orders/$orderNumber" params={{ orderNumber: o.orderNumber }} className="grid grid-cols-2 items-center gap-3 p-5 hover:bg-secondary/50 md:grid-cols-5">
            <div><p className="font-medium">{o.orderNumber}</p><p className="text-xs text-muted-foreground">{fmtDate(o.created)}</p></div>
            <p className="text-sm text-muted-foreground">{o.items.reduce((s, i) => s + i.quantity, 0)} items</p>
            <StatusBadge status={o.status} className="w-fit" />
            <StatusBadge status={o.paymentStatus} className="w-fit" />
            <p className="text-right font-medium">{money(o.total, settings.general.currencySymbol)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
