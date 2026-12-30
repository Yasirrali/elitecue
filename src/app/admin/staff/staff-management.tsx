"use client";

import { useState, type FormEvent } from "react";
import { LoadError, PageHeader, card, focusRing, primaryButton, secondaryButton, textInput, useAdminData } from "@/components/admin-ui";
import { useConfirm } from "@/components/confirm-dialog";
import { formatDate, getCalendarDate } from "@/lib/schedule";

type TeamMember = { id: string; email: string; name: string; phone: string; role: "owner" | "staff"; is_active: boolean; created_at: string };
type Invitation = { id: string; email: string; created_at: string; expires_at: string };
type StaffData = { users: TeamMember[]; invitations: Invitation[]; emailReady: boolean };

const shortDate = (value: string) => formatDate(getCalendarDate(Date.parse(value)), { day: "numeric", month: "short", year: "numeric" });
const linkButton = `tap rounded text-sm font-semibold underline-offset-2 hover:underline disabled:opacity-50 ${focusRing}`;

async function send(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
}

function EditDetails({ member, busy, onSave, onCancel }: {
  member: TeamMember; busy: boolean; onSave: (details: { name: string; phone: string }) => void; onCancel: () => void;
}) {
  const [name, setName] = useState(member.name);
  const [phone, setPhone] = useState(member.phone);
  return (
    <form onSubmit={(event) => { event.preventDefault(); onSave({ name, phone }); }} className="grid w-full gap-3 sm:grid-cols-2">
      <label className="grid gap-2 text-sm font-semibold">Name<input autoFocus value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={100} className={`${textInput} font-normal`} /></label>
      <label className="grid gap-2 text-sm font-semibold">Phone number<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} required minLength={7} maxLength={30} className={`${textInput} font-normal`} /></label>
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={busy} className={primaryButton}>{busy ? "Saving…" : "Save"}</button>
        <button type="button" onClick={onCancel} className={secondaryButton}>Cancel</button>
      </div>
    </form>
  );
}

