import Link from "next/link";

export default function ForbiddenPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#eef4ef] px-5 py-12">
      <section className="max-w-lg rounded-3xl border border-[#17201b]/10 bg-white p-8 text-center shadow-xl">
        <p className="text-xs font-black uppercase tracking-[.2em] text-red-700">403 · Forbidden</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-[#111c16]">You don’t have access</h1>
        <p className="mt-3 text-sm leading-6 text-[#748178]">This account is not authorized for that admin feature. Contact the owner if you need access.</p>
        <Link href="/admin/dashboard" className="mt-6 inline-flex rounded-xl bg-[#17442c] px-5 py-3 text-sm font-bold text-white">Go to dashboard</Link>
      </section>
    </main>
  );
}
