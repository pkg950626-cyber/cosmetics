import { Link } from '@tanstack/react-router';
import { Instagram, Facebook, Youtube, Music2 } from 'lucide-react';
import { useSite } from '../../lib/queries';
import { Logo } from './Header';

export function Footer() {
  const { settings, categories } = useSite();
  const g = settings.general; const s = settings.social;
  const tops = categories.filter(c => !c.parentSlug);
  const socials = [[s.instagram, Instagram, 'Instagram'], [s.facebook, Facebook, 'Facebook'], [s.tiktok, Music2, 'TikTok'], [s.youtube, Youtube, 'YouTube']] as const;
  return (
    <footer className="mt-24 bg-primary text-primary-foreground">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 md:grid-cols-5 md:px-8">
        <div className="md:col-span-2">
          <Logo className="text-primary-foreground" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-primary-foreground/70">{settings.design.footerText}</p>
          <div className="mt-6 flex gap-3">
            {socials.filter(([url]) => url).map(([url, Icon, label]) => (
              <a key={label} href={url} target="_blank" rel="noreferrer" aria-label={label} className="rounded-full border border-primary-foreground/20 p-2.5 hover:border-accent hover:text-accent"><Icon className="h-4 w-4" /></a>
            ))}
          </div>
        </div>
        <FooterCol title="Shop" links={[{ to: '/shop', label: 'Shop All' }, ...tops.map(c => ({ to: `/category/${c.slug}`, label: c.name }))]} />
        <FooterCol title="Care" links={[{ to: '/account', label: 'My Account' }, { to: '/account/orders', label: 'My Orders' }, { to: '/track-order', label: 'Track Order' }, { to: '/contact', label: 'Contact Us' }, { to: '/faqs', label: 'FAQs' }]} />
        <FooterCol title="House" links={[{ to: '/about', label: 'About Us' }, { to: '/policies/shipping', label: 'Shipping Policy' }, { to: '/policies/returns', label: 'Returns & Refunds' }, { to: '/policies/privacy', label: 'Privacy Policy' }, { to: '/policies/terms', label: 'Terms & Conditions' }]} />
      </div>
      <div className="border-t border-primary-foreground/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-primary-foreground/50 md:flex-row md:px-8">
          <p>© {new Date().getFullYear()} {g.siteName}. All rights reserved.</p>
          <p>{[g.contactEmail, g.contactPhone].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <div>
      <p className="mb-4 text-[11px] uppercase tracking-[0.28em] text-accent">{title}</p>
      <ul className="space-y-2.5 text-sm text-primary-foreground/70">
        {links.map(l => <li key={l.to}><a href={l.to} className="hover:text-primary-foreground">{l.label}</a></li>)}
      </ul>
    </div>
  );
}
void Link;
