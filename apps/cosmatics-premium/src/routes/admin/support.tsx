import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { cn } from '@project/components/lib/utils';
import { adminListTickets, adminUpdateTicket } from '../../lib/admin.functions';
import { PageHeader } from '../../components/admin/kit';
import { StatusBadge, fmtDate } from '../../components/StatusBadge';

const q = queryOptions({ queryKey: ['supportTickets', 'admin'], queryFn: () => adminListTickets() });
type T = Awaited<ReturnType<typeof adminListTickets>>[number];

export const Route = createFileRoute('/admin/support')({ loader: ({ context }) => context.queryClient.query(q), pendingComponent: () => <Skeleton className="h-96" />, component: Support });

function Support() {
  const { data } = useSuspenseQuery(q);
  const [filter, setFilter] = useState('open');
  const [sel, setSel] = useState<string | null>(null);
  const rows = data.filter(t => filter === 'all' || (filter === 'open' ? ['Open', 'In Progress'].includes(t.status) : t.status === filter));
  const current = data.find(t => t.id === sel) ?? rows[0];
  return (
    <div>
      <PageHeader title="Customer support" description="Contact-form messages and customer support requests." actions={<Select value={filter} onValueChange={setFilter}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="open">Open</SelectItem><SelectItem value="Resolved">Resolved</SelectItem><SelectItem value="Closed">Closed</SelectItem><SelectItem value="all">All</SelectItem></SelectContent></Select>} />
      {!rows.length ? <p className="py-16 text-center text-muted-foreground">No tickets here.</p> : (
        <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
          <div className="max-h-[70vh] divide-y divide-border overflow-y-auto rounded-lg border border-border bg-card">{rows.map(t => (
            <button key={t.id} onClick={() => setSel(t.id)} className={cn('block w-full p-4 text-left hover:bg-secondary/50', current?.id === t.id && 'bg-secondary')}>
              <div className="flex items-center justify-between gap-2"><p className="truncate font-medium">{t.subject}</p><StatusBadge status={t.priority} /></div>
              <p className="text-xs text-muted-foreground">{t.name} · {t.category} · {fmtDate(t.created)}</p>
            </button>
          ))}</div>
          {current && <TicketView key={current.id} t={current} />}
        </div>
      )}
    </div>
  );
}

function TicketView({ t }: { t: T }) {
  const qc = useQueryClient();
  const [reply, setReply] = useState('');
  const m = useMutation({ mutationFn: (v: { status?: 'Open' | 'In Progress' | 'Resolved' | 'Closed'; priority?: 'Low' | 'Normal' | 'High' | 'Urgent'; reply?: string }) => adminUpdateTicket({ data: { id: t.id, ...v } }), onSuccess: () => { setReply(''); toast.success('Ticket updated'); return qc.invalidateQueries({ queryKey: ['supportTickets'] }); }, onError: e => toast.error(e.message) });
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-serif text-2xl">{t.subject}</h2><p className="text-sm text-muted-foreground">{t.name} · <a href={`mailto:${t.email}`} className="underline">{t.email}</a>{t.orderNumber && ` · Order ${t.orderNumber}`}</p></div>
        <div className="flex gap-2">
          <Select value={t.status} onValueChange={v => m.mutate({ status: v as 'Open' })}><SelectTrigger className="w-32"><SelectValue /></SelectTrigger><SelectContent>{['Open', 'In Progress', 'Resolved', 'Closed'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
          <Select value={t.priority} onValueChange={v => m.mutate({ priority: v as 'Low' })}><SelectTrigger className="w-28"><SelectValue /></SelectTrigger><SelectContent>{['Low', 'Normal', 'High', 'Urgent'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
        </div>
      </div>
      <div className="mt-6 space-y-4 text-sm">
        <div className="rounded-md bg-secondary/60 p-4 whitespace-pre-line">{t.message}</div>
        {t.replies.map((r, i) => <div key={i} className={cn('rounded-md p-4 whitespace-pre-line', r.staff ? 'ml-8 border border-accent/40' : 'bg-secondary/60')}><p className="mb-1 text-xs text-muted-foreground">{r.from} · {fmtDate(r.at, true)}</p>{r.message}</div>)}
      </div>
      <form onSubmit={e => { e.preventDefault(); if (reply.trim()) m.mutate({ reply }); }} className="mt-6 space-y-2">
        <Textarea placeholder="Write a reply — the customer sees it in their account" value={reply} onChange={e => setReply(e.target.value)} />
        <Button disabled={m.isPending || !reply.trim()}>Send reply</Button>
        {!t.replies.length && <p className="text-xs text-muted-foreground">Guests without an account only see replies if you email them directly.</p>}
      </form>
    </div>
  );
}
