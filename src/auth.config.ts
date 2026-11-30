import type { NextAuthConfig } from 'next-auth';

// Every signed-in surface. The middleware turns an unauthenticated hit into a
// trip to /login before the page runs, so a cold tap on a bookmark never
// renders a half-page. Kept in step with src/lib/nav.ts by hand — these are
// path prefixes, nav.ts is a structure, and neither is derivable from the
// other.
const PROTECTED_PREFIXES = [
  '/today',
  '/dashboard',
  '/tasks',
  '/contacts',
  '/suppliers',
  '/office',
  '/scan',
  '/leads',
  '/clients',
  '/orders',
  '/invoices',
  '/harvest',
  '/measurements',
  '/cartridges',
  '/documents',
  '/more',
  '/admin',
  '/account',
  '/print-helper',
];

// Edge-safe config (no Prisma, no bcrypt) — used by middleware.
export default {
  pages: { signIn: '/login' },
  providers: [],
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const path = nextUrl.pathname;
      const isProtected = PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));

      // Signed-URL bypass: cartridge sticker endpoints (PDF + PNG) accept a
      // hmac signature in the query string, used by the macOS Automator
      // helper which has no session cookie. The route handler itself
      // verifies the signature — middleware just needs to let the request
      // reach the handler instead of blanket-redirecting to /login.
      const isStickerPath = /\/admin\/cartridges\/batch\/[^/]+\/stickers\.(pdf|png)$/.test(path);
      if (isStickerPath && nextUrl.searchParams.has('sig') && nextUrl.searchParams.has('exp')) {
        return true;
      }

      if (path === '/login') {
        if (isLoggedIn) return Response.redirect(new URL('/today', nextUrl));
        return true;
      }
      if (isProtected) return isLoggedIn;
      return true;
    },
  },
} satisfies NextAuthConfig;
