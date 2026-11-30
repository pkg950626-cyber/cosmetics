# COSMATICS PREMIUM — setup & deployment

Luxury cosmetics e-commerce store + owner panel, built on ZiteJS (TanStack Start + React 19, Tailwind, Cloudflare Workers runtime).

## Structure
- `src/routes/_store/*` — storefront (home, shop, collections, categories, product, bag, compare, track order, contact, about, FAQs, policies, login/register).
- `src/routes/_store/_auth/*` — signed-in pages (checkout, wishlist, My Account: orders, addresses, support, notifications, settings).
- `src/routes/admin/*` — owner panel (dashboard, products, categories, orders, customers, roles, payments, shipping, coupons, reviews, support, settings, activity log).
- `src/lib/*.functions.ts` — server functions (every admin function checks permissions server-side via `requirePerm`).
- `src/lib/core.server.ts` — settings, roles/permissions, activity log, notifications. Super owners are listed in `SUPER_OWNER_EMAILS`.
- `src/lib/orders.server.ts` — pricing, coupons, shipping, tax and stock validation (prevents overselling).

## Database schema (Zite Database)
Categories, Products (variants & gallery stored as JSON), Orders (items & status history as JSON), Reviews, Customer Profiles (role, status, addresses, wishlist), Roles (permissions), Payment Methods, Shipping Zones, Coupons, Support Tickets, Notifications, Activity Logs, Site Settings (one `site` row holding all settings JSON).

## Authentication
Passwordless email-code sign-in with secure, platform-managed sessions (no passwords are stored, so "forgot/change password" is not needed).

## Images
Uploaded through the platform's file storage (`useUpload`); images only, size-limited in the UI.

## Run / build
```
npm install
npm run typecheck   # from apps/cosmatics-premium
```
Publishing from the Zite editor deploys to Cloudflare Workers. To own the code, export the workspace / sync to GitHub from the editor; the repo contains no secrets.

## Backups
Owner panel → Settings → Security → "Download backup" (JSON). The database also has platform backups with point-in-time restore.

## Email
No email provider is connected yet; customers and staff get in-app notifications. Connect an email integration to add order emails.
