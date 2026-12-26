import { requirePageRole } from "@/lib/authorization";

const titles: Record<string, { title: string; description: string }> = {
  customers: { title: "Customers", description: "Search profiles and view customer spending." },
  payments: { title: "Payments", description: "Track counter payments, refunds and remaining balances." },
  reports: { title: "Reports & Analytics", description: "Revenue, utilization and booking performance." },
  staff: { title: "Staff Management", description: "Manage staff accounts and role permissions." },
  settings: { title: "Settings", description: "Club profile, opening hours and pricing rules." },
};

export const instant = false;

export default async function GenericAdminPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  await requirePageRole(["owner"], `/admin/${section}`);
  const page = titles[section] ?? { title: "Not found", description: "This management section is unavailable." };
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#16884b]">Management</p>
      <h1 className="mt-2 font-sans text-3xl font-black tracking-tight">{page.title}</h1>
      <p className="mt-2 text-sm text-[#737d77]">{page.description}</p>
      <div className="mt-7 grid min-h-72 place-items-center rounded-2xl border border-dashed border-[#17201b]/15 bg-white">
        <div className="text-center"><p className="font-semibold">Module ready for configuration</p><p className="mt-2 text-sm text-[#8a918d]">Database records and controls can be connected here.</p></div>
      </div>
    </div>
  );
}
