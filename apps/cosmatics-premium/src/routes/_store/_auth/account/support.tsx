import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { createTicket, myTickets, replyMyTicket } from '../../../../lib/account.functions';
import { StatusBadge, fmtDate } from '../../../../components/StatusBadge';

const q = queryOptions({ queryKey: ['supportTickets', 'mine'], queryFn: () => myTickets() });
const CATS = ['General', 'Order', 'Payment', 'Complaint', 'Product'] as const;

export const Route = createFileRoute('/_store/_auth/account/support')({
  loader: ({ context }) => context.queryClient.query(q),
  pendingComponent: () => <Skeleton className="h-64" />,
  component: Support,
});

function Support() {
  const { data } = useSuspenseQuery(q);
  const qc = useQueryClient();
  const [form, setForm] = useState({ subject: '', category: 'General' as (typeof CATS)[number], orderNumber: '', message: '' });
  const create = useMutation({
    mutationFn: () => createTicket({ data: { ...form, orderNumber: form.orderNumber || undefined } }),
    onSuccess: () => { toast.success('Request sent — we will reply here'); setForm({ subject: '', category: 'General', orderNumber: '', message: '' }); return qc.invalidateQueries({ queryKey: ['supportTickets'] }); },
    onError: e => toast.error(e.message),
  });
  return (
    <div className="space-y-10">
      <section className="rounded-sm border border-border p-6">
        <h2 className="font-serif text-2xl">New support request</h2>
        <form onSubmit={e => { e.preventDefault(); if (form.subject.length < 3 || form.message.length < 10) return toast.error('Add a subject and a message of at least 10 characters'); create.mutate(); }} className="mt-4 grid gap-3 md:grid-cols-2">
          <Input placeholder="Subject" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} />
          <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v as typeof f.category }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{CATS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
          <Input placeholder="Order number (optional)" value={form.orderNumber} onChange={e => setForm(f => ({ ...f, orderNumber: e.target.value }))} />
          <Textarea className="md:col-span-2" placeholder="How can we help?" value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} />
          <Button disabled={create.isPending} className="w-fit">Send request</Button>
        </form>
      </section>
      <section><h2 className="font-serif text-2xl">Support history</h2>
        {!data.length ? <p className="mt-3 text-sm text-muted-foreground">No requests yet.</p> : <div className="mt-4 space-y-4">{data.map(t => <Ticket key={t.id} t={t} />)}</div>}
      </section>
    </div>
  );
}

function Ticket({ t }: { t: Awaited<ReturnType<typeof myTickets>>[number] }) {
  const [reply, setReply] = useState('');
  const qc = useQueryClient();
  const m = useMutation({ mutationFn: () => replyMyTicket({ data: { id: t.id, message: reply } }), onSuccess: () => { setReply(''); return qc.invalidateQueries({ queryKey: ['supportTickets'] }); }, onError: e => toast.error(e.message) });
  return (
    <details className="rounded-sm border border-border p-5">
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2"><span className="font-medium">{t.subject}</span><span className="flex items-center gap-2 text-xs text-muted-foreground">{fmtDate(t.created)}<StatusBadge status={t.status} /></span></summary>
      <div className="mt-4 space-y-3 text-sm">
        <p className="whitespace-pre-line rounded-sm bg-secondary/50 p-3">{t.message}</p>
        {t.replies.map((r, i) => <div key={i} className={r.staff ? 'border-l-2 border-accent pl-3' : 'pl-3'}><p className="text-xs text-muted-foreground">{r.from} · {fmtDate(r.at, true)}</p><p className="whitespace-pre-line">{r.message}</p></div>)}
        <form onSubmit={e => { e.preventDefault(); if (reply.trim()) m.mutate(); }} className="flex gap-2"><Input placeholder="Write a reply" value={reply} onChange={e => setReply(e.target.value)} /><Button disabled={m.isPending}>Reply</Button></form>
      </div>
    </details>
  );
}
