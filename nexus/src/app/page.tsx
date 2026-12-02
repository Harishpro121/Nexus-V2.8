import { redirect } from "next/navigation";

import { getCurrentUser, isOwnerEmail } from "@/lib/auth";

/**
 * The root is the Laocoön experience. `/laocoon` authorises the owner itself;
 * redirecting there (instead of returning it through the root route) keeps the
 * session cookie refresh in the middleware and keeps this redirect free of a
 * response body.
 */
export const dynamic = "force-dynamic";

export default async function RootPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?reason=session");
  if (!isOwnerEmail(user.email)) redirect("/login?reason=not-owner");
  redirect("/laocoon");
}
