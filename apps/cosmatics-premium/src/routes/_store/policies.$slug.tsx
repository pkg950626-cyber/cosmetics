import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { useSite } from '../../lib/queries';

const POLICIES = { shipping: 'Shipping Policy', returns: 'Return & Refund Policy', privacy: 'Privacy Policy', terms: 'Terms & Conditions' } as const;

export const Route = createFileRoute('/_store/policies/$slug')({
  beforeLoad: ({ params }) => { if (!(params.slug in POLICIES)) throw notFound(); },
  head: ({ params }) => ({ meta: [{ title: `${POLICIES[params.slug as keyof typeof POLICIES] ?? 'Policy'} — COSMATICS PREMIUM` }] }),
  component: Policy,
});

function Policy() {
  const { slug } = Route.useParams();
  const { settings } = useSite();
  const key = slug as keyof typeof POLICIES;
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <p className="eyebrow">Policies</p>
      <h1 className="display mt-2 text-5xl">{POLICIES[key]}</h1>
      <div className="mt-4 flex flex-wrap gap-4 text-xs uppercase tracking-widest text-muted-foreground">{Object.entries(POLICIES).map(([k, v]) => <Link key={k} to="/policies/$slug" params={{ slug: k }} className={k === slug ? 'text-foreground underline underline-offset-4' : ''}>{v}</Link>)}</div>
      <div className="mt-10 whitespace-pre-line leading-relaxed text-muted-foreground">{settings.content.policies[key]}</div>
    </div>
  );
}
