import { Suspense, type ReactNode } from "react";
import { requirePageRole, type AdminRole } from "@/lib/authorization";

type Access = { roles: readonly AdminRole[]; returnTo: string; children: ReactNode };

async function CheckedContent({ roles, returnTo, children }: Access) {
  await requirePageRole(roles, returnTo);
  return children;
}

/**
 * Shows an admin page only to the given roles. The placeholder appears at once
 * on navigation; the page itself is not rendered until the check has passed.
 */
export function AdminGate(props: Access) {
  return (
    <Suspense fallback={
      <div role="status" className="mx-auto max-w-[1100px]">
        <span className="sr-only">Loading</span>
        <div className="h-9 w-48 animate-pulse rounded-lg bg-white" />
        <div className="mt-3 h-5 w-full max-w-md animate-pulse rounded-lg bg-white" />
        <div className="mt-7 h-72 animate-pulse rounded-2xl bg-white" />
      </div>
    }>
      <CheckedContent {...props} />
    </Suspense>
  );
}
