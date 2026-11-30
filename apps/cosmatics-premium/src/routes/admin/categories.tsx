import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Switch } from '@project/components/ui/switch';
import { Skeleton } from '@project/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { useUpload } from 'zitejs/upload';
import { adminDeleteCategory, adminListCategories, adminReorderCategories, adminSaveCategory } from '../../lib/admin.functions';
import { Field, PageHeader } from '../../components/admin/kit';

const q = queryOptions({ queryKey: ['categories', 'admin'], queryFn: () => adminListCategories() });
type Cat = Awaited<ReturnType<typeof adminListCategories>>[number];
type Draft = { id?: string; name: string; parentSlug: string; description: string; imageUrl: string; active: boolean; sortOrder: number };

export const Route = createFileRoute('/admin/categories')({ loader: ({ context }) => context.queryClient.query(q), pendingComponent: () => <Skeleton className="h-96" />, component: Categories });

function Categories() {
  const { data } = useSuspenseQuery(q);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [toDelete, setToDelete] = useState<Cat | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['categories'] }).then(() => qc.invalidateQueries({ queryKey: ['site'] }));
  const save = useMutation({ mutationFn: (d: Draft) => adminSaveCategory({ data: d }), onSuccess: () => { toast.success('Category saved'); setDraft(null); return refresh(); }, onError: e => toast.error(e.message) });
  const del = useMutation({ mutationFn: (id: string) => adminDeleteCategory({ data: { id } }), onSuccess: () => { toast.success('Category deleted'); return refresh(); }, onError: e => toast.error(e.message) });
  const reorder = useMutation({ mutationFn: (ids: string[]) => adminReorderCategories({ data: { ids } }), onSuccess: refresh, onError: e => toast.error(e.message) });
  const tops = data.filter(c => !c.parentSlug);
  const move = (list: Cat[], i: number, dir: -1 | 1) => { const ids = list.map(c => c.id); const j = i + dir; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; reorder.mutate(ids); };
  const newDraft = (parentSlug = ''): Draft => ({ name: '', parentSlug, description: '', imageUrl: '', active: true, sortOrder: 999 });
  const Row = ({ c, list, i, sub }: { c: Cat; list: Cat[]; i: number; sub?: boolean }) => (
    <div className={`flex items-center gap-2 py-2 ${sub ? 'pl-8' : ''}`}>
      <div className="flex flex-col"><button disabled={i === 0} onClick={() => move(list, i, -1)} aria-label="Up"><ArrowUp className="h-3 w-3" /></button><button disabled={i === list.length - 1} onClick={() => move(list, i, 1)} aria-label="Down"><ArrowDown className="h-3 w-3" /></button></div>
      {!sub && c.imageUrl && <img src={c.imageUrl} alt="" className="h-10 w-8 rounded object-cover" />}
      <span className={sub ? 'text-sm' : 'font-serif text-lg'}>{c.name}</span>{!c.active && <span className="text-xs text-muted-foreground">(hidden)</span>}
      <span className="ml-auto flex gap-1">
        {!sub && <Button size="sm" variant="ghost" onClick={() => setDraft(newDraft(c.slug))}><Plus className="mr-1 h-3 w-3" />Sub</Button>}
        <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => setDraft({ id: c.id, name: c.name, parentSlug: c.parentSlug, description: c.description, imageUrl: c.imageUrl, active: c.active, sortOrder: c.sortOrder })}><Pencil className="h-4 w-4" /></Button>
        <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => setToDelete(c)}><Trash2 className="h-4 w-4" /></Button>
      </span>
    </div>
  );
  return (
    <div>
      <PageHeader title="Categories" description="Organise your catalog. Changes appear in the store navigation immediately." actions={<Button onClick={() => setDraft(newDraft())}><Plus className="mr-2 h-4 w-4" />Add category</Button>} />
      <div className="space-y-4">{tops.map((c, i) => { const subs = data.filter(s => s.parentSlug === c.slug); return (
        <div key={c.id} className="rounded-lg border border-border bg-card px-4 py-2"><Row c={c} list={tops} i={i} /><div className="divide-y divide-border/60 border-t border-border/60">{subs.map((s, j) => <Row key={s.id} c={s} list={subs} i={j} sub />)}</div></div>
      ); })}</div>
      {draft && <CategoryDialog draft={draft} onClose={() => setDraft(null)} onSave={d => save.mutate(d)} pending={save.isPending} />}
      <AlertDialog open={!!toDelete} onOpenChange={o => !o && setToDelete(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete “{toDelete?.name}”?</AlertDialogTitle><AlertDialogDescription>Its subcategories are deleted too. Products keep their data but will no longer appear under this category.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => toDelete && del.mutate(toDelete.id)}>Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CategoryDialog({ draft, onClose, onSave, pending }: { draft: Draft; onClose: () => void; onSave: (d: Draft) => void; pending: boolean }) {
  const [d, setD] = useState(draft);
  const { upload, isUploading } = useUpload();
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent><DialogHeader><DialogTitle>{d.id ? 'Edit category' : d.parentSlug ? 'New subcategory' : 'New category'}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <Field label="Name"><Input value={d.name} onChange={e => setD({ ...d, name: e.target.value })} /></Field>
          <Field label="Description"><Textarea value={d.description} onChange={e => setD({ ...d, description: e.target.value })} /></Field>
          <Field label="Cover image">
            <div className="flex items-center gap-3">{d.imageUrl && <img src={d.imageUrl} alt="" className="h-16 w-12 rounded object-cover" />}
              <Input type="file" accept="image/*" disabled={isUploading} onChange={async e => { const f = e.target.files?.[0]; if (!f) return; if (!f.type.startsWith('image/') || f.size > 10 * 1024 * 1024) return toast.error('Image under 10 MB only'); try { setD({ ...d, imageUrl: (await upload(f)).url }); } catch { toast.error('Upload failed'); } }} /></div>
          </Field>
          <label className="flex items-center justify-between text-sm">Visible in store<Switch checked={d.active} onCheckedChange={v => setD({ ...d, active: v })} /></label>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={pending || isUploading || d.name.trim().length < 2} onClick={() => onSave(d)}>Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
