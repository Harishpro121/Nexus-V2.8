import { NextResponse, type NextRequest } from "next/server";

import { assertSameOrigin } from "@/lib/auth";
import { errorMessage, logger } from "@/lib/logger";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * POST-only logout. Using POST prevents link prefetchers and cross-site images
 * from terminating the owner's session. The signed cookies are cleared by the
 * Supabase server client's setAll handler.
 */
export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  }

  try {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
  } catch (error) {
    logger.error("logout error", { detail: errorMessage(error) });
  }

  const response = NextResponse.redirect(new URL("/login?reason=signed-out", request.url), {
    status: 303,
  });

  // Belt and braces: expire any sb-* auth cookies still present.
  for (const cookie of request.cookies.getAll()) {
    if (cookie.name.startsWith("sb-")) {
      response.cookies.set(cookie.name, "", { path: "/", maxAge: 0 });
    }
  }

  return response;
}
