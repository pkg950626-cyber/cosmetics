import { createFileRoute, Link, Outlet } from '@tanstack/react-router';
import { LayoutGrid, Package, MapPin, Heart, LifeBuoy, Bell, Settings, LogOut, LayoutDashboard } from 'lucide-react';
import { logout } from 'zitejs/auth';
import { Alert, AlertDescription } from '@project/components/ui/alert';
import { useMe } from '../../../lib/queries';

export const Route = createFileRoute('/_store/_auth/account')({ head: () => ({ meta: [{ title: 'My Account — COSMATICS PREMIUM' }] }), component: AccountLayout });

const NAV = [
  { to: '/account', label: 'Overview', icon: LayoutGrid, exact: true }, { to: '/account/orders', label: 'My Orders', icon: Package },
  { to: '/wishlist', label: 'Wishlist', icon: Heart }, { to: '/account/addresses', label: 'Addresses', icon: MapPin },
  { to: '/account/notifications', label: 'Notifications', icon: Bell }, { to: '/account/support', label: 'Support', icon: LifeBuoy },
  { to: '/account/settings', label: 'Settings', icon: Settings },
] as const;

function AccountLayout() {
  const me = useMe();
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 md:px-8">
      <p className="eyebrow">My account</p>
      <h1 className="display mt-2 text-5xl">Hello{me?.fullName ? `, ${me.fullName.split(' ')[0]}` : ''}</h1>
      {me?.suspended && <Alert variant="destructive" className="mt-6"><AlertDescription>Your account is suspended. You can view past orders but cannot place new ones. Please contact support.</AlertDescription></Alert>}
      <div className="mt-10 grid gap-10 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {NAV.map(n => (
            <Link key={n.to} to={n.to} activeOptions={{ exact: 'exact' in n }} className="flex shrink-0 items-center gap-3 rounded-sm px-3 py-2.5 text-sm text-muted-foreground hover:bg-secondary [&.active]:bg-secondary [&.active]:font-medium [&.active]:text-foreground">
              <n.icon className="h-4 w-4" />{n.label}
            </Link>
          ))}
          {me?.permissions.length ? <Link to="/admin" className="flex shrink-0 items-center gap-3 rounded-sm px-3 py-2.5 text-sm text-accent hover:bg-secondary"><LayoutDashboard className="h-4 w-4" />Owner panel</Link> : null}
          <button onClick={() => logout()} className="flex shrink-0 items-center gap-3 rounded-sm px-3 py-2.5 text-sm text-muted-foreground hover:bg-secondary"><LogOut className="h-4 w-4" />Sign out</button>
        </nav>
        <div className="min-w-0"><Outlet /></div>
      </div>
    </div>
  );
}
