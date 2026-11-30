import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Users, ShoppingCart, Package, Wallet, Clock, BadgeCheck, AlertTriangle, PackageX, UserPlus } from 'lucide-react';
import { Skeleton } from '@project/components/ui/skeleton';
import { adminDashboard } from '../../lib/admin.functions';
import { money } from '../../lib/shared';
import { Card, PageHeader } from '../../components/admin/kit';
import { StatusBadge, fmtDate } from '../../components/StatusBadge';

const q = queryOptions({ queryKey: ['orders', 'dashboard'], queryFn: () => adminDashboard() });

export const Route = createFileRoute('/admin/')({
  loader: ({ context }) => context.queryClient.query(q),
  pendingComponent: () => <div className="grid gap-4 md:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>,
  component: Dashboard,
});

function Dashboard() {
  const { data: d } = useSuspenseQuery(q);
  const k = d.kpi; const sym = d.currency;
  const tiles = [
    { label: 'Total revenue', value: money(k.revenue, sym), icon: Wallet, hint: 'Verified or delivered orders' }, { label: 'Total orders', value: k.orders, icon: ShoppingCart },
    { label: 'Customers', value: k.customers, icon: Users }, { label: 'Products', value: k.products, icon: Package },
    { label: 'Pending orders', value: k.pending, icon: Clock, to: '/admin/orders' }, { label: 'Awaiting payment check', value: k.pendingPayment, icon: BadgeCheck, to: '/admin/orders' },
    { label: 'Low stock', value: k.lowStock, icon: AlertTriangle, to: '/admin/products' }, { label: 'Out of stock', value: k.outOfStock, icon: PackageX, to: '/admin/products' },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Live figures from your store database." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{tiles.map(t => {
        const inner = <div className="rounded-lg border border-border bg-card p-5 transition hover:shadow-md"><div className="flex items-center justify-between"><p className="text-xs uppercase tracking-wider text-muted-foreground">{t.label}</p><t.icon className="h-4 w-4 text-accent" /></div><p className="display mt-3 text-3xl">{t.value}</p>{t.hint && <p className="mt-1 text-[11px] text-muted-foreground">{t.hint}</p>}</div>;
        return t.to ? <Link key={t.label} to={t.to as '/admin'}>{inner}</Link> : <div key={t.label}>{inner}</div>;
      })}</div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Sales — last 30 days" className="lg:col-span-2">
          {!d.sales.length ? <Empty text="No orders in the last 30 days yet." /> : <div className="h-64"><ResponsiveContainer><AreaChart data={d.sales}><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.4} /><stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" /><XAxis dataKey="day" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><Area dataKey="sales" stroke="hsl(var(--chart-1))" fill="url(#g)" strokeWidth={2} /></AreaChart></ResponsiveContainer></div>}
        </Card>
        <Card title="Best-selling categories">
          {!d.categories.length ? <Empty text="Category sales appear after your first orders." /> : <div className="h-64"><ResponsiveContainer><BarChart data={d.categories} layout="vertical"><XAxis type="number" hide /><YAxis type="category" dataKey="slug" width={100} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="revenue" fill="hsl(var(--chart-2))" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div>}
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Recent orders" className="lg:col-span-2" actions={<Link to="/admin/orders" className="text-xs underline">All orders</Link>}>
          {!d.recentOrders.length ? <Empty text="No orders yet." /> : <div className="divide-y divide-border">{d.recentOrders.map(o => <Link key={o.orderNumber} to="/admin/orders/$orderNumber" params={{ orderNumber: o.orderNumber }} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:bg-secondary/40"><span className="font-medium">{o.orderNumber}</span><span className="hidden flex-1 truncate text-muted-foreground sm:block">{o.customerName}</span><StatusBadge status={o.status} /><span className="w-28 text-right">{money(o.total, sym)}</span></Link>)}</div>}
        </Card>
        <Card title="Stock alerts">
          {!d.lowStock.length ? <Empty text="All products are well stocked." /> : <div className="space-y-2">{d.lowStock.map(p => <Link key={p.id} to="/admin/products/$id" params={{ id: p.id }} className="flex justify-between text-sm hover:underline"><span className="truncate">{p.name}</span><span className={p.stock <= 0 ? 'text-destructive' : 'text-amber-700'}>{p.stock <= 0 ? 'Out' : p.stock}</span></Link>)}</div>}
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Top products">{!d.topProducts.length ? <Empty text="No sales yet." /> : <div className="space-y-2 text-sm">{d.topProducts.map(p => <div key={p.name} className="flex justify-between"><span className="truncate">{p.name}</span><span className="text-muted-foreground">{p.qty} sold · {money(p.revenue, sym)}</span></div>)}</div>}</Card>
        <Card title="New customers"><div className="flex items-center gap-3"><UserPlus className="h-8 w-8 text-accent" /><div><p className="display text-3xl">{k.newCustomers}</p><p className="text-xs text-muted-foreground">joined in the last 30 days</p></div></div></Card>
        <Card title="Recent activity" actions={<Link to="/admin/activity" className="text-xs underline">View log</Link>}>{!d.activity.length ? <Empty text="No admin activity yet." /> : <div className="space-y-2 text-sm">{d.activity.map((a, i) => <div key={i}><p><b>{a.action}</b> · {a.entity}</p><p className="text-xs text-muted-foreground">{a.actor} · {fmtDate(a.created, true)}</p></div>)}</div>}</Card>
      </div>
    </div>
  );
}
function Empty({ text }: { text: string }) { return <p className="py-8 text-center text-sm text-muted-foreground">{text}</p>; }
