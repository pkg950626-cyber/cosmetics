import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { loginHref } from 'zitejs/start';

export const Route = createFileRoute('/_store/_auth')({
  ssr: 'data-only',
  beforeLoad: ({ context, location }) => {
    if (!context.user) throw redirect({ href: loginHref(location.href), reloadDocument: true });
    return { user: context.user };
  },
  component: Outlet,
});
