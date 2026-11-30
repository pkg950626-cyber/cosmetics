import { createFileRoute, Link } from '@tanstack/react-router';
import { Button } from '@project/components/ui/button';
import { useSite } from '../../lib/queries';

export const Route = createFileRoute('/_store/about')({ head: () => ({ meta: [{ title: 'About — COSMATICS PREMIUM' }] }), component: About });

function About() {
  const { settings } = useSite();
  return (
    <div>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 md:grid-cols-2 md:px-8">
        <div>
          <p className="eyebrow">Our story</p>
          <h1 className="display mt-2 text-5xl md:text-6xl">About {settings.general.siteName}</h1>
          <div className="mt-8 space-y-4 whitespace-pre-line leading-relaxed text-muted-foreground">{settings.content.about}</div>
          <Button asChild className="mt-10 rounded-sm"><Link to="/shop">Explore the collection</Link></Button>
        </div>
        <img src="https://images.fillout.com/941563/qcxsksc5uv/generated-images/xzLA2kMNqcv1B2Z5iRBqMm/img_bJYAWGJ9LvMuNxxV.jpg" alt="" className="aspect-[4/5] w-full rounded-sm object-cover" />
      </section>
    </div>
  );
}
