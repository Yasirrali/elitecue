import type { ReactNode } from "react";

/** Shared looks for the pages customers see. The admin has its own in admin-ui.tsx. */
export const container = "mx-auto w-full max-w-[1200px] px-5 lg:px-8";
export const panel = "rounded-2xl border border-[#17201b]/10 bg-white";
const button = "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed";
export const primaryButton = `${button} bg-baize text-white hover:bg-baize-light disabled:bg-[#dde6de] disabled:text-[#5f6d63]`;
export const secondaryButton = `${button} border border-[#17201b]/20 bg-white hover:border-baize disabled:opacity-50`;
export const textLink = "rounded font-semibold text-baize underline underline-offset-2 hover:text-baize-light";

export function PageHeading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="max-w-2xl">
      <h1 className="font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-4 leading-7 text-muted">{children}</p>
    </div>
  );
}
