import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { toast } from 'sonner';
import { Mail, Phone, MapPin, CheckCircle2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { submitContact } from '../../lib/store.functions';
import { useSite, useMe } from '../../lib/queries';
import { WhatsAppButton } from '../../components/store/WhatsApp';

export const Route = createFileRoute('/_store/contact')({ head: () => ({ meta: [{ title: 'Contact — COSMATICS PREMIUM' }] }), component: Contact });

const schema = z.object({ name: z.string().min(2, { error: 'Enter your name' }), email: z.string().email({ error: 'Enter a valid email' }), subject: z.string().min(3, { error: 'Add a subject' }), message: z.string().min(10, { error: 'Message must be at least 10 characters' }) });
const CATS = ['General', 'Order', 'Payment', 'Complaint', 'Product'] as const;

function Contact() {
  const { settings } = useSite();
  const me = useMe();
  const g = settings.general;
  const [form, setForm] = useState({ name: me?.fullName ?? '', email: me?.email ?? '', subject: '', orderNumber: '', category: 'General' as (typeof CATS)[number], message: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({ mutationFn: () => submitContact({ data: { ...form, orderNumber: form.orderNumber || undefined } }), onError: e => toast.error(e.message) });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = (e: React.FormEvent) => { e.preventDefault(); const r = schema.safeParse(form); if (!r.success) return setErrors(Object.fromEntries(r.error.issues.map(i => [i.path[0], i.message]))); setErrors({}); m.mutate(); };
  return (
    <div className="mx-auto grid max-w-6xl gap-16 px-4 py-16 md:grid-cols-[1fr_1.3fr] md:px-8">
      <div>
        <p className="eyebrow">We're here to help</p><h1 className="display mt-2 text-5xl">Contact us</h1>
        <p className="mt-4 text-muted-foreground">{settings.content.contactIntro}</p>
        <div className="mt-8 space-y-4 text-sm">
          {g.contactEmail && <p className="flex items-center gap-3"><Mail className="h-4 w-4 text-accent" /><a href={`mailto:${g.contactEmail}`}>{g.contactEmail}</a></p>}
          {g.contactPhone && <p className="flex items-center gap-3"><Phone className="h-4 w-4 text-accent" />{g.contactPhone}</p>}
          {g.address && <p className="flex items-center gap-3"><MapPin className="h-4 w-4 text-accent" />{g.address}</p>}
        </div>
        <WhatsAppButton kind="support" className="mt-8" />
      </div>
      {m.isSuccess ? <div className="flex flex-col items-center justify-center rounded-sm border border-border p-12 text-center"><CheckCircle2 className="h-10 w-10 text-accent" /><p className="display mt-4 text-3xl">Message received</p><p className="mt-2 text-muted-foreground">Our team will get back to you soon.</p></div> : (
        <form onSubmit={submit} className="space-y-4 rounded-sm border border-border p-8">
          <div className="grid gap-4 md:grid-cols-2"><F e={errors.name}><Input placeholder="Name" value={form.name} onChange={set('name')} /></F><F e={errors.email}><Input placeholder="Email" value={form.email} onChange={set('email')} /></F></div>
          <div className="grid gap-4 md:grid-cols-2">
            <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v as typeof f.category }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{CATS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
            <Input placeholder="Order number (optional)" value={form.orderNumber} onChange={set('orderNumber')} />
          </div>
          <F e={errors.subject}><Input placeholder="Subject" value={form.subject} onChange={set('subject')} /></F>
          <F e={errors.message}><Textarea rows={6} placeholder="Your message" value={form.message} onChange={set('message')} /></F>
          <Button size="lg" className="w-full rounded-sm text-xs uppercase tracking-[0.25em]" disabled={m.isPending}>{m.isPending ? 'Sending…' : 'Send message'}</Button>
        </form>
      )}
    </div>
  );
}
function F({ e, children }: { e?: string; children: React.ReactNode }) { return <div className="space-y-1">{children}{e && <p className="text-xs text-destructive">{e}</p>}</div>; }
