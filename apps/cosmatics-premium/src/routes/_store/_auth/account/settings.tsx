import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { KeyRound, LogOut } from 'lucide-react';
import { logout } from 'zitejs/auth';
import { Button } from '@project/components/ui/button';
import { Switch } from '@project/components/ui/switch';
import { updateMyProfile } from '../../../../lib/account.functions';
import { useMe } from '../../../../lib/queries';

export const Route = createFileRoute('/_store/_auth/account/settings')({ component: AccountSettings });

function AccountSettings() {
  const me = useMe();
  const qc = useQueryClient();
  const [prefs, setPrefs] = useState(me?.preferences ?? { orderUpdates: true, promotions: false });
  const m = useMutation({
    mutationFn: (p: Record<string, boolean>) => updateMyProfile({ data: { fullName: me?.fullName || 'Customer', phone: me?.phone ?? '', preferences: p } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profiles'] }),
    onError: e => { toast.error(e.message); setPrefs(me?.preferences ?? prefs); },
  });
  const toggle = (k: string, v: boolean) => { const next = { ...prefs, [k]: v }; setPrefs(next); m.mutate(next); };
  return (
    <div className="space-y-8">
      <h2 className="font-serif text-3xl">Account settings</h2>
      <section className="space-y-4 rounded-sm border border-border p-6">
        <p className="eyebrow">Notification preferences</p>
        <Pref label="Order and payment updates" desc="Shown in your notifications when your order changes." checked={prefs.orderUpdates ?? true} onChange={v => toggle('orderUpdates', v)} />
        <Pref label="Offers and new arrivals" desc="Hear about promotions and launches." checked={prefs.promotions ?? false} onChange={v => toggle('promotions', v)} />
      </section>
      <section className="rounded-sm border border-border p-6">
        <p className="eyebrow">Sign-in & security</p>
        <div className="mt-3 flex gap-3 text-sm"><KeyRound className="h-5 w-5 text-accent" /><p className="text-muted-foreground">Your account is passwordless: each time you sign in we email a one-time code to <b className="text-foreground">{me?.email}</b>. There is no password to change or leak, and signing out ends this session.</p></div>
        <Button variant="outline" className="mt-5" onClick={() => logout()}><LogOut className="mr-2 h-4 w-4" />Sign out</Button>
      </section>
    </div>
  );
}

function Pref({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="flex items-center justify-between gap-4"><span><span className="block font-medium">{label}</span><span className="text-sm text-muted-foreground">{desc}</span></span><Switch checked={checked} onCheckedChange={onChange} /></label>;
}
