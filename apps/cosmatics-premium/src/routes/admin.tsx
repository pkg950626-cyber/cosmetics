import { createFileRoute, Link, Outlet, redirect, useRouterState } from '@tanstack/react-router';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { BarChart3, Package, FolderTree, ShoppingCart, Users, ShieldCheck, CreditCard, Truck, TicketPercent, Star, LifeBuoy, Settings, History, Bell, Store, Menu, Lock , MonitorSmartphone } from 'lucide-react';
import { useState } from 'react';
import { loginHref } from 'zitejs/start';
import { Popover, PopoverContent, PopoverTrigger } from '@project/components/ui/popover';
import { Sheet, SheetContent, SheetTitle } from '@project/components/ui/sheet';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';
import { adminMarkStaffNotificationsRead } from '../lib/admin.functions';
import { adminMeQuery } from '../lib/adminQueries';
import type { Permission } from '../lib/shared';
import { fmtDate } from '../components/StatusBadge';


export const Route = createFileRoute('/admin')({
  ssr: 'data-only',
  beforeLoad: ({ context, location }) => {
    if (!context.user) throw redirect({ href: loginHref(location.href), reloadDocument: true });
    return { user: context.user };
  },
  loader: ({ context }) => context.queryClient.query(adminMeQuery),
  head: () => ({ meta: [{ title: 'Owner Panel — COSMATICS PREMIUM' }, { name: 'robots', content: 'noindex' }] }),
  errorComponent: () => (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <Lock className="h-10 w-10 text-accent" /><h1 className="display text-4xl">Staff access only</h1>
      <p className="max-w-md text-muted-foreground">Your account does not have owner panel permissions. Ask a store owner to assign you a staff role.</p>
      <Button asChild variant="outline"><Link to="/">Back to the store</Link></Button>
    </div>
  ),
  component: AdminLayout,
});

const NAV: { to: string; label: string; icon: typeof Package; perm: Permission }[] = [
  { to: '/admin', label: 'Dashboard', icon: BarChart3, perm: 'dashboard' }, { to: '/admin/orders', label: 'Orders', icon: ShoppingCart, perm: 'orders' },
  { to: '/admin/products', label: 'Products', icon: Package, perm: 'products' }, { to: '/admin/categories', label: 'Categories', icon: FolderTree, perm: 'categories' },
  { to: '/admin/customers', label: 'Customers & Staff', icon: Users, perm: 'customers' }, { to: '/admin/roles', label: 'Roles', icon: ShieldCheck, perm: 'roles' },
  { to: '/admin/payments', label: 'Payment Methods', icon: CreditCard, perm: 'payments' }, { to: '/admin/shipping', label: 'Shipping', icon: Truck, perm: 'shipping' },
  { to: '/admin/coupons', label: 'Coupons', icon: TicketPercent, perm: 'coupons' }, { to: '/admin/reviews', label: 'Reviews', icon: Star, perm: 'reviews' },
  { to: '/admin/support', label: 'Support', icon: LifeBuoy, perm: 'support' }, { to: '/admin/settings', label: 'Settings', icon: Settings, perm: 'settings' },
  { to: '/admin/activity', label: 'Activity Log', icon: History, perm: 'activity' }, { to: '/admin/preview', label: 'Live Preview', icon: MonitorSmartphone, perm: 'dashboard' },
];

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const { data: me } = useSuspenseQuery(adminMeQuery);
  const path = useRouterState({ select: s => s.location.pathname });
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.filter(n => me.permissions.includes(n.perm) || (n.to === '/admin/customers' && me.permissions.includes('roles'))).map(n => {
        const active = n.to === '/admin' ? path === '/admin' || path === '/admin' : path.startsWith(n.to);
        return <Link key={n.to} to={n.to as '/admin'} onClick={onNavigate} className={cn('flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent', active && 'bg-sidebar-accent font-medium text-sidebar-foreground')}><n.icon className="h-4 w-4" />{n.label}</Link>;
      })}
    </nav>
  );
}

function AdminLayout() {
  const { data: me } = useSuspenseQuery(adminMeQuery);
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar p-4 lg:flex">
        <Link to="/" className="mb-6 px-3 font-serif text-xl tracking-[0.15em]">COSMATICS<span className="text-accent"> PREMIUM</span><span className="mt-1 block font-sans text-[10px] uppercase tracking-[0.3em] text-muted-foreground">Owner panel</span></Link>
        <div className="flex-1 overflow-y-auto"><Nav /></div>
        <div className="border-t border-sidebar-border pt-3 text-xs"><p className="truncate font-medium">{me.email}</p><p className="text-muted-foreground">{me.role}</p></div>
      </aside>
      <Sheet open={open} onOpenChange={setOpen}><SheetContent side="left" className="w-64 bg-sidebar"><SheetTitle className="font-serif">Owner panel</SheetTitle><div className="mt-4"><Nav onNavigate={() => setOpen(false)} /></div></SheetContent></Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur md:px-8">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Menu"><Menu className="h-5 w-5" /></button>
          <div className="ml-auto flex items-center gap-2"><Notifications /><Button asChild variant="ghost" size="sm"><Link to="/"><Store className="mr-2 h-4 w-4" />View store</Link></Button></div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-8"><Outlet /></main>
      </div>
    </div>
  );
}

function Notifications() {
  const { data: me } = useSuspenseQuery(adminMeQuery);
  const qc = useQueryClient();
  const m = useMutation({ mutationFn: () => adminMarkStaffNotificationsRead(), onSuccess: () => qc.invalidateQueries({ queryKey: ['profiles', 'adminMe'] }) });
  const n = me.notifications;
  return (
    <Popover>
      <PopoverTrigger asChild><button className="relative rounded-full p-2 hover:bg-secondary" aria-label="Notifications"><Bell className="h-5 w-5" />{n.length > 0 && <span className="absolute right-0.5 top-0.5 h-4 min-w-4 rounded-full bg-accent px-1 text-[10px] font-bold">{n.length}</span>}</button></PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-border p-3"><p className="text-sm font-medium">Notifications</p>{n.length > 0 && <button className="text-xs underline" onClick={() => m.mutate()}>Mark all read</button>}</div>
        <div className="max-h-80 overflow-y-auto">{!n.length ? <p className="p-6 text-center text-sm text-muted-foreground">No new notifications</p> : n.map(x => <a key={x.id} href={x.link} className="block border-b border-border p-3 text-sm hover:bg-secondary"><p className="font-medium">{x.title}</p><p className="text-muted-foreground">{x.message}</p><p className="mt-1 text-xs text-muted-foreground">{fmtDate(x.created, true)}</p></a>)}</div>
      </PopoverContent>
    </Popover>
  );
}
