import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#eef4ef] p-5">Loading sign in…</main>}>
      <LoginForm />
    </Suspense>
  );
}
