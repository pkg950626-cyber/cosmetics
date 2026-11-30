import { useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, Download, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { useUpload } from 'zitejs/upload';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Switch } from '@project/components/ui/switch';
import { Skeleton } from '@project/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@project/components/ui/alert';
import { adminExportBackup, adminGetSettings, adminSaveSettings } from '../../lib/admin.functions';
import { waLink, type SiteSettings } from '../../lib/shared';
import { Card, Field, PageHeader, downloadFile } from '../../components/admin/kit';

const q = queryOptions({ queryKey: ['site', 'adminSettings'], queryFn: () => adminGetSettings() });

export const Route = createFileRoute('/admin/settings')({ loader: ({ context }) => context.queryClient.query(q), pendingComponent: () => <Skeleton className="h-[600px]" />, component: Settings });

type Path = string;
const get = (o: any, p: Path) => p.split('.').reduce((x, k) => x?.[k], o);
const setIn = (o: any, p: Path, v: unknown): any => { const [k, ...rest] = p.split('.'); return { ...o, [k]: rest.length ? setIn(o[k], rest.join('.'), v) : v }; };

function Settings() {
  const { data } = useSuspenseQuery(q);
  const [s, setS] = useState<SiteSettings>(data);
  const qc = useQueryClient();
  const { upload, isUploading } = useUpload();
  const save = useMutation({ mutationFn: () => adminSaveSettings({ data: { settings: s } }), onSuccess: () => { toast.success('Settings saved — the live store is updated'); return qc.invalidateQueries({ queryKey: ['site'] }); }, onError: e => toast.error(e.message) });
  const backup = useMutation({ mutationFn: () => adminExportBackup(), onSuccess: d => downloadFile(`cosmatics-backup-${d.exportedAt.slice(0, 10)}.json`, JSON.stringify(d, null, 2), 'application/json'), onError: e => toast.error(e.message) });
  const set = (p: Path, v: unknown) => setS(x => setIn(x, p, v));
  const T = ({ p, label, area, hint, type }: { p: Path; label: string; area?: boolean; hint?: string; type?: string }) => (
    <Field label={label} hint={hint}>{area ? <Textarea rows={5} value={get(s, p) ?? ''} onChange={e => set(p, e.target.value)} /> : <Input type={type} value={get(s, p) ?? ''} onChange={e => set(p, type === 'number' ? Number(e.target.value) : e.target.value)} />}</Field>
  );
  const S = ({ p, label }: { p: Path; label: string }) => <label className="flex items-center justify-between gap-4 text-sm">{label}<Switch checked={!!get(s, p)} onCheckedChange={v => set(p, v)} /></label>;
  const Img = ({ p, label }: { p: Path; label: string }) => (
    <Field label={label}><div className="flex items-center gap-3">{get(s, p) && <img src={get(s, p)} alt="" className="h-12 w-12 rounded border object-contain" />}
      <Input type="file" accept="image/*" disabled={isUploading} onChange={async e => { const f = e.target.files?.[0]; if (!f) return; if (!f.type.startsWith('image/') || f.size > 10 * 1024 * 1024) return toast.error('Images under 10 MB only'); try { set(p, (await upload(f)).url); } catch { toast.error('Upload failed'); } }} />
      {get(s, p) && <Button size="sm" variant="ghost" onClick={() => set(p, '')}>Clear</Button>}</div></Field>
  );
  const waPreview = waLink({ ...s.whatsapp, enabled: true }, s.whatsapp.defaultMessage);
  return (
    <div className="pb-24">
      <PageHeader title="Website settings" description="Everything here saves to the database and updates the live store." actions={<Button onClick={() => save.mutate()} disabled={save.isPending || isUploading}>{save.isPending ? 'Saving…' : 'Save settings'}</Button>} />
      <Tabs defaultValue="general">
        <TabsList className="mb-6 flex h-auto flex-wrap justify-start">{['general', 'design', 'content', 'store', 'whatsapp', 'integrations', 'security'].map(t => <TabsTrigger key={t} value={t} className="capitalize">{t === 'whatsapp' ? 'WhatsApp' : t}</TabsTrigger>)}</TabsList>
        <TabsContent value="general"><Card><div className="grid gap-4 md:grid-cols-2">
          {T({ p: "general.siteName", label: "Website name" })}{T({ p: "general.tagline", label: "Tagline" })}{T({ p: "general.description", label: "Description", area: true })}
          <div className="space-y-4">{Img({ p: "general.logoUrl", label: "Logo" })}{Img({ p: "general.faviconUrl", label: "Favicon" })}</div>
          {T({ p: "general.contactEmail", label: "Contact email" })}{T({ p: "general.contactPhone", label: "Contact phone" })}{T({ p: "general.address", label: "Address" })}
          {T({ p: "general.currency", label: "Currency code", hint: "e.g. PKR" })}{T({ p: "general.currencySymbol", label: "Currency symbol", hint: "e.g. Rs" })}
          {T({ p: "general.timezone", label: "Time zone" })}{T({ p: "general.language", label: "Language" })}{T({ p: "general.country", label: "Country" })}
        </div></Card></TabsContent>
        <TabsContent value="design"><div className="space-y-6">
          <Card title="Brand & header"><div className="grid gap-4 md:grid-cols-2">
            <Field label="Accent colour" hint="Emerald green (#16A34A) by default — used for buttons, links and highlights"><div className="flex gap-2"><Input type="color" className="w-16 p-1" value={hslToHex(s.design.accentHsl)} onChange={e => set('design.accentHsl', hexToHsl(e.target.value))} /><Input value={s.design.accentHsl} onChange={e => set('design.accentHsl', e.target.value)} /></div></Field>
            {T({ p: "design.announcement", label: "Announcement bar", hint: "Leave empty to hide" })}{T({ p: "design.footerText", label: "Footer text" })}
          </div></Card>
          <Card title="Homepage hero"><div className="grid gap-4 md:grid-cols-2">{T({ p: "design.heroEyebrow", label: "Eyebrow" })}{T({ p: "design.heroTitle", label: "Headline" })}{T({ p: "design.heroSubtitle", label: "Sub-headline", area: true })}<div className="space-y-4">{T({ p: "design.heroCta", label: "Button text" })}{Img({ p: "design.heroImage", label: "Hero image (optional — replaces the default)" })}</div></div></Card>
          <Card title="Homepage sections"><div className="grid gap-3 md:grid-cols-2">{Object.keys(s.design.sections).map(k => <div key={k}>{S({ p: `design.sections.${k}`, label: `Show ${k.replace(/([A-Z])/g, ' $1').toLowerCase()}` })}</div>)}</div></Card>
        </div></TabsContent>
        <TabsContent value="content"><div className="space-y-6">
          <Card title="Pages"><div className="grid gap-4">{T({ p: "content.about", label: "About us", area: true })}{T({ p: "content.contactIntro", label: "Contact page intro", area: true })}</div></Card>
          <Card title="Policies"><div className="grid gap-4 md:grid-cols-2">{T({ p: "content.policies.shipping", label: "Shipping policy", area: true })}{T({ p: "content.policies.returns", label: "Return & refund policy", area: true })}{T({ p: "content.policies.privacy", label: "Privacy policy", area: true })}{T({ p: "content.policies.terms", label: "Terms & conditions", area: true })}</div></Card>
          <Card title="FAQs" actions={<Button size="sm" variant="outline" onClick={() => set('content.faqs', [...s.content.faqs, { q: '', a: '' }])}><Plus className="mr-1 h-4 w-4" />Add</Button>}>
            <div className="space-y-3">{s.content.faqs.map((f, i) => <div key={i} className="grid gap-2 rounded-md border border-border p-3 md:grid-cols-[1fr_2fr_auto]"><Input placeholder="Question" value={f.q} onChange={e => set('content.faqs', s.content.faqs.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))} /><Textarea placeholder="Answer" value={f.a} onChange={e => set('content.faqs', s.content.faqs.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} /><Button size="icon" variant="ghost" onClick={() => set('content.faqs', s.content.faqs.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button></div>)}</div>
          </Card>
        </div></TabsContent>
        <TabsContent value="store"><Card><div className="grid gap-4 md:grid-cols-3">
          {T({ p: "store.taxPercent", label: "Tax %", type: "number" })}{T({ p: "store.freeShippingThreshold", label: "Free shipping over (store-wide)", type: "number", hint: "0 = off" })}{T({ p: "store.minOrder", label: "Minimum order amount", type: "number" })}
          {T({ p: "store.lowStockDefault", label: "Default low-stock alert", type: "number" })}{T({ p: "store.orderPrefix", label: "Order number prefix" })}
          <div className="md:col-span-3 text-sm text-muted-foreground">Delivery zones, payment methods and coupons have their own pages: <Link to="/admin/shipping" className="underline">Shipping</Link> · <Link to="/admin/payments" className="underline">Payments</Link> · <Link to="/admin/coupons" className="underline">Coupons</Link>. The return policy text lives under Content.</div>
        </div></Card></TabsContent>
        <TabsContent value="whatsapp"><div className="space-y-6">
          {(!s.whatsapp.enabled || !s.whatsapp.number) && <Alert><AlertTriangle className="h-4 w-4" /><AlertTitle>WhatsApp buttons are hidden</AlertTitle><AlertDescription>Add your number and turn WhatsApp on to show buttons on the homepage, product pages, bag, checkout and contact page.</AlertDescription></Alert>}
          <Card title="Number"><div className="grid gap-4 md:grid-cols-3">{S({ p: "whatsapp.enabled", label: "Enable WhatsApp" })}{T({ p: "whatsapp.countryCode", label: "Default country code", hint: "e.g. 92" })}{T({ p: "whatsapp.number", label: "WhatsApp number", hint: "e.g. 3001234567" })}</div>
            {waPreview && <a href={waPreview} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm underline">Test link</a>}</Card>
          <Card title="Buttons"><div className="grid gap-3 md:grid-cols-3">{S({ p: "whatsapp.orderButton", label: "Order buttons (bag, checkout)" })}{S({ p: "whatsapp.inquiryButton", label: "Product inquiry button" })}{S({ p: "whatsapp.supportButton", label: "Customer support buttons" })}</div></Card>
          <Card title="Messages"><div className="grid gap-4">{T({ p: "whatsapp.defaultMessage", label: "Default / support message" })}{T({ p: "whatsapp.inquiryMessage", label: "Product inquiry message", hint: "{product} is replaced with the product name" })}{T({ p: "whatsapp.orderMessage", label: "Order confirmation message", hint: "{order} and {total} are replaced automatically" })}</div></Card>
        </div></TabsContent>
        <TabsContent value="integrations"><div className="space-y-6">
          <Alert><AlertTriangle className="h-4 w-4" /><AlertTitle>Email notifications need setup</AlertTitle><AlertDescription>No email provider is connected yet, so no emails are sent. Customers and staff receive in-app notifications instead (order updates, payment status, new orders, support replies). Sign-in codes are emailed by the platform. Ask your developer/assistant to connect an email provider (Gmail, Outlook or SMTP) to enable order emails.</AlertDescription></Alert>
          <Card title="Notification rules"><div className="grid gap-3 md:grid-cols-3">{S({ p: "notifications.newOrderAlert", label: "New order alerts for staff" })}{S({ p: "notifications.lowStockAlert", label: "Low stock on dashboard" })}{S({ p: "notifications.customerStatusUpdates", label: "Customer status updates" })}</div></Card>
          <Card title="Social media"><div className="grid gap-4 md:grid-cols-2">{T({ p: "social.instagram", label: "Instagram URL" })}{T({ p: "social.facebook", label: "Facebook URL" })}{T({ p: "social.tiktok", label: "TikTok URL" })}{T({ p: "social.youtube", label: "YouTube URL" })}</div></Card>
          <Card title="SEO"><div className="grid gap-4 md:grid-cols-2">{T({ p: "seo.title", label: "Site title" })}{T({ p: "seo.keywords", label: "Keywords" })}{T({ p: "seo.description", label: "Meta description", area: true })}</div></Card>
          <Card title="Analytics">{T({ p: "analytics.gaId", label: "Google Analytics measurement ID", hint: "Saved for your analytics setup (e.g. G-XXXX). Tracking is not active until analytics is connected." })}</Card>
        </div></TabsContent>
        <TabsContent value="security"><div className="grid gap-6 md:grid-cols-2">
          <Card title="Access control"><ul className="space-y-2 text-sm text-muted-foreground">{['Passwordless email-code sign-in with secure platform sessions', 'Every admin action is permission-checked on the server', 'Initial super owners: pkg950626@gmail.com, sudais7881@gmail.com', 'Suspended users cannot place orders or access the panel'].map(x => <li key={x} className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />{x}</li>)}</ul>
            <div className="mt-4 flex gap-2"><Button asChild variant="outline" size="sm"><Link to="/admin/roles">Role permissions</Link></Button><Button asChild variant="outline" size="sm"><Link to="/admin/activity">Activity log</Link></Button><Button asChild variant="outline" size="sm"><Link to="/admin/customers">Last seen</Link></Button></div></Card>
          <Card title="Backup & export"><p className="text-sm text-muted-foreground">Download a JSON backup of settings, products, categories, orders, coupons, shipping, payment methods and roles. The database also keeps platform backups with point-in-time restore.</p>
            <Button className="mt-4" variant="outline" disabled={backup.isPending} onClick={() => backup.mutate()}><Download className="mr-2 h-4 w-4" />{backup.isPending ? 'Preparing…' : 'Download backup'}</Button></Card>
        </div></TabsContent>
      </Tabs>
    </div>
  );
}

function hexToHsl(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b); let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) { const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min); h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}
function hslToHex(hsl: string) {
  const [h, s, l] = hsl.replace(/%/g, '').split(/\s+/).map(Number); if ([h, s, l].some(isNaN)) return '#16a34a';
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => { const k = (n + h / 30) % 12; const c = l / 100 - a * Math.max(Math.min(k - 3, 9 - k, 1), -1); return Math.round(255 * c).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
}