export function StaffManagement() {
  const { data, failed, reload } = useAdminData<StaffData>("/api/admin/staff");
  const [email, setEmail] = useState("");
  const [editing, setEditing] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const { confirm, confirmDialog } = useConfirm();

  async function run(action: () => Promise<void>, success: string) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await action();
      setNotice(success);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
      return false;
    } finally {
      setBusy(false);
      reload();
    }
  }

  async function invite(event: FormEvent) {
    event.preventDefault();
    if (await run(() => send("/api/admin/staff", "POST", { email }), `Invitation sent to ${email}.`)) setEmail("");
  }

  async function setAccess(member: TeamMember, isActive: boolean) {
    if (!isActive && !(await confirm({
      title: `Pause access for ${member.name || member.email}?`,
      description: "They won’t be able to use the admin area until you restore it.",
      confirmLabel: "Pause access",
      danger: true,
    }))) return;
    void run(() => send(`/api/admin/staff/${member.id}`, "PATCH", { isActive }), isActive ? `${member.name} can sign in again.` : `Access paused for ${member.name}.`);
  }

  async function saveDetails(member: TeamMember, details: { name: string; phone: string }) {
    if (await run(() => send(`/api/admin/staff/${member.id}`, "PATCH", details), `Details saved for ${details.name.trim()}.`)) setEditing("");
  }

  async function resetPassword(member: TeamMember) {
    if (!(await confirm({
      title: `Reset the password for ${member.name || member.email}?`,
      description: "Their access is paused straight away. They get a new invitation email with a link to choose a new password, which lets them back in.",
      details: [{ label: "Email goes to", value: member.email }],
      confirmLabel: "Reset password",
      danger: true,
    }))) return;
    void run(async () => {
      await send(`/api/admin/staff/${member.id}`, "PATCH", { isActive: false });
      try {
        await send("/api/admin/staff", "POST", { email: member.email });
      } catch (caught) {
        throw new Error(`Access is paused, but the email wasn’t sent. ${caught instanceof Error ? caught.message : ""} Try the reset again, or restore access to keep the old password.`);
      }
    }, `Password link sent to ${member.email}. Access is paused until they use it.`);
  }

  async function remove(member: TeamMember) {
    if (!(await confirm({
      title: `Remove ${member.name || member.email} from the team?`,
      description: "They lose access to the admin area straight away. To bring them back, you’ll need to invite them again.",
      details: [{ label: "Email", value: member.email }],
      confirmLabel: "Remove access",
      danger: true,
    }))) return;
    void run(() => send(`/api/admin/staff/${member.id}`, "PATCH", { role: "customer" }), `${member.name} was removed from the team.`);
  }

  async function cancelInvitation(invitation: Invitation) {
    if (!(await confirm({
      title: "Cancel this invitation?",
      description: "The link in their email will stop working.",
      details: [{ label: "Invited", value: invitation.email }],
      confirmLabel: "Cancel invitation",
      cancelLabel: "Keep invitation",
      danger: true,
    }))) return;
    void run(() => send(`/api/admin/staff/invitations/${invitation.id}`, "DELETE"), `Invitation for ${invitation.email} cancelled.`);
  }

  function resend(invitation: Invitation) {
    void run(async () => {
      await send(`/api/admin/staff/invitations/${invitation.id}`, "DELETE");
      await send("/api/admin/staff", "POST", { email: invitation.email });
    }, `New invitation sent to ${invitation.email}. The old link no longer works.`);
  }

  return (
    <div className="mx-auto max-w-[1000px]">
      <PageHeader title="Staff" description="Staff can see the dashboard, tables, bookings and payments, cancel bookings and mark them as paid. Only you can undo a payment or see live sessions, customers, reports, settings and this page." />
      {failed && <LoadError message="Couldn’t load your team." onRetry={reload} />}
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{notice}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}

      <section className={`${card} mb-5 p-5 sm:p-6`}>
        <h2 className="font-bold">Invite someone</h2>
        <p className="mt-1 text-sm text-[#61705f]">They get an email with a link to set their own password. It works for 7 days.</p>
        {data && !data.emailReady ? (
          <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">Invitations can’t be sent yet because email isn’t set up. Add the EMAIL_ values in .env.local, then restart the site.</p>
        ) : (
          <form onSubmit={invite} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <label className="sr-only" htmlFor="staff-email">Staff email</label>
            <input id="staff-email" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" className={`${textInput} min-w-0 flex-1`} />
            <button type="submit" disabled={busy || !data} className={primaryButton}>{busy ? "Working…" : "Send invitation"}</button>
          </form>
        )}
      </section>

      {!data ? !failed && <div role="status" className="h-48 animate-pulse rounded-2xl bg-white"><span className="sr-only">Loading team</span></div> : (
        <>
          <section className={`${card} mb-5`}>
            <h2 className="px-5 pt-5 font-bold sm:px-6">Team</h2>
            <ul className="mt-3 divide-y divide-[#17201b]/6">
              {data.users.map((member) => (
                <li key={member.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 sm:px-6">
                  {editing === member.id ? <EditDetails member={member} busy={busy} onSave={(details) => void saveDetails(member, details)} onCancel={() => setEditing("")} /> : <>
                  <div className="min-w-0">
                    <p className="font-semibold">{member.name || member.email}</p>
                    <p className="break-all text-sm text-[#61705f]">{member.email}</p>
                    <p className="mt-1 text-xs text-[#61705f]">{member.role === "owner" ? "Owner" : "Staff"} · Added {shortDate(member.created_at)}{member.is_active ? "" : " · Access paused"}</p>
                  </div>
                  {member.role === "staff" && (
                    <div className="flex flex-wrap gap-x-5 gap-y-3">
                      <button type="button" disabled={busy} onClick={() => setEditing(member.id)} className={`${linkButton} text-[#17442c]`}>Edit</button>
                      <button type="button" disabled={busy || !data.emailReady} onClick={() => void resetPassword(member)} className={`${linkButton} text-[#17442c]`}>Reset password</button>
                      <button type="button" disabled={busy} onClick={() => void setAccess(member, !member.is_active)} className={`${linkButton} text-[#17442c]`}>{member.is_active ? "Pause access" : "Restore access"}</button>
                      <button type="button" disabled={busy} onClick={() => void remove(member)} className={`${linkButton} text-red-700`}>Remove access</button>
                    </div>
                  )}
                  </>}
                </li>
              ))}
            </ul>
            {!data.users.some((member) => member.role === "staff") && <p className="border-t border-[#17201b]/6 px-5 py-5 text-sm text-[#61705f] sm:px-6">No staff yet. Invite someone above. Once they accept, you can edit their details, reset their password, or pause or remove their access here.</p>}
          </section>

          {data.invitations.length > 0 && (
            <section className={card}>
              <h2 className="px-5 pt-5 font-bold sm:px-6">Waiting to accept</h2>
              <ul className="mt-3 divide-y divide-[#17201b]/6">
                {data.invitations.map((invitation) => (
                  <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 sm:px-6">
                    <div className="min-w-0"><p className="break-all font-semibold">{invitation.email}</p><p className="mt-1 text-xs text-[#61705f]">Sent {shortDate(invitation.created_at)} · Link expires {shortDate(invitation.expires_at)}</p></div>
                    <div className="flex gap-5">
                      <button type="button" disabled={busy || !data.emailReady} onClick={() => resend(invitation)} className={`${linkButton} text-[#17442c]`}>Send again</button>
                      <button type="button" disabled={busy} onClick={() => void cancelInvitation(invitation)} className={`${linkButton} text-red-700`}>Cancel</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      {confirmDialog}
    </div>
  );
}
