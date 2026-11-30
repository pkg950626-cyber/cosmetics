import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { saveAddresses } from '../../../../lib/account.functions';
import { useMe } from '../../../../lib/queries';
import type { Address } from '../../../../lib/shared';

export const Route = createFileRoute('/_store/_auth/account/addresses')({ component: Addresses });

function Addresses() {
  const me = useMe();
  const [list, setList] = useState<Address[] | null>(null);
  const addresses = list ?? me?.addresses ?? [];
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (next: Address[]) => saveAddresses({ data: { addresses: next } }),
    onSuccess: () => { toast.success('Addresses saved'); setList(null); return qc.invalidateQueries({ queryKey: ['profiles'] }); },
    onError: e => toast.error(e.message),
  });
  const update = (i: number, patch: Partial<Address>) => setList(addresses.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  return (
    <div>
      <div className="flex items-center justify-between"><h2 className="font-serif text-3xl">Saved addresses</h2>
        <Button variant="outline" disabled={addresses.length >= 10} onClick={() => setList([...addresses, { id: crypto.randomUUID(), label: addresses.length ? 'Other' : 'Home', fullName: me?.fullName ?? '', phone: me?.phone ?? '', address: '', city: '' }])}><Plus className="mr-2 h-4 w-4" />Add address</Button></div>
      {!addresses.length && <p className="mt-6 text-sm text-muted-foreground">No saved addresses. Add one to speed up checkout.</p>}
      <div className="mt-6 grid gap-4 md:grid-cols-2">{addresses.map((a, i) => (
        <div key={a.id} className="space-y-2 rounded-sm border border-border p-5">
          <div className="flex gap-2"><Input value={a.label} onChange={e => update(i, { label: e.target.value })} className="font-medium" /><Button variant="ghost" size="icon" aria-label="Remove" onClick={() => setList(addresses.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button></div>
          <Input placeholder="Full name" value={a.fullName} onChange={e => update(i, { fullName: e.target.value })} />
          <Input placeholder="Phone" value={a.phone} onChange={e => update(i, { phone: e.target.value })} />
          <Textarea placeholder="Address" value={a.address} onChange={e => update(i, { address: e.target.value })} />
          <Input placeholder="City" value={a.city} onChange={e => update(i, { city: e.target.value })} />
        </div>
      ))}</div>
      {list && <Button className="mt-6" disabled={m.isPending} onClick={() => m.mutate(addresses)}>{m.isPending ? 'Saving…' : 'Save addresses'}</Button>}
    </div>
  );
}
