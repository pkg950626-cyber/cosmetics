import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Checkbox } from '@project/components/ui/checkbox';
import { Skeleton } from '@project/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { adminDeleteRole, adminListRoles, adminSaveRole } from '../../lib/admin.functions';
import { PERMISSIONS, type Permission } from '../../lib/shared';
import { Field, PageHeader } from '../../components/admin/kit';

const q = queryOptions({ queryKey: ['roles', 'admin'], queryFn: () => adminListRoles() });
type Draft = { id?: string; name: string; description: string; permissions: Permission[] };
const LABELS: Record<Permission, string> = { dashboard: 'View dashboard', products: 'Manage products & stock', categories: 'Manage categories', orders: 'Manage orders', payments: 'Payment methods & verification', customers: 'Manage customers', roles: 'Roles & staff access', settings: 'Website settings & backups', support: 'Support tickets', reviews: 'Moderate reviews', coupons: 'Coupons & promotions', shipping: 'Shipping zones', activity: 'View activity log' };

export const Route = createFileRoute('/admin/roles')({ loader: ({ context }) => context.queryClient.query(q), pendingComponent: () => <Skeleton className="h-96" />, component: Roles });

function Roles() {
  const { data } = useSuspenseQuery(q);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const save = useMutation({ mutationFn: (d: Draft) => adminSaveRole({ data: d }), onSuccess: () => { toast.success('Role saved'); setDraft(null); return qc.invalidateQueries({ queryKey: ['roles'] }); }, onError: e => toast.error(e.message) });
  const del = useMutation({ mutationFn: (id: string) => adminDeleteRole({ data: { id } }), onSuccess: () => { toast.success('Role deleted'); return qc.invalidateQueries({ queryKey: ['roles'] }); }, onError: e => toast.error(e.message) });
  return (
    <div>
      <PageHeader title="Roles & permissions" description="Every permission is enforced on the server, not just hidden in the menu." actions={<Button onClick={() => setDraft({ name: '', description: '', permissions: ['dashboard'] })}><Plus className="mr-2 h-4 w-4" />Custom role</Button>} />
      <div className="grid gap-4 md:grid-cols-2">{data.map(r => {
        const locked = ['Super Owner', 'Customer'].includes(r.name);
        return (
          <div key={r.id} className="rounded-lg border border-border bg-card p-5">
            <div className="flex items-start justify-between gap-2"><div><p className="flex items-center gap-2 font-serif text-xl">{r.name}{locked && <Lock className="h-3.5 w-3.5 text-muted-foreground" />}</p><p className="text-xs text-muted-foreground">{r.description || (r.system ? 'Built-in role' : 'Custom role')}</p></div>
              {!locked && <div className="flex"><Button size="icon" variant="ghost" aria-label="Edit" onClick={() => setDraft({ id: r.id, name: r.name, description: r.description, permissions: r.permissions as Permission[] })}><Pencil className="h-4 w-4" /></Button>{!r.system && <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => del.mutate(r.id)}><Trash2 className="h-4 w-4" /></Button>}</div>}</div>
            <div className="mt-3 flex flex-wrap gap-1">{r.permissions.length ? r.permissions.map(p => <span key={p} className="rounded-full bg-secondary px-2 py-0.5 text-[11px]">{p}</span>) : <span className="text-xs text-muted-foreground">No admin access</span>}</div>
          </div>
        );
      })}</div>
      {draft && (
        <Dialog open onOpenChange={o => !o && setDraft(null)}>
          <DialogContent className="max-w-lg"><DialogHeader><DialogTitle>{draft.id ? 'Edit role' : 'New custom role'}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <Field label="Role name"><Input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></Field>
              <Field label="Description"><Input value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></Field>
              <div className="grid gap-2 sm:grid-cols-2">{PERMISSIONS.map(p => <label key={p} className="flex items-center gap-2 text-sm"><Checkbox checked={draft.permissions.includes(p)} onCheckedChange={c => setDraft({ ...draft, permissions: c ? [...draft.permissions, p] : draft.permissions.filter(x => x !== p) })} />{LABELS[p]}</label>)}</div>
            </div>
            <DialogFooter><Button variant="outline" onClick={() => setDraft(null)}>Cancel</Button><Button disabled={save.isPending || draft.name.trim().length < 2} onClick={() => save.mutate(draft)}>Save role</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
