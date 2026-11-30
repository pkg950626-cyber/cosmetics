import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Star } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { adminListReviews, adminModerateReview } from '../../lib/admin.functions';
import { PageHeader } from '../../components/admin/kit';
import { StatusBadge, fmtDate } from '../../components/StatusBadge';

const q = queryOptions({ queryKey: ['reviews', 'admin'], queryFn: () => adminListReviews() });
type R = Awaited<ReturnType<typeof adminListReviews>>[number];

export const Route = createFileRoute('/admin/reviews')({ loader: ({ context }) => context.queryClient.query(q), pendingComponent: () => <Skeleton className="h-96" />, component: Reviews });

function Reviews() {
  const { data } = useSuspenseQuery(q);
  const [tab, setTab] = useState('Pending');
  const rows = data.filter(r => tab === 'all' || r.status === tab);
  return (
    <div>
      <PageHeader title="Reviews" description="Approve, reject or hide reviews and reply publicly. Verified-purchase labels are set automatically from delivered orders." />
      <Tabs value={tab} onValueChange={setTab} className="mb-6"><TabsList>{['Pending', 'Approved', 'Hidden', 'Rejected', 'all'].map(t => <TabsTrigger key={t} value={t}>{t === 'all' ? 'All' : t} ({t === 'all' ? data.length : data.filter(r => r.status === t).length})</TabsTrigger>)}</TabsList></Tabs>
      {!rows.length ? <p className="py-16 text-center text-muted-foreground">No reviews here.</p> : <div className="space-y-4">{rows.map(r => <ReviewRow key={r.id} r={r} />)}</div>}
    </div>
  );
}

function ReviewRow({ r }: { r: R }) {
  const qc = useQueryClient();
  const [reply, setReply] = useState(r.reply);
  const m = useMutation({ mutationFn: (v: { status?: 'Approved' | 'Rejected' | 'Hidden'; reply?: string; remove?: boolean }) => adminModerateReview({ data: { id: r.id, ...v } }), onSuccess: () => { toast.success('Review updated'); return qc.invalidateQueries({ queryKey: ['reviews'] }); }, onError: e => toast.error(e.message) });
  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-3"><span className="flex">{[1, 2, 3, 4, 5].map(i => <Star key={i} className={`h-4 w-4 ${i <= r.rating ? 'fill-accent text-accent' : 'text-border'}`} />)}</span><StatusBadge status={r.status} />{r.verified && <span className="text-xs text-emerald-700">Verified purchase</span>}<span className="ml-auto text-xs text-muted-foreground">{r.name} · {fmtDate(r.created)} · {r.product}</span></div>
      <p className="mt-3 font-medium">{r.title}</p><p className="text-sm text-muted-foreground">{r.body}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {r.status !== 'Approved' && <Button size="sm" onClick={() => m.mutate({ status: 'Approved' })}>Approve</Button>}
        {r.status !== 'Rejected' && <Button size="sm" variant="outline" onClick={() => m.mutate({ status: 'Rejected' })}>Reject</Button>}
        {r.status !== 'Hidden' && <Button size="sm" variant="outline" onClick={() => m.mutate({ status: 'Hidden' })}>Hide</Button>}
        <Button size="sm" variant="ghost" onClick={() => m.mutate({ remove: true })}>Delete</Button>
      </div>
      <form onSubmit={e => { e.preventDefault(); m.mutate({ reply }); }} className="mt-3 flex gap-2"><Input placeholder="Public reply (optional)" value={reply} onChange={e => setReply(e.target.value)} /><Button size="sm" variant="outline" disabled={m.isPending}>Save reply</Button></form>
    </div>
  );
}
