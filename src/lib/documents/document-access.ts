import { cookies } from "next/headers";
import { DEMO_AUTH_COOKIE, getDemoAccountById } from "@/lib/auth/demo-auth";

export async function getDocumentOwnerContext() {
  const cookieStore = await cookies();
  const accountId = cookieStore.get(DEMO_AUTH_COOKIE)?.value;
  const account = accountId ? getDemoAccountById(accountId) : undefined;
  if (!account) return null;
  return {
    ownerUserId: account.id,
    displayName: account.displayName,
    role: account.legacyRole,
  };
}
