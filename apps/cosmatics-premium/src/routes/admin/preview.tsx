import { useEffect, useRef, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { ExternalLink, Laptop, RefreshCw, Smartphone, Tablet } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Switch } from '@project/components/ui/switch';
import { cn } from '@project/components/lib/utils';
import { PageHeader } from '../../components/admin/kit';

const DEVICES = [
  { id: 'desktop', label: 'Desktop', icon: Laptop, width: '100%', height: 760 },
  { id: 'tablet', label: 'Tablet', icon: Tablet, width: '820px', height: 1000 },
  { id: 'mobile', label: 'Mobile', icon: Smartphone, width: '390px', height: 780 },
] as const;
const PAGES = [['/', 'Home'], ['/shop', 'Shop'], ['/cart', 'Bag'], ['/about', 'About'], ['/contact', 'Contact']] as const;

export const Route = createFileRoute('/admin/preview')({ component: Preview });

function Preview() {
  const [device, setDevice] = useState<(typeof DEVICES)[number]['id']>('desktop');
  const [path, setPath] = useState('/');
  const [draft, setDraft] = useState('/');
  const [key, setKey] = useState(0);
  const [auto, setAuto] = useState(true);
  const ref = useRef<HTMLIFrameElement>(null);
  const d = DEVICES.find(x => x.id === device)!;
  const refresh = () => setKey(k => k + 1);

  // Reload when the owner returns to this tab (e.g. after saving in another tab) and every 15s when auto is on.
  useEffect(() => {
    if (!auto) return;
    const t = setInterval(refresh, 15000);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(t); window.removeEventListener('focus', onFocus); };
  }, [auto]);

  const go = (p: string) => { const v = p.startsWith('/') ? p : `/${p}`; setPath(v); setDraft(v); refresh(); };

  return (
    <div>
      <PageHeader title="Live website preview" description="Your real store, reading the same database. Saved changes to products, prices, stock, banners and categories show here right away." actions={<Button asChild variant="outline"><a href={path} target="_blank" rel="noreferrer"><ExternalLink className="mr-2 h-4 w-4" />Open in new tab</a></Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
        <div className="flex rounded-md border border-border p-0.5">
          {DEVICES.map(x => <button key={x.id} onClick={() => setDevice(x.id)} className={cn('flex items-center gap-1.5 rounded px-3 py-1.5 text-sm', device === x.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}><x.icon className="h-4 w-4" />{x.label}</button>)}
        </div>
        <div className="flex flex-wrap gap-1">{PAGES.map(([p, l]) => <Button key={p} size="sm" variant={path === p ? 'secondary' : 'ghost'} onClick={() => go(p)}>{l}</Button>)}</div>
        <form className="flex min-w-[200px] flex-1 gap-2" onSubmit={e => { e.preventDefault(); go(draft); }}><Input value={draft} onChange={e => setDraft(e.target.value)} placeholder="/product/your-product" /><Button type="submit" variant="outline">Go</Button></form>
        <label className="flex items-center gap-2 text-sm">Auto-refresh<Switch checked={auto} onCheckedChange={setAuto} /></label>
        <Button onClick={refresh}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
      </div>
      <div className="flex justify-center overflow-auto rounded-xl bg-muted/60 p-4">
        <iframe key={key} ref={ref} src={path} title="Store preview" style={{ width: d.width, height: d.height }} className={cn('max-w-full rounded-lg border border-border bg-background shadow-xl transition-all', device === 'mobile' && 'rounded-[2rem] border-8 border-foreground/80')} />
      </div>
    </div>
  );
}
