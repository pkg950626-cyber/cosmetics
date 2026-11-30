import { MessageCircle } from 'lucide-react';
import { cn } from '@project/components/lib/utils';
import { waLink } from '../../lib/shared';
import { useSite } from '../../lib/queries';

type Kind = 'support' | 'inquiry' | 'order';

export function useWhatsApp(kind: Kind, message?: string) {
  const { settings } = useSite();
  const wa = settings.whatsapp;
  const allowed = kind === 'support' ? wa.supportButton : kind === 'inquiry' ? wa.inquiryButton : wa.orderButton;
  if (!allowed) return null;
  return waLink(wa, message ?? wa.defaultMessage);
}

export function WhatsAppButton({ kind, message, label, className }: { kind: Kind; message?: string; label?: string; className?: string }) {
  const href = useWhatsApp(kind, message);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noreferrer" className={cn('inline-flex items-center justify-center gap-2 rounded-sm border border-[#25D366]/40 bg-[#25D366]/10 px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-[#25D366]/20', className)}>
      <MessageCircle className="h-4 w-4 text-[#1da851]" /> {label ?? 'Chat on WhatsApp'}
    </a>
  );
}

export function WhatsAppFloat() {
  const href = useWhatsApp('support');
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noreferrer" aria-label="WhatsApp support" className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl transition hover:scale-105">
      <MessageCircle className="h-6 w-6" />
    </a>
  );
}
