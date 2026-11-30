import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { adminListActivity } from '../../lib/admin.functions';
import { DataTable, PageHeader, downloadFile, toCsv, type Column } from '../../components/admin/kit';
import { fmtDate } from '../../components/StatusBadge';

const q = queryOptions({ queryKey: ['activityLogs', 'admin'], queryFn: () => adminListActivity() });
type L = Awaited<ReturnType<typeof adminListActivity>>[number];

export const Route = createFileRoute('/admin/activity')({ loader: ({ context }) => context.queryClient.query(q), pendingComponent: () => <Skeleton className="h-96" />, component: Activity });

function Activity() {
  const { data } = useSuspenseQuery(q);
  const columns: Column<L>[] = [
    { key: 't', header: 'When', sort: r => r.created, cell: r => <span className="whitespace-nowrap text-xs">{fmtDate(r.created, true)}</span> },
    { key: 'a', header: 'Who', sort: r => r.actor, cell: r => r.actor },
    { key: 'x', header: 'Action', sort: r => r.action, cell: r => <span className="font-medium">{r.action}</span> },
    { key: 'e', header: 'Item', cell: r => r.entity },
    { key: 'd', header: 'Details', cell: r => <span className="text-xs text-muted-foreground">{r.details}</span> },
  ];
  return (
    <div>
      <PageHeader title="Admin activity log" description="Every change made in the owner panel, newest first." actions={<Button variant="outline" size="sm" onClick={() => downloadFile('activity-log.csv', toCsv(data))}><Download className="mr-2 h-4 w-4" />Export</Button>} />
      <DataTable rows={data} columns={columns} search={r => `${r.actor} ${r.action} ${r.entity}`} pageSize={30} empty="No admin activity yet." />
    </div>
  );
}
