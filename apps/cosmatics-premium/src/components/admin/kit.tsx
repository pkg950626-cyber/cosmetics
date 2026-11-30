import { useMemo, useState, type ReactNode } from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@project/components/ui/table';
import { Label } from '@project/components/ui/label';
import { cn } from '@project/components/lib/utils';

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="display text-4xl">{title}</h1>{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export type Column<T> = { key: string; header: string; cell: (row: T) => ReactNode; sort?: (row: T) => string | number; className?: string };

export function DataTable<T extends { id: string }>({ rows, columns, search, toolbar, onRowClick, pageSize = 20, selectable, selected, onSelect, empty = 'Nothing here yet.' }: {
  rows: T[]; columns: Column<T>[]; search?: (row: T) => string; toolbar?: ReactNode; onRowClick?: (row: T) => void; pageSize?: number;
  selectable?: boolean; selected?: Set<string>; onSelect?: (ids: Set<string>) => void; empty?: string;
}) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(0);
  const filtered = useMemo(() => {
    let r = q && search ? rows.filter(x => search(x).toLowerCase().includes(q.toLowerCase())) : rows;
    const col = columns.find(c => c.key === sort?.key);
    if (col?.sort && sort) r = [...r].sort((a, b) => { const x = col.sort!(a), y = col.sort!(b); return (x > y ? 1 : x < y ? -1 : 0) * sort.dir; });
    return r;
  }, [rows, q, sort, columns, search]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const view = filtered.slice(page * pageSize, page * pageSize + pageSize);
  const allSelected = selectable && view.length > 0 && view.every(r => selected?.has(r.id));
  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center gap-3 border-b border-border p-3">
        {search && <div className="relative w-full max-w-xs"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search…" value={q} onChange={e => { setQ(e.target.value); setPage(0); }} /></div>}
        {toolbar}
        <span className="ml-auto text-xs text-muted-foreground">{filtered.length} records</span>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow>
            {selectable && <TableHead className="w-10"><input type="checkbox" checked={!!allSelected} onChange={e => { const n = new Set(selected); view.forEach(r => (e.target.checked ? n.add(r.id) : n.delete(r.id))); onSelect?.(n); }} /></TableHead>}
            {columns.map(c => <TableHead key={c.key} className={c.className}>{c.sort ? <button className="flex items-center gap-1" onClick={() => setSort(s => ({ key: c.key, dir: s?.key === c.key ? (-s.dir as 1 | -1) : 1 }))}>{c.header}<ArrowUpDown className="h-3 w-3" /></button> : c.header}</TableHead>)}
          </TableRow></TableHeader>
          <TableBody>
            {view.length === 0 && <TableRow><TableCell colSpan={columns.length + (selectable ? 1 : 0)} className="py-12 text-center text-muted-foreground">{empty}</TableCell></TableRow>}
            {view.map(r => (
              <TableRow key={r.id} className={cn(onRowClick && 'cursor-pointer')} onClick={() => onRowClick?.(r)}>
                {selectable && <TableCell onClick={e => e.stopPropagation()}><input type="checkbox" checked={selected?.has(r.id) ?? false} onChange={e => { const n = new Set(selected); e.target.checked ? n.add(r.id) : n.delete(r.id); onSelect?.(n); }} /></TableCell>}
                {columns.map(c => <TableCell key={c.key} className={c.className}>{c.cell(r)}</TableCell>)}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {pages > 1 && <div className="flex items-center justify-end gap-2 border-t border-border p-3 text-sm">
        <span className="text-muted-foreground">Page {page + 1} of {pages}</span>
        <Button variant="outline" size="icon" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
        <Button variant="outline" size="icon" disabled={page >= pages - 1} onClick={() => setPage(p => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
      </div>}
    </div>
  );
}

export function Field({ label, children, hint, className }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return <div className={cn('space-y-1.5', className)}><Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</Label>{children}{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>;
}

export function Card({ title, children, actions, className }: { title?: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return <section className={cn('rounded-lg border border-border bg-card p-6', className)}>{(title || actions) && <div className="mb-4 flex items-center justify-between gap-2">{title && <h2 className="font-serif text-xl">{title}</h2>}{actions}</div>}{children}</section>;
}

export function downloadFile(name: string, content: string, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}

export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return '';
  const keys = Object.keys(rows[0]);
  const esc = (v: unknown) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [keys.join(','), ...rows.map(r => keys.map(k => esc(r[k])).join(','))].join('\n');
}

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []; let row: string[] = []; let cur = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') quoted = false; else cur += ch; }
    else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [head, ...body] = rows.filter(r => r.some(c => c.trim()));
  return body.map(r => Object.fromEntries((head ?? []).map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}
