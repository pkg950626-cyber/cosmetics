import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowRight, Gem, Leaf, ShieldCheck, Truck } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { productsQuery, productsByIdsQuery, useSite } from '../../lib/queries';
import { recentStore } from '../../lib/local';
import { ProductGrid, type CardProduct } from '../../components/store/ProductCard';
import { WhatsAppButton } from '../../components/store/WhatsApp';

export const Route = createFileRoute('/_store/')({ component: Home });

function Home() {
  const { settings, categories } = useSite();
  const d = settings.design;
  const tops = categories.filter(c => !c.parentSlug);
  return (
    <div>
      <section className="relative h-[82vh] min-h-[560px] w-full overflow-hidden">
        <img src={d.heroImage || 'https://images.fillout.com/941563/qcxsksc5uv/generated-images/oF7HHiASjrCw24DXsuzxYB/img_46U7rflKhkwngVb7.jpg'} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/25 to-transparent" />
        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-center px-4 md:px-8">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: 'easeOut' }} className="max-w-xl text-white">
            <p className="text-[11px] uppercase tracking-[0.35em] text-white/80">{d.heroEyebrow}</p>
            <h1 className="display mt-5 text-5xl leading-[1.05] md:text-7xl">{d.heroTitle}</h1>
            <p className="mt-6 text-lg text-white/85">{d.heroSubtitle}</p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-none bg-white px-8 text-xs uppercase tracking-[0.25em] text-black hover:bg-white/90"><Link to="/shop">{d.heroCta}</Link></Button>
              <Button asChild size="lg" variant="outline" className="rounded-none border-white/60 bg-transparent px-8 text-xs uppercase tracking-[0.25em] text-white hover:bg-white/10 hover:text-white"><Link to="/collections/$type" params={{ type: 'new-arrivals' }}>New arrivals</Link></Button>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 md:grid-cols-4 md:px-8">
          {[[Gem, 'Authentic luxury'], [ShieldCheck, 'Verified payments'], [Truck, 'Nationwide delivery'], [Leaf, 'Thoughtful formulas']].map(([Icon, t]) => {
            const I = Icon as typeof Gem;
            return <div key={t as string} className="flex items-center justify-center gap-3 text-xs uppercase tracking-[0.2em] text-muted-foreground"><I className="h-5 w-5 text-accent" />{t as string}</div>;
          })}
        </div>
      </section>

      {d.sections.categories && (
        <Section eyebrow="Explore" title="Shop by category">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            {tops.map((c, i) => (
              <motion.div key={c.slug} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }}>
                <Link to="/category/$slug" params={{ slug: c.slug }} className="group relative block aspect-[3/4] overflow-hidden rounded-sm bg-secondary">
                  {c.imageUrl && <img src={c.imageUrl} alt={c.name} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <p className="absolute inset-x-0 bottom-4 text-center font-serif text-xl text-white">{c.name}</p>
                </Link>
              </motion.div>
            ))}
          </div>
        </Section>
      )}
      {d.sections.featured && <Rail eyebrow="Editor's choice" title="Featured" collection="featured" />}
      {d.sections.newArrivals && <Rail eyebrow="Just landed" title="New arrivals" collection="new-arrivals" />}
      {d.sections.offers && <Rail eyebrow="Limited time" title="Special offers" collection="offers" dark />}
      {d.sections.bestSellers && <Rail eyebrow="Most loved" title="Best sellers" collection="best-sellers" />}
      {d.sections.trending && <Rail eyebrow="In the spotlight" title="Trending now" collection="trending" />}
      <Recent />

      <section className="mx-auto mt-20 max-w-4xl px-4 text-center">
        <p className="eyebrow">Personal advice</p>
        <h2 className="display mt-3 text-4xl">Speak with a beauty advisor</h2>
        <p className="mt-4 text-muted-foreground">Not sure which shade or serum suits you? We're happy to help.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <WhatsAppButton kind="support" />
          <Button asChild variant="outline" className="rounded-sm"><Link to="/contact">Send us a message</Link></Button>
        </div>
      </section>
    </div>
  );
}

function Section({ eyebrow, title, children, link, dark }: { eyebrow: string; title: string; children: React.ReactNode; link?: React.ReactNode; dark?: boolean }) {
  return (
    <section className={dark ? 'mt-20 bg-secondary/70 py-16' : 'mt-20'}>
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <div className="mb-10 flex items-end justify-between gap-4">
          <div><p className="eyebrow">{eyebrow}</p><h2 className="display mt-2 text-4xl md:text-5xl">{title}</h2></div>
          {link}
        </div>
        {children}
      </div>
    </section>
  );
}

function Rail({ eyebrow, title, collection, dark }: { eyebrow: string; title: string; collection: 'featured' | 'new-arrivals' | 'offers' | 'best-sellers' | 'trending'; dark?: boolean }) {
  const { data } = useQuery(productsQuery({ collection, limit: 8 }));
  if (!data?.products.length) return null;
  return (
    <Section eyebrow={eyebrow} title={title} dark={dark} link={<Link to="/collections/$type" params={{ type: collection }} className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] hover:text-accent">View all <ArrowRight className="h-4 w-4" /></Link>}>
      <ProductGrid products={data.products} />
    </Section>
  );
}

function Recent() {
  const ids = recentStore.use();
  const { data } = useQuery({ ...productsByIdsQuery(ids), enabled: ids.length > 0 });
  if (!ids.length || !data?.length) return null;
  return <Section eyebrow="For you" title="Recently viewed"><ProductGrid products={data.slice(0, 4) as CardProduct[]} /></Section>;
}
