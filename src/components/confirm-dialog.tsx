"use client";

import { useEffect, useId, useRef, useState } from "react";

export type ConfirmOptions = {
  title: string;
  description?: string;
  /** Facts to check before agreeing, such as the customer and the amount. */
  details?: { label: string; value: string }[];
  confirmLabel: string;
  cancelLabel?: string;
  /** Red button, and Enter does not confirm by accident. */
  danger?: boolean;
};

const button = "rounded-xl px-5 py-3 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-offset-2";

function ConfirmDialog({ options, onDone }: { options: ConfirmOptions; onDone: (confirmed: boolean) => void }) {
  const { title, description, details, confirmLabel, cancelLabel = "Cancel", danger = false } = options;
  const dialog = useRef<HTMLDialogElement>(null);
  const safeButton = useRef<HTMLButtonElement>(null);
  const id = useId();

  // The browser keeps focus inside, closes on Escape and returns focus afterwards.
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
    safeButton.current?.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-text` : undefined}
      onClose={(event) => onDone(event.currentTarget.returnValue === "confirm")}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      className="confirm-dialog m-auto w-[calc(100%-2rem)] max-w-[420px] rounded-3xl bg-white p-0 text-left text-foreground shadow-2xl backdrop:bg-black/50"
    >
      <form method="dialog" className="p-6 sm:p-7">
        <h2 id={`${id}-title`} className="text-xl font-semibold leading-7 tracking-tight">{title}</h2>
        {description && <p id={`${id}-text`} className="mt-2 text-sm font-normal leading-6 text-[#4c5c50]">{description}</p>}
        {details && (
          <dl className="mt-5 divide-y divide-[#e3eae4] rounded-2xl bg-background px-4 text-sm">
            {details.map(({ label, value }) => (
              <div key={label} className="flex justify-between gap-4 py-3"><dt className="text-[#4c5c50]">{label}</dt><dd className="min-w-0 break-words text-right font-semibold">{value}</dd></div>
            ))}
          </dl>
        )}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button ref={danger ? safeButton : undefined} value="cancel" className={`${button} border border-[#17201b]/20 bg-white hover:border-baize focus-visible:ring-[#188447]`}>{cancelLabel}</button>
          <button ref={danger ? undefined : safeButton} value="confirm" className={`${button} text-white ${danger ? "bg-red-700 hover:bg-red-800 focus-visible:ring-red-700" : "bg-baize hover:bg-baize-light focus-visible:ring-[#188447]"}`}>{confirmLabel}</button>
        </div>
      </form>
    </dialog>
  );
}

/** `if (!(await confirm({ … }))) return;` Render `confirmDialog` anywhere on the page. */
export function useConfirm() {
  const [request, setRequest] = useState<{ options: ConfirmOptions; resolve: (confirmed: boolean) => void } | null>(null);
  return {
    confirm: (options: ConfirmOptions) => new Promise<boolean>((resolve) => setRequest({ options, resolve })),
    confirmDialog: request && (
      <ConfirmDialog options={request.options} onDone={(confirmed) => { setRequest(null); request.resolve(confirmed); }} />
    ),
  };
}
