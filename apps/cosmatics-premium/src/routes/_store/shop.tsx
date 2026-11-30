import { createFileRoute } from '@tanstack/react-router';
import { shopSearchSchema } from '../../lib/shopSearch';
import { ShopView } from '../../components/store/ShopView';

export const Route = createFileRoute('/_store/shop')({
  validateSearch: shopSearchSchema,
  head: () => ({ meta: [{ title: 'Shop All — COSMATICS PREMIUM' }] }),
  component: () => <ShopView eyebrow="The House Edit" title="Shop All" intro="Every product in our curated collection." base={{ collection: 'all' }} search={Route.useSearch()} />,
});
