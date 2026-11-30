import { createFileRoute, Outlet } from '@tanstack/react-router';
import { siteQuery, meQuery, useSite } from '../lib/queries';
import { Header } from '../components/store/Header';
import { Footer } from '../components/store/Footer';
import { WhatsAppFloat } from '../components/store/WhatsApp';

export const Route = createFileRoute('/_store')({
  loader: async ({ context }) => {
    const [site] = await Promise.all([context.queryClient.query(siteQuery), context.queryClient.query(meQuery)]);
    return { seo: site.settings.seo, favicon: site.settings.general.faviconUrl };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.seo.title },
      { name: 'description', content: loaderData?.seo.description },
      { name: 'keywords', content: loaderData?.seo.keywords },
    ],
    links: loaderData?.favicon ? [{ rel: 'icon', href: loaderData.favicon }] : [],
  }),
  component: StoreLayout,
});

function StoreLayout() {
  const { settings } = useSite();
  return (
    <div className="flex min-h-screen flex-col">
      <style>{`:root{--primary:${settings.design.accentHsl};--accent:${settings.design.accentHsl};--ring:${settings.design.accentHsl}}`}</style>
      <Header />
      <main className="flex-1"><Outlet /></main>
      <Footer />
      <WhatsAppFloat />
    </div>
  );
}
