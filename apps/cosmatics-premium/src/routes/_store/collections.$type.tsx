import { createFileRoute, notFound } from '@tanstack/react-router';
import { shopSearchSchema } from '../../lib/shopSearch';
import { ShopView } from '../../components/store/ShopView';

const COLLECTIONS = {
  'new-arrivals': { title: 'New Arrivals', eyebrow: 'Just landed', intro: 'The newest additions to our beauty wardrobe.' },
  'best-sellers': { title: 'Best Sellers', eyebrow: 'Most loved', intro: 'The icons our customers return to again and again.' },
  trending: { title: 'Trending Now', eyebrow: 'In the spotlight', intro: 'What everyone is talking about this season.' },
  offers: { title: 'Special Offers', eyebrow: 'Limited time', intro: 'Exceptional pieces at exceptional prices.' },
  featured: { title: 'Featured', eyebrow: 'Our selection', intro: 'Hand-picked by our beauty editors.' },
} as const;

export const Route = createFileRoute('/_store/collections/$type')({
  validateSearch: shopSearchSchema,
  beforeLoad: ({ params }) => { if (!(params.type in COLLECTIONS)) throw notFound(); },
  head: ({ params }) => ({ meta: [{ title: `${COLLECTIONS[params.type as keyof typeof COLLECTIONS]?.title ?? 'Collection'} — COSMATICS PREMIUM` }] }),
  component: Collection,
});

function Collection() {
  const { type } = Route.useParams();
  const c = COLLECTIONS[type as keyof typeof COLLECTIONS];
  return <ShopView key={type} {...c} base={{ collection: type as keyof typeof COLLECTIONS }} search={Route.useSearch()} />;
}
