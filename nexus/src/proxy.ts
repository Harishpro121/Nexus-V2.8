import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

import { normalizeSupabaseUrl } from "@/lib/env.public";
import { SESSION_COOKIE_OPTIONS } from "@/lib/supabase/cookies";

/**
 * Next.js 16 `proxy` (formerly middleware). Runs on the Node.js runtime.
 *
 * Responsibility is intentionally narrow: refresh the Supabase session cookie
 * on every navigation so Server Components always see a fresh access token.
 * Authorisation itself lives in `src/lib/auth.ts` and is enforced per page /
 * route handler — a proxy redirect is never the security boundary.
 */
export async function proxy(request: NextRequest) {
  // A malformed URL must not 500 the whole application: page-level guards and
  // the login page already handle "not configured" honestly.
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookieOptions: SESSION_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  try {
    // Touching getUser() validates the JWT with Supabase and triggers refresh.
    await supabase.auth.getUser();
  } catch {
    // Network hiccup: let the request through; page-level guards still apply.
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Run on application routes only. Static assets, the image optimiser and
     * the favicon are excluded so a redirect can never break CSS/JS loading.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)",
  ],
};
