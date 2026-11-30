import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Switch } from '@project/components/ui/switch';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { adminDeleteZone, adminListZones, adminSaveZone } from '../../lib/admin.functions';
import { money } from '../../lib/shared';
import { Field, PageHeader } from '../../components/admin/kit';

const q = queryOptions({ queryKey: ['shippingZones', 'admin'], queryFn: () => adminListZones() });
type Z = Omit<Awaited<ReturnType<typeof adminListZones>>[number], 'id'> & { id?: string };

export const Route = createFileRoute('/admin/shipping')({ loader: ({ context }) => context.queryClient.query(q), pendingComponent: () => <Skeleton className="h-96" />, component: Shipping });

function Shipping() {
  const { data } = useSuspenseQuery(q);
  const qc = useQueryClient();
  const [d, setD] = useState<Z | null>(null);
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['shippingZones'] }), qc.invalidateQueries({ queryKey: ['site'] })]);
  const save = useMutation({ mutationFn: (z: Z) => adminSaveZone({ data: z }), onSuccess: () => { toast.success('Zone saved'); setD(null); return refresh(); }, onError: e => toast.error(e.message) });
  const del = useMutation({ mutationFn: (id: string) => adminDeleteZone({ data: { id } }), onSuccess: () => { toast.success('Zone removed'); return refresh(); }, onError: e => toast.error(e.message) });
  return (
    <div>
      <PageHeader title="Shipping & delivery" description="Customers pick a zone at checkout; its charge and free-delivery threshold apply automatically." actions={<Button onClick={() => setD({ name: '', type: 'Nationwide', charge: 0, freeThreshold: 0, estimatedTime: '', instructions: '', active: true })}><Plus className="mr-2 h-4 w-4" />Add zone</Button>} />
      {!data.length && <p className="mb-6 rounded-lg border border-dashed border-accent/60 bg-secondary/40 p-6 text-sm">No delivery zones yet — add at least one (e.g. “Local delivery” and “Nationwide”) so customers can check out.</p>}
      <div className="grid gap-4 md:grid-cols-3">{data.map(z => (
        <div key={z.id} className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-start justify-between"><div><p className="font-serif text-xl">{z.name}</p><p className="text-xs text-muted-foreground">{z.type}</p></div><Switch checked={z.active} onCheckedChange={v => save.mutate({ ...z, active: v })} /></div>
          <p className="mt-3 text-sm">{z.charge ? money(z.charge) : 'Free'}{z.freeThreshold ? ` · free over ${money(z.freeThreshold)}` : ''}</p>
          {z.estimatedTime && <p className="text-xs text-muted-foreground">{z.estimatedTime}</p>}
          <div className="mt-3 flex gap-1"><Button size="sm" variant="ghost" onClick={() => setD(z)}><Pencil className="mr-1 h-3 w-3" />Edit</Button><Button size="sm" variant="ghost" onClick={() => del.mutate(z.id)}><Trash2 className="mr-1 h-3 w-3" />Remove</Button></div>
        </div>
      ))}</div>
      {d && (
        <Dialog open onOpenChange={o => !o && setD(null)}>
          <DialogContent><DialogHeader><DialogTitle>{d.id ? 'Edit zone' : 'New zone'}</DialogTitle></DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Zone name"><Input value={d.name} onChange={e => setD({ ...d, name: e.target.value })} placeholder="e.g. Lahore" /></Field>
              <Field label="Type"><Select value={d.type} onValueChange={v => setD({ ...d, type: v as Z['type'] })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{['Local', 'Nationwide', 'International'].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select></Field>
              <Field label="Delivery charge"><Input type="number" min={0} value={d.charge} onChange={e => setD({ ...d, charge: Number(e.target.value) })} /></Field>
              <Field label="Free delivery over" hint="0 = use store default"><Input type="number" min={0} value={d.freeThreshold} onChange={e => setD({ ...d, freeThreshold: Number(e.target.value) })} /></Field>
              <Field label="Estimated delivery time" className="sm:col-span-2"><Input value={d.estimatedTime} onChange={e => setD({ ...d, estimatedTime: e.target.value })} placeholder="2–4 business days" /></Field>
              <Field label="Shipping instructions" className="sm:col-span-2"><Textarea value={d.instructions} onChange={e => setD({ ...d, instructions: e.target.value })} /></Field>
              <label className="flex items-center justify-between text-sm sm:col-span-2">Active<Switch checked={d.active} onCheckedChange={v => setD({ ...d, active: v })} /></label>
            </div>
            <DialogFooter><Button variant="outline" onClick={() => setD(null)}>Cancel</Button><Button disabled={save.isPending || d.name.trim().length < 2} onClick={() => save.mutate(d)}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
