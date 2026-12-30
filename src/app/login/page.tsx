import type { Metadata } from "next";
import { Suspense } from "react";
import { CardPage } from "@/components/card-page";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Sign in | Elite Break", robots: { index: false } };

export default function LoginPage() {
  return (
    <CardPage title="Sign in" intro="Use your owner or invited staff account to access club management.">
      <Suspense fallback={<div role="status" className="mt-7 h-80 animate-pulse rounded-xl bg-[#edf3ee]"><span className="sr-only">Loading sign in</span></div>}>
        <LoginForm />
      </Suspense>
    </CardPage>
  );
}
