import { useMemo, useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Copy, Download, Plus, Trash2, Upload } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { adminBulkProducts, adminDeleteProduct, adminDuplicateProduct, adminImportProducts, adminListProducts } from '../../../lib/admin.functions';
import { money } from '../../../lib/shared';
import { DataTable, PageHeader, downloadFile, parseCsv, toCsv, type Column } from '../../../components/admin/kit';
import { ProductImage } from '../../../components/store/ProductCard';

const q = queryOptions({ queryKey: ['products', 'admin'], queryFn: () => adminListProducts() });
type Row = Awaited<ReturnType<typeof adminListProducts>>[number];

export const Route = createFileRoute('/admin/products/')({
  loader: ({ context }) => context.queryClient.query(q),
  pendingComponent: () => <Skeleton className="h-96" />,
  component: Products,
});

const BULK = [['activate', 'Activate'], ['deactivate', 'Deactivate'], ['feature', 'Mark featured'], ['unfeature', 'Unfeature'], ['bestseller', 'Mark best seller'], ['newarrival', 'Mark new arrival'], ['trending', 'Mark trending'], ['clearflags', 'Clear highlight flags'], ['percentOff', 'Set sale: % off'], ['clearSale', 'Remove sale price'], ['setStock', 'Set stock to…'], ['delete', 'Delete']] as const;

