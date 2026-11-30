import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useQuery, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Switch } from '@project/components/ui/switch';
import { Skeleton } from '@project/components/ui/skeleton';
import { DateTimePicker } from '@project/components/ui/date-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { adminDeleteCoupon, adminListCategories, adminListCoupons, adminSaveCoupon } from '../../lib/admin.functions';
import { money } from '../../lib/shared';
import { DataTable, Field, PageHeader, type Column } from '../../components/admin/kit';
import { fmtDate } from '../../components/StatusBadge';

const q = queryOptions({ queryKey: ['coupons', 'admin'], queryFn: () => adminListCoupons() });
const catsQ = queryOptions({ queryKey: ['categories', 'admin'], queryFn: () => adminListCategories() });
type C = Awaited<ReturnType<typeof adminListCoupons>>[number];
type D = Omit<C, 'id' | 'usedCount'> & { id?: string };

export const Route = createFileRoute('/admin/coupons')({ loader: ({ context }) => context.queryClient.query(q), pendingComponent: () => <Skeleton className="h-96" />, component: Coupons });

function Coupons() {
  const { data } = useSuspenseQuery(q);
  const qc = useQueryClient();
  const [d, setD] = useState<D | null>(null);
  const save = useMutation({ mutationFn: (c: D) => adminSaveCoupon({ data: c }), onSuccess: () => { toast.success('Coupon saved'); setD(null); return qc.invalidateQueries({ queryKey: ['coupons'] }); }, onError: e => toast.error(e.message) });
  const del = useMutation({ mutationFn: (id: string) => adminDeleteCoupon({ data: { id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ['coupons'] }), onError: e => toast.error(e.message) });
  const columns: Column<C>[] = [
    { key: 'c', header: 'Code', sort: r => r.code, cell: r => <span className="font-mono font-medium">{r.code}</span> },
    { key: 'v', header: 'Discount', cell: r => (r.type === 'Fixed' ? money(r.value) : `${r.value}%`) },
    { key: 'sc', header: 'Applies to', cell: r => <span className="text-xs">{r.categorySlug || 'Whole order'}{r.minOrder ? ` · min ${money(r.minOrder)}` : ''}</span> },
    { key: 'e', header: 'Valid', cell: r => <span className="text-xs">{r.starts ? fmtDate(r.starts) : 'Now'} → {r.expires ? fmtDate(r.expires) : 'No expiry'}</span> },
    { key: 'u', header: 'Used', sort: r => r.usedCount, cell: r => `${r.usedCount}${r.usageLimit ? ` / ${r.usageLimit}` : ''}` },
    { key: 'a', header: 'Active', cell: r => <div onClick={e => e.stopPropagation()}><Switch checked={r.active} onCheckedChange={v => save.mutate({ ...r, active: v })} /></div> },
    { key: 'x', header: '', cell: r => <Button size="icon" variant="ghost" aria-label="Delete" onClick={e => { e.stopPropagation(); del.mutate(r.id); }}><Trash2 className="h-4 w-4" /></Button> },
  ];
  return (
    <div>
      <PageHeader title="Coupons & promotions" description="Percentage or fixed discounts with limits, dates and category targeting. For product sale prices, use the product editor or bulk actions." actions={<Button onClick={() => setD({ code: '', type: 'Percentage', value: 10, minOrder: 0, starts: null, expires: null, usageLimit: 0, categorySlug: '', productIds: [], active: true })}><Plus className="mr-2 h-4 w-4" />New coupon</Button>} />
      <DataTable rows={data} columns={columns} search={r => r.code} onRowClick={r => setD(r)} empty="No coupons yet." />
      {d && <CouponDialog d={d} setD={setD} onSave={() => save.mutate(d)} pending={save.isPending} />}
    </div>
  );
}

function CouponDialog({ d, setD, onSave, pending }: { d: D; setD: (d: D | null) => void; onSave: () => void; pending: boolean }) {
  const { data: cats = [] } = useQueryCats();
  return (
    <Dialog open onOpenChange={o => !o && setD(null)}>
      <DialogContent><DialogHeader><DialogTitle>{d.id ? 'Edit coupon' : 'New coupon'}</DialogTitle></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code"><Input value={d.code} onChange={e => setD({ ...d, code: e.target.value.toUpperCase() })} placeholder="GLOW10" /></Field>
          <Field label="Type"><Select value={d.type} onValueChange={v => setD({ ...d, type: v as D['type'] })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Percentage">Percentage</SelectItem><SelectItem value="Fixed">Fixed amount</SelectItem></SelectContent></Select></Field>
          <Field label={d.type === 'Fixed' ? 'Amount off' : 'Percent off'}><Input type="number" min={0} value={d.value} onChange={e => setD({ ...d, value: Number(e.target.value) })} /></Field>
          <Field label="Minimum order"><Input type="number" min={0} value={d.minOrder} onChange={e => setD({ ...d, minOrder: Number(e.target.value) })} /></Field>
          <Field label="Starts"><DateTimePicker value={d.starts ? new Date(d.starts) : undefined} onChange={x => setD({ ...d, starts: x?.toISOString() ?? null })} /></Field>
          <Field label="Expires"><DateTimePicker value={d.expires ? new Date(d.expires) : undefined} onChange={x => setD({ ...d, expires: x?.toISOString() ?? null })} /></Field>
          <Field label="Usage limit" hint="0 = unlimited"><Input type="number" min={0} value={d.usageLimit} onChange={e => setD({ ...d, usageLimit: Number(e.target.value) })} /></Field>
          <Field label="Only for category"><Select value={d.categorySlug || 'all'} onValueChange={v => setD({ ...d, categorySlug: v === 'all' ? '' : v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Whole order</SelectItem>{cats.filter(c => !c.parentSlug).map(c => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}</SelectContent></Select></Field>
          <label className="flex items-center justify-between text-sm sm:col-span-2">Active<Switch checked={d.active} onCheckedChange={v => setD({ ...d, active: v })} /></label>
        </div>
        <DialogFooter><Button variant="outline" onClick={() => setD(null)}>Cancel</Button><Button disabled={pending || d.code.length < 3} onClick={onSave}>Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
function useQueryCats() { return useQuery(catsQ); }
