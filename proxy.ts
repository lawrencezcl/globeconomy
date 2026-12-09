import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { resolveLocaleRedirect } from "./lib/routing-guard";

const intlMiddleware = createMiddleware(routing);

const STATIC_EXT_RE = /\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|json|webmanifest|woff2?|css|js|map|geojson)$/i;

export default function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/trpc") ||
    pathname.startsWith("/_vercel") ||
    STATIC_EXT_RE.test(pathname)
  ) {
    return NextResponse.next();
  }

  const cookieLocale =
    req.cookies.get("NEXT_LOCALE")?.value ?? req.cookies.get("locale")?.value ?? null;
  const acceptLanguage = req.headers.get("accept-language");

  const decision = resolveLocaleRedirect(pathname, cookieLocale, acceptLanguage);
  if (decision) {
    const target = req.nextUrl.clone();
    target.pathname = decision.redirectPathname;
    target.search = search;
    const res = NextResponse.redirect(target, decision.status);
    res.cookies.set("NEXT_LOCALE", decision.locale, {
      maxAge: 31536000,
      path: "/",
      sameSite: "lax",
    });
    res.cookies.set("locale", decision.locale, {
      maxAge: 31536000,
      path: "/",
      sameSite: "lax",
    });
    return res;
  }

  return intlMiddleware(req);
}

export const config = {
  // Skip API, Next internals, and static files (paths with a dot).
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
