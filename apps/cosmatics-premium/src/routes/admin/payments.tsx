import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useUpload } from 'zitejs/upload';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Switch } from '@project/components/ui/switch';
import { Skeleton } from '@project/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { adminDeletePaymentMethod, adminListPaymentMethods, adminSavePaymentMethod } from '../../lib/admin.functions';
import { Field, PageHeader } from '../../components/admin/kit';

const q = queryOptions({ queryKey: ['paymentMethods', 'admin'], queryFn: () => adminListPaymentMethods() });
type M = Omit<Awaited<ReturnType<typeof adminListPaymentMethods>>[number], 'id'> & { id?: string };
const PRESETS = ['Bank Transfer', 'Easypaisa', 'JazzCash', 'Cash on Delivery'];

export const Route = createFileRoute('/admin/payments')({ loader: ({ context }) => context.queryClient.query(q), pendingComponent: () => <Skeleton className="h-96" />, component: Payments });

function Payments() {
  const { data } = useSuspenseQuery(q);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<M | null>(null);
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['paymentMethods'] }), qc.invalidateQueries({ queryKey: ['site'] })]);
  const save = useMutation({ mutationFn: (m: M) => adminSavePaymentMethod({ data: m }), onSuccess: () => { toast.success('Payment method saved'); setDraft(null); return refresh(); }, onError: e => toast.error(e.message) });
  const del = useMutation({ mutationFn: (id: string) => adminDeletePaymentMethod({ data: { id } }), onSuccess: () => { toast.success('Removed'); return refresh(); }, onError: e => toast.error(e.message) });
  const blank = (name = ''): M => ({ name, accountHolder: '', accountDetails: '', instructions: '', qrCodeUrl: '', logoUrl: '', enabled: true, requiresProof: name !== 'Cash on Delivery', isCashOnDelivery: name === 'Cash on Delivery', sortOrder: data.length });
  return (
    <div>
      <PageHeader title="Payment methods" description="Customers see only enabled methods. Payments are never marked paid until you verify them." actions={<Button onClick={() => setDraft(blank())}><Plus className="mr-2 h-4 w-4" />Add method</Button>} />
      {!data.length && <div className="mb-6 rounded-lg border border-dashed border-accent/60 bg-secondary/40 p-6 text-sm"><p className="font-medium">No payment methods yet — checkout is disabled until you add one.</p><div className="mt-3 flex flex-wrap gap-2">{PRESETS.map(p => <Button key={p} size="sm" variant="outline" onClick={() => setDraft(blank(p))}>Set up {p}</Button>)}</div></div>}
      <div className="grid gap-4 md:grid-cols-2">{data.map(m => (
        <div key={m.id} className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-start gap-3">{m.logoUrl && <img src={m.logoUrl} alt="" className="h-10 w-10 rounded object-contain" />}
            <div className="flex-1"><p className="font-serif text-xl">{m.name}</p><p className="text-xs text-muted-foreground">{m.isCashOnDelivery ? 'Cash on delivery' : m.requiresProof ? 'Requires reference / proof' : 'Proof optional'}</p></div>
            <Switch checked={m.enabled} onCheckedChange={v => save.mutate({ ...m, enabled: v })} /></div>
          {m.accountDetails && <p className="mt-3 whitespace-pre-line text-sm">{m.accountDetails}</p>}
          <div className="mt-3 flex gap-1"><Button size="sm" variant="ghost" onClick={() => setDraft(m)}><Pencil className="mr-1 h-3 w-3" />Edit</Button><Button size="sm" variant="ghost" onClick={() => del.mutate(m.id)}><Trash2 className="mr-1 h-3 w-3" />Remove</Button></div>
        </div>
      ))}</div>
      {draft && <MethodDialog draft={draft} onClose={() => setDraft(null)} onSave={m => save.mutate(m)} pending={save.isPending} />}
    </div>
  );
}

function MethodDialog({ draft, onClose, onSave, pending }: { draft: M; onClose: () => void; onSave: (m: M) => void; pending: boolean }) {
  const [m, setM] = useState(draft);
  const { upload, isUploading } = useUpload();
  const img = async (k: 'qrCodeUrl' | 'logoUrl', f?: File) => { if (!f) return; if (!f.type.startsWith('image/') || f.size > 5 * 1024 * 1024) return toast.error('Images under 5 MB only'); try { const { url } = await upload(f); setM(x => ({ ...x, [k]: url })); } catch { toast.error('Upload failed'); } };
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto"><DialogHeader><DialogTitle>{m.id ? 'Edit payment method' : 'New payment method'}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <Field label="Method name"><Input value={m.name} onChange={e => setM({ ...m, name: e.target.value })} placeholder="e.g. Easypaisa" /></Field>
          <Field label="Account holder name"><Input value={m.accountHolder} onChange={e => setM({ ...m, accountHolder: e.target.value })} /></Field>
          <Field label="Account details" hint="Account / IBAN / wallet number shown to customers"><Textarea value={m.accountDetails} onChange={e => setM({ ...m, accountDetails: e.target.value })} /></Field>
          <Field label="Payment instructions"><Textarea value={m.instructions} onChange={e => setM({ ...m, instructions: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="QR code image">{m.qrCodeUrl && <img src={m.qrCodeUrl} alt="" className="h-16 w-16 rounded border object-contain" />}<Input type="file" accept="image/*" disabled={isUploading} onChange={e => img('qrCodeUrl', e.target.files?.[0])} /></Field>
            <Field label="Logo">{m.logoUrl && <img src={m.logoUrl} alt="" className="h-16 w-16 rounded border object-contain" />}<Input type="file" accept="image/*" disabled={isUploading} onChange={e => img('logoUrl', e.target.files?.[0])} /></Field>
          </div>
          <label className="flex items-center justify-between text-sm">Enabled<Switch checked={m.enabled} onCheckedChange={v => setM({ ...m, enabled: v })} /></label>
          <label className="flex items-center justify-between text-sm">Cash on delivery (no upfront payment)<Switch checked={m.isCashOnDelivery} onCheckedChange={v => setM({ ...m, isCashOnDelivery: v, requiresProof: v ? false : m.requiresProof })} /></label>
          {!m.isCashOnDelivery && <label className="flex items-center justify-between text-sm">Require transaction reference or proof at checkout<Switch checked={m.requiresProof} onCheckedChange={v => setM({ ...m, requiresProof: v })} /></label>}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={pending || isUploading || m.name.trim().length < 2} onClick={() => onSave(m)}>Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