function Products() {
  const { data } = useSuspenseQuery(q);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState('all');
  const [bulk, setBulk] = useState<(typeof BULK)[number][0]>();
  const [bulkValue, setBulkValue] = useState('');
  const [toDelete, setToDelete] = useState<Row | null>(null);
  const done = (msg: string) => { toast.success(msg); setSelected(new Set()); return qc.invalidateQueries({ queryKey: ['products'] }); };
  const bulkM = useMutation({ mutationFn: () => adminBulkProducts({ data: { ids: [...selected], action: bulk!, value: bulkValue ? Number(bulkValue) : undefined } }), onSuccess: () => done('Products updated'), onError: e => toast.error(e.message) });
  const del = useMutation({ mutationFn: (id: string) => adminDeleteProduct({ data: { id } }), onSuccess: () => done('Product deleted'), onError: e => toast.error(e.message) });
  const dup = useMutation({ mutationFn: (id: string) => adminDuplicateProduct({ data: { id } }), onSuccess: r => { done('Duplicated as inactive draft'); navigate({ to: '/admin/products/$id', params: { id: r.id } }); }, onError: e => toast.error(e.message) });
  const imp = useMutation({ mutationFn: (rows: Record<string, string>[]) => adminImportProducts({ data: { rows } }), onSuccess: r => done(`Imported ${r.count} products`), onError: e => toast.error(e.message) });
  const rows = useMemo(() => data.filter(p => status === 'all' || (status === 'active' ? p.active : status === 'inactive' ? !p.active : status === 'low' ? p.stock > 0 && p.stock <= (p.lowStockThreshold ?? 5) : p.stock <= 0)), [data, status]);
  const exportCsv = () => downloadFile('products.csv', toCsv(data.map(p => ({ name: p.name, sku: p.sku, brand: p.brand, categorySlug: p.categorySlug, subcategorySlug: p.subcategorySlug, regularPrice: p.regularPrice, salePrice: p.salePrice ?? '', stock: p.stock, images: p.image, featured: p.featured, bestSeller: p.bestSeller, newArrival: p.newArrival, active: p.active }))));
  const columns: Column<Row>[] = [
    { key: 'name', header: 'Product', sort: r => r.name, cell: r => <div className="flex items-center gap-3"><div className="h-12 w-10 shrink-0 overflow-hidden rounded"><ProductImage src={r.image} name={r.name} /></div><div><p className="font-medium">{r.name}</p><p className="text-xs text-muted-foreground">{r.brand} {r.sku && `· ${r.sku}`}</p></div></div> },
    { key: 'cat', header: 'Category', sort: r => r.categorySlug, cell: r => <span className="text-xs">{r.categorySlug || '—'}</span> },
    { key: 'price', header: 'Price', sort: r => r.price, cell: r => <span>{money(r.price)}{r.compareAt && <span className="ml-1 text-xs text-muted-foreground line-through">{money(r.compareAt)}</span>}</span> },
    { key: 'stock', header: 'Stock', sort: r => r.stock, cell: r => <span className={r.stock <= 0 ? 'text-destructive' : r.stock <= (r.lowStockThreshold ?? 5) ? 'text-amber-700' : ''}>{r.stock}</span> },
    { key: 'flags', header: 'Flags', cell: r => <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{[r.featured && 'Featured', r.bestSeller && 'Best', r.newArrival && 'New', r.trending && 'Trend'].filter(Boolean).join(' · ')}</span> },
    { key: 'status', header: 'Status', sort: r => (r.active ? 1 : 0), cell: r => <span className={r.active ? 'text-emerald-700' : 'text-muted-foreground'}>{r.active ? 'Active' : 'Hidden'}</span> },
    { key: 'act', header: '', cell: r => <div className="flex justify-end gap-1" onClick={e => e.stopPropagation()}><Button size="icon" variant="ghost" aria-label="Duplicate" onClick={() => dup.mutate(r.id)}><Copy className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label="Delete" onClick={() => setToDelete(r)}><Trash2 className="h-4 w-4" /></Button></div> },
  ];
  return (
    <div>
      <PageHeader title="Products" description={`${data.length} products in your catalog`} actions={<>
        <label className="inline-flex h-9 cursor-pointer items-center rounded-md border border-input px-3 text-sm hover:bg-accent/10"><Upload className="mr-2 h-4 w-4" />Import CSV<input type="file" accept=".csv,text/csv" className="hidden" onChange={async e => { const f = e.target.files?.[0]; if (!f) return; const rows = parseCsv(await f.text()); if (!rows.length) return toast.error('No rows found'); imp.mutate(rows.slice(0, 500)); e.target.value = ''; }} /></label>
        <Button variant="outline" size="sm" onClick={exportCsv}><Download className="mr-2 h-4 w-4" />Export CSV</Button>
        <Button asChild size="sm"><Link to="/admin/products/$id" params={{ id: 'new' }}><Plus className="mr-2 h-4 w-4" />Add product</Link></Button>
      </>} />
      {!data.length && <div className="mb-6 rounded-lg border border-dashed border-accent/60 bg-secondary/40 p-6 text-sm"><p className="font-medium">Your catalog is empty.</p><p className="mt-1 text-muted-foreground">Add your first product, or import a CSV with columns: name, sku, brand, categorySlug, subcategorySlug, regularPrice, salePrice, stock, images (URLs separated by |), featured, bestSeller, newArrival, active.</p></div>}
      <DataTable rows={rows} columns={columns} search={r => `${r.name} ${r.brand} ${r.sku}`} onRowClick={r => navigate({ to: '/admin/products/$id', params: { id: r.id } })} selectable selected={selected} onSelect={setSelected}
        toolbar={<>
          <Select value={status} onValueChange={setStatus}><SelectTrigger className="w-36"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Hidden</SelectItem><SelectItem value="low">Low stock</SelectItem><SelectItem value="out">Out of stock</SelectItem></SelectContent></Select>
          {selected.size > 0 && <div className="flex items-center gap-2"><span className="text-sm">{selected.size} selected</span>
            <Select value={bulk} onValueChange={v => setBulk(v as typeof bulk)}><SelectTrigger className="w-48"><SelectValue placeholder="Bulk action" /></SelectTrigger><SelectContent>{BULK.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>
            {(bulk === 'percentOff' || bulk === 'setStock') && <Input className="w-24" type="number" placeholder={bulk === 'percentOff' ? '%' : 'Qty'} value={bulkValue} onChange={e => setBulkValue(e.target.value)} />}
            <Button size="sm" disabled={!bulk || bulkM.isPending} onClick={() => bulkM.mutate()}>Apply</Button></div>}
        </>} />
      <AlertDialog open={!!toDelete} onOpenChange={o => !o && setToDelete(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete {toDelete?.name}?</AlertDialogTitle><AlertDialogDescription>This removes the product from your store. Existing orders keep their records.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => toDelete && del.mutate(toDelete.id)}>Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
