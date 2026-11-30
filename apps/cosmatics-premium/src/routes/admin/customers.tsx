import { useMemo, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, Crown } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { adminListRoles, adminListUsers, adminSetUserRole, adminSetUserStatus } from '../../lib/admin.functions';
import { adminMeQuery } from '../../lib/adminQueries';
import { money } from '../../lib/shared';
import { DataTable, PageHeader, downloadFile, toCsv, type Column } from '../../components/admin/kit';
import { StatusBadge, fmtDate } from '../../components/StatusBadge';

const usersQ = queryOptions({ queryKey: ['profiles', 'admin'], queryFn: () => adminListUsers() });
const rolesQ = queryOptions({ queryKey: ['roles', 'admin'], queryFn: () => adminListRoles() });
type Row = Awaited<ReturnType<typeof adminListUsers>>[number];

export const Route = createFileRoute('/admin/customers')({
  loader: ({ context }) => Promise.all([context.queryClient.query(usersQ), context.queryClient.query(rolesQ)]),
  pendingComponent: () => <Skeleton className="h-96" />, component: Customers,
});

function Customers() {
  const { data } = useSuspenseQuery(usersQ);
  const { data: roles } = useSuspenseQuery(rolesQ);
  const { data: me } = useSuspenseQuery(adminMeQuery);
  const canRoles = me.permissions.includes('roles');
  const canCustomers = me.permissions.includes('customers');
  const qc = useQueryClient();
  const [filter, setFilter] = useState('all');
  const refresh = () => qc.invalidateQueries({ queryKey: ['profiles'] });
  const role = useMutation({ mutationFn: (v: { profileId: string; role: string }) => adminSetUserRole({ data: v }), onSuccess: () => { toast.success('Role updated'); return refresh(); }, onError: e => toast.error(e.message) });
  const status = useMutation({ mutationFn: (v: { profileId: string; status: 'Active' | 'Suspended' }) => adminSetUserStatus({ data: v }), onSuccess: () => { toast.success('Status updated'); return refresh(); }, onError: e => toast.error(e.message) });
  const rows = useMemo(() => data.filter(u => filter === 'all' || (filter === 'staff' ? u.role !== 'Customer' : filter === 'customers' ? u.role === 'Customer' : u.status === 'Suspended')), [data, filter]);
  const columns: Column<Row>[] = [
    { key: 'u', header: 'Person', sort: r => r.email, cell: r => <div><p className="flex items-center gap-1 font-medium">{r.fullName || '—'}{r.superOwner && <Crown className="h-3.5 w-3.5 text-accent" />}</p><p className="text-xs text-muted-foreground">{r.email}{r.phone && ` · ${r.phone}`}</p></div> },
    { key: 'j', header: 'Joined', sort: r => r.joined, cell: r => <span className="text-xs">{fmtDate(r.joined)}</span> },
    { key: 'o', header: 'Orders', sort: r => r.orders, cell: r => r.orders },
    { key: 's', header: 'Spent', sort: r => r.spent, cell: r => money(r.spent) },
    { key: 'r', header: 'Role', sort: r => r.role, cell: r => canRoles && !r.superOwner
      ? <Select value={r.role} onValueChange={v => role.mutate({ profileId: r.id, role: v })}><SelectTrigger className="h-8 w-44"><SelectValue /></SelectTrigger><SelectContent>{roles.filter(x => me.isSuper || x.name !== 'Super Owner').map(x => <SelectItem key={x.id} value={x.name}>{x.name}</SelectItem>)}</SelectContent></Select>
      : <span className="text-sm">{r.role}</span> },
    { key: 'st', header: 'Status', cell: r => <div className="flex items-center gap-2"><StatusBadge status={r.status} />{canCustomers && !r.superOwner && <Button size="sm" variant="ghost" onClick={() => status.mutate({ profileId: r.id, status: r.status === 'Suspended' ? 'Active' : 'Suspended' })}>{r.status === 'Suspended' ? 'Reactivate' : 'Suspend'}</Button>}</div> },
  ];
  return (
    <div>
      <PageHeader title="Customers & staff" description="Everyone who has signed in. Promote people to staff roles, revoke access or suspend accounts." actions={<Button variant="outline" size="sm" onClick={() => downloadFile('customers.csv', toCsv(data.map(({ id, superOwner, ...u }) => u)))}><Download className="mr-2 h-4 w-4" />Export</Button>} />
      <DataTable rows={rows} columns={columns} search={r => `${r.email} ${r.fullName} ${r.phone}`} empty="No one has signed in yet."
        toolbar={<Select value={filter} onValueChange={setFilter}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Everyone</SelectItem><SelectItem value="customers">Customers</SelectItem><SelectItem value="staff">Staff</SelectItem><SelectItem value="suspended">Suspended</SelectItem></SelectContent></Select>} />
      <p className="mt-4 text-xs text-muted-foreground">To make someone staff, ask them to sign in once, then assign a role here. Setting their role back to “Customer” revokes admin access immediately.</p>
    </div>
  );
}
