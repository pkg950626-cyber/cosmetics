import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { cn } from '@project/components/lib/utils';
import { markNotificationsRead, myNotifications } from '../../../../lib/account.functions';
import { fmtDate } from '../../../../components/StatusBadge';

const q = queryOptions({ queryKey: ['notifications', 'mine'], queryFn: () => myNotifications() });

export const Route = createFileRoute('/_store/_auth/account/notifications')({
  loader: ({ context }) => context.queryClient.query(q),
  pendingComponent: () => <Skeleton className="h-64" />,
  component: Notifications,
});

function Notifications() {
  const { data } = useSuspenseQuery(q);
  const qc = useQueryClient();
  const m = useMutation({ mutationFn: () => markNotificationsRead(), onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }) });
  return (
    <div>
      <div className="flex items-center justify-between"><h2 className="font-serif text-3xl">Notifications</h2>{data.some(n => !n.read) && <Button variant="outline" size="sm" disabled={m.isPending} onClick={() => m.mutate()}>Mark all read</Button>}</div>
      {!data.length ? <div className="mt-10 text-center text-muted-foreground"><Bell className="mx-auto h-8 w-8 text-accent" /><p className="mt-3">You're all caught up.</p></div> :
        <div className="mt-6 divide-y divide-border rounded-sm border border-border">{data.map(n => (
          <Link key={n.id} to={n.link || '/account'} className={cn('flex gap-4 p-4 hover:bg-secondary/50', !n.read && 'bg-secondary/40')}>
            <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-accent')} />
            <div className="flex-1"><p className="font-medium">{n.title}</p><p className="text-sm text-muted-foreground">{n.message}</p></div>
            <p className="text-xs text-muted-foreground">{fmtDate(n.created, true)}</p>
          </Link>
        ))}</div>}
    </div>
  );
}
