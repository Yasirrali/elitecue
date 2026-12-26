"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type StaffUser = {
  _id: string;
  email: string;
  name: string;
  role: "owner" | "staff" | "customer";
  is_active: boolean;
  created_at: string;
};

type Invitation = {
  id: string;
  email: string;
  status: "pending";
  created_at: string;
  expires_at: string;
};

export function StaffManagement() {
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/staff", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to load staff.");
      setUsers(data.users ?? []);
      setInvitations(data.invitations ?? []);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load staff.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to send invitation.");
      setEmail("");
      setNotice(data.message ?? "Invitation sent.");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to send invitation.");
    } finally {
      setBusy(false);
    }
  }

  async function updateUser(user: StaffUser, update: { role?: "staff" | "customer"; isActive?: boolean }) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/staff/${user._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(update),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to update account.");
      setNotice("Account access updated.");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update account.");
    } finally {
      setBusy(false);
    }
  }

  async function revokeInvitation(invitation: Invitation) {
    if (!window.confirm(`Revoke the pending invitation for ${invitation.email}?`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/staff/invitations/${invitation.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to revoke invitation.");
      setNotice("Invitation revoked.");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to revoke invitation.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleAccess(user: StaffUser) {
    const action = user.is_active ? "Revoke" : "Restore";
    if (user.is_active && !window.confirm(`Revoke admin access for ${user.email}?`)) return;
    await updateUser(user, { isActive: !user.is_active });
    if (user.is_active) setNotice(`${action}d access for ${user.email}.`);
  }

  return (
    <section>
      <div className="mb-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#16884b]">Owner controls</p>
        <h1 className="mt-2 font-sans text-3xl font-black tracking-tight">Staff management</h1>
        <p className="mt-2 text-sm text-[#737d77]">Invite staff and manage access. Owner roles cannot be assigned from this page.</p>
      </div>

      <form onSubmit={invite} className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#17201b]/8 bg-white p-5 sm:flex-row">
        <label className="sr-only" htmlFor="staff-email">Staff email</label>
        <input id="staff-email" required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="employee@example.com" className="min-w-0 flex-1 rounded-xl border border-[#17201b]/10 px-4 py-3 text-sm outline-none focus:border-[#27ad5e]" />
        <button disabled={busy} className="rounded-xl bg-[#17442c] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? "Working…" : "Invite staff"}</button>
      </form>

      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}

      <div className="mb-7 overflow-x-auto rounded-2xl border border-[#17201b]/8 bg-white">
        <h2 className="px-5 py-4 font-bold">Registered users</h2>
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-y border-[#17201b]/8 bg-[#f7f9f7] text-xs uppercase tracking-wide text-[#737d77]">
            <tr><th className="px-5 py-3">User</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Access</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="px-5 py-8 text-[#737d77]">Loading users…</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={4} className="px-5 py-8 text-[#737d77]">No registered users.</td></tr>
            ) : users.map((user) => (
              <tr key={user._id} className="border-b border-[#17201b]/6 last:border-0">
                <td className="px-5 py-4"><p className="font-semibold">{user.name || "Unnamed user"}</p><p className="mt-1 text-xs text-[#737d77]">{user.email}</p></td>
                <td className="px-5 py-4">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${user.role === "owner" ? "bg-violet-50 text-violet-800" : user.role === "staff" ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{user.role}</span>
                </td>
                <td className="px-5 py-4"><span className={user.is_active ? "text-emerald-700" : "text-red-700"}>{user.is_active ? "Active" : "Inactive"}</span></td>
                <td className="px-5 py-4">
                  {user.role === "owner" ? <span className="text-xs text-[#737d77]">Owner protected</span> : (
                    <div className="flex items-center gap-3">
                      <select disabled={busy} value={user.role} onChange={(event) => void updateUser(user, { role: event.target.value as "staff" | "customer" })} aria-label={`Role for ${user.email}`} className="rounded-lg border border-[#17201b]/10 bg-white px-2 py-2 text-xs disabled:opacity-50">
                        <option value="customer">Customer</option>
                        <option value="staff">Staff</option>
                      </select>
                      {user.role === "staff" && (
                        <button disabled={busy} onClick={() => void toggleAccess(user)} className="text-xs font-bold text-red-700 underline-offset-2 hover:underline disabled:opacity-50">
                          {user.is_active ? "Revoke access" : "Restore access"}
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#17201b]/8 bg-white">
        <h2 className="px-5 py-4 font-bold">Pending invitations</h2>
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="border-y border-[#17201b]/8 bg-[#f7f9f7] text-xs uppercase tracking-wide text-[#737d77]">
            <tr><th className="px-5 py-3">Email</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Expires</th><th className="px-5 py-3">Action</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="px-5 py-8 text-[#737d77]">Loading invitations…</td></tr>
            ) : invitations.length === 0 ? (
              <tr><td colSpan={4} className="px-5 py-8 text-[#737d77]">No pending invitations.</td></tr>
            ) : invitations.map((invitation) => (
              <tr key={invitation.id} className="border-b border-[#17201b]/6 last:border-0">
                <td className="px-5 py-4 font-semibold">{invitation.email}</td>
                <td className="px-5 py-4"><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">Pending</span></td>
                <td className="px-5 py-4 text-xs text-[#737d77]">{new Date(invitation.expires_at).toLocaleDateString()}</td>
                <td className="px-5 py-4"><button disabled={busy} onClick={() => void revokeInvitation(invitation)} className="text-xs font-bold text-red-700 underline-offset-2 hover:underline disabled:opacity-50">Revoke</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
