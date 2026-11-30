import { cn } from '@project/components/lib/utils';

const tone: Record<string, string> = {
  Pending: 'bg-amber-100 text-amber-900', 'Payment Submitted': 'bg-sky-100 text-sky-900', Submitted: 'bg-sky-100 text-sky-900',
  'Payment Verified': 'bg-emerald-100 text-emerald-900', Verified: 'bg-emerald-100 text-emerald-900', Processing: 'bg-indigo-50 text-indigo-900',
  Packed: 'bg-stone-200 text-stone-900', Shipped: 'bg-blue-100 text-blue-900', 'Out for Delivery': 'bg-cyan-100 text-cyan-900',
  Delivered: 'bg-emerald-100 text-emerald-900', Cancelled: 'bg-rose-100 text-rose-900', Refunded: 'bg-zinc-200 text-zinc-800',
  Rejected: 'bg-rose-100 text-rose-900', Unpaid: 'bg-amber-100 text-amber-900', 'Cash On Delivery': 'bg-stone-200 text-stone-900',
  Open: 'bg-amber-100 text-amber-900', 'In Progress': 'bg-sky-100 text-sky-900', Resolved: 'bg-emerald-100 text-emerald-900', Closed: 'bg-zinc-200 text-zinc-800',
  Approved: 'bg-emerald-100 text-emerald-900', Hidden: 'bg-zinc-200 text-zinc-800', Active: 'bg-emerald-100 text-emerald-900', Suspended: 'bg-rose-100 text-rose-900',
  Urgent: 'bg-rose-100 text-rose-900', High: 'bg-orange-100 text-orange-900', Normal: 'bg-stone-100 text-stone-800', Low: 'bg-zinc-100 text-zinc-700',
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return <span className={cn('inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium', tone[status] ?? 'bg-muted text-foreground', className)}>{status}</span>;
}

const FLOW = ['Pending', 'Payment Verified', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'];
export function OrderProgress({ status }: { status: string }) {
  if (['Cancelled', 'Refunded'].includes(status)) return <StatusBadge status={status} />;
  const idx = Math.max(0, FLOW.indexOf(status === 'Payment Submitted' ? 'Pending' : status));
  return (
    <div className="flex items-center gap-1">
      {FLOW.map((s, i) => (
        <div key={s} className="flex-1">
          <div className={cn('h-1 rounded-full', i <= idx ? 'bg-accent' : 'bg-border')} />
          <p className={cn('mt-2 hidden text-[10px] uppercase tracking-wider md:block', i <= idx ? 'text-foreground' : 'text-muted-foreground')}>{s}</p>
        </div>
      ))}
    </div>
  );
}

export function fmtDate(iso: string, time = false) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) });
}
