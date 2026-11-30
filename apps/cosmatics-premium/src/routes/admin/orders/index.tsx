import { useMemo, useState } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { adminListOrders } from '../../../lib/admin.functions';
import { ORDER_STATUSES, money } from '../../../lib/shared';
import { DataTable, PageHeader, downloadFile, toCsv, type Column } from '../../../components/admin/kit';
import { StatusBadge, fmtDate } from '../../../components/StatusBadge';

const q = queryOptions({ queryKey: ['orders', 'admin'], queryFn: () => adminListOrders() });
type Row = Awaited<ReturnType<typeof adminListOrders>>[number];

export const Route = createFileRoute('/admin/orders/')({ loader: ({ context }) => context.queryClient.query(q), pendingComponent: () => <Skeleton className="h-96" />, component: Orders });

function Orders() {
  const { data } = useSuspenseQuery(q);
  const navigate = useNavigate();
  const [status, setStatus] = useState('all');
  const rows = useMemo(() => data.filter(o => status === 'all' || (status === 'verify' ? o.paymentStatus === 'Submitted' : o.status === status)).map(o => ({ ...o, id: o.orderNumber })), [data, status]);
  const columns: Column<Row & { id: string }>[] = [
    { key: 'n', header: 'Order', sort: r => r.created, cell: r => <div><p className="font-medium">{r.orderNumber}</p><p className="text-xs text-muted-foreground">{fmtDate(r.created, true)}</p></div> },
    { key: 'c', header: 'Customer', sort: r => r.customerName, cell: r => <div><p>{r.customerName}</p><p className="text-xs text-muted-foreground">{r.customerEmail}</p></div> },
    { key: 'i', header: 'Items', cell: r => r.itemCount },
    { key: 'p', header: 'Payment', cell: r => <div><StatusBadge status={r.paymentStatus} /><p className="mt-1 text-xs text-muted-foreground">{r.paymentMethod}</p></div> },
    { key: 's', header: 'Status', sort: r => r.status, cell: r => <StatusBadge status={r.status} /> },
    { key: 't', header: 'Total', sort: r => r.total, cell: r => <span className="font-medium">{money(r.total)}</span>, className: 'text-right' },
  ];
  return (
    <div>
      <PageHeader title="Orders" description="Verify payments, update progress and keep customers informed." actions={<Button variant="outline" size="sm" onClick={() => downloadFile('orders.csv', toCsv(data.map(o => ({ order: o.orderNumber, date: o.created, customer: o.customerName, email: o.customerEmail, phone: o.phone, city: o.city, status: o.status, payment: o.paymentStatus, method: o.paymentMethod, subtotal: o.subtotal, discount: o.discount, shipping: o.shipping, tax: o.tax, total: o.total }))))}><Download className="mr-2 h-4 w-4" />Export CSV</Button>} />
      <DataTable rows={rows} columns={columns} search={r => `${r.orderNumber} ${r.customerName} ${r.customerEmail} ${r.phone}`} onRowClick={r => navigate({ to: '/admin/orders/$orderNumber', params: { orderNumber: r.orderNumber } })} empty="No orders yet — they appear here as soon as customers check out."
        toolbar={<Select value={status} onValueChange={setStatus}><SelectTrigger className="w-52"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All orders</SelectItem><SelectItem value="verify">Needs payment verification</SelectItem>{ORDER_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>} />
    </div>
  );
}
