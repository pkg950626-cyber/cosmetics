import { createFileRoute, notFound } from '@tanstack/react-router';
import { shopSearchSchema } from '../../lib/shopSearch';
import { ShopView } from '../../components/store/ShopView';
import { useSite } from '../../lib/queries';

export const Route = createFileRoute('/_store/category/$slug')({
  validateSearch: shopSearchSchema,
  component: Category,
  notFoundComponent: () => <div className="py-32 text-center display text-4xl">Category not found</div>,
});

function Category() {
  const { slug } = Route.useParams();
  const { categories } = useSite();
  const cat = categories.find(c => c.slug === slug);
  if (!cat) throw notFound();
  const parent = categories.find(c => c.slug === cat.parentSlug);
  return <ShopView key={slug} eyebrow={parent?.name ?? 'Collection'} title={cat.name} intro={cat.description} image={cat.imageUrl || parent?.imageUrl} base={{ category: slug }} search={Route.useSearch()} />;
}
