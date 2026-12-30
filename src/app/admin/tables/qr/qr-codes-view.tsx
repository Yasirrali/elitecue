"use client";

import Link from "next/link";
import { useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { LoadError, PageHeader, card, focusRing, primaryButton, secondaryButton, useAdminData } from "@/components/admin-ui";
import { club } from "@/lib/club";
import type { TableQrCode, TableQrData } from "@/lib/table-visit";

const PER_PAGE = 4;

/** The SVG comes from our own server and holds only the squares of the code. */
function Code({ code, className }: { code: TableQrCode; className: string }) {
  return <div role="img" aria-label={`QR code for ${code.name}`} className={`[&>svg]:h-auto [&>svg]:w-full ${className}`} dangerouslySetInnerHTML={{ __html: code.svg }} />;
}

function PrintedCard({ code }: { code: TableQrCode }) {
  return (
    <div className="flex h-[136mm] flex-col items-center justify-center rounded-[6mm] border-2 border-black p-[6mm] text-center text-black">
      <p className="font-display text-[16pt] font-semibold">{club.name}</p>
      <p className="mt-[2mm] break-words text-[26pt] font-bold leading-none">{code.name}</p>
      <Code code={code} className="mt-[3mm] w-[62mm]" />
      <p className="mt-[2mm] text-[15pt] font-bold">Scan to play or book</p>
      <p className="mt-[2mm] text-[10pt] leading-[5mm]">Enter your name to start the clock.<br />Press Stop when you finish, then pay at the counter.</p>
    </div>
  );
}

export function QrCodesView() {
  const { data, failed, reload } = useAdminData<TableQrData>("/api/admin/tables/qr");
  const [printing, setPrinting] = useState<TableQrCode[]>([]);
  const codes = data?.codes.filter((code) => !code.hidden) ?? [];

  function print(chosen: TableQrCode[]) {
    // The cards have to be on the page before the print window opens.
    flushSync(() => setPrinting(chosen));
    window.print();
  }

  const pages = Array.from({ length: Math.ceil(printing.length / PER_PAGE) }, (_, page) => printing.slice(page * PER_PAGE, (page + 1) * PER_PAGE));

  return (
    <div className="mx-auto max-w-[1100px]">
      <Link href="/admin/tables" className={`tap mb-3 inline-flex items-center gap-2 rounded text-sm font-semibold text-[#17442c] underline-offset-2 hover:underline ${focusRing}`}><ArrowLeft size={15} /> Tables</Link>
      <PageHeader title="Table QR codes" description="Put each code on its own table. Customers scan it to start the clock with their name, stop it when they finish, or book that table for later.">
        {codes.length > 0 && <button type="button" onClick={() => print(codes)} className={`flex items-center gap-2 ${primaryButton}`}><Printer size={16} /> Print all</button>}
      </PageHeader>
      {failed && <LoadError message="Couldn’t load the QR codes." onRetry={reload} />}
      {data?.testAddress && (
        <p role="alert" className="mb-5 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-900">These are test codes that customers’ phones can’t open. Open this page on your live website to print the real ones.</p>
      )}
      {!data ? !failed && <div role="status" className="h-80 animate-pulse rounded-2xl bg-white"><span className="sr-only">Loading QR codes</span></div> : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {codes.map((code) => (
            <li key={code.id} className={`${card} flex flex-col items-center p-5 text-center`}>
              <h2 className="break-words text-lg font-bold">{code.name}</h2>
              <Code code={code} className="mt-3 w-full max-w-[200px]" />
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button type="button" aria-label={`Print the code for ${code.name}`} onClick={() => print([code])} className={`flex items-center gap-2 ${secondaryButton} !px-4 !py-2.5`}><Printer size={15} /> Print</button>
                <a href={code.url} target="_blank" rel="noopener noreferrer" aria-label={`Open the customer page for ${code.name}`} className={`${secondaryButton} !px-4 !py-2.5`}>Open</a>
              </div>
            </li>
          ))}
        </ul>
      )}
      {printing.length > 0 && createPortal(
        <div className="invoice-print">
          {pages.map((page, index) => (
            <div key={page[0].id} className={`grid grid-cols-2 gap-[4mm] ${index < pages.length - 1 ? "break-after-page" : ""}`}>{page.map((code) => <PrintedCard key={code.id} code={code} />)}</div>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}
