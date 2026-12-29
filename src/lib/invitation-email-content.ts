import { club } from "@/lib/club";

export type InvitationType = "owner" | "staff";

const copy = {
  staff: {
    subject: `You’re invited to join the ${club.name} team`,
    preview: "Create your staff account to manage tables, bookings and payments.",
    heading: "You’re invited to join the team",
    intro: `The owner of ${club.name} has invited you to the staff dashboard, where you can see tables, manage bookings and record payments at the counter.`,
    steps: ["Open the link below", "Enter your name and phone, and choose a password", "You’re signed in and ready to go"],
    button: "Accept invitation",
    expiry: "This link works once and expires in 7 days.",
    ignore: "Not expecting this? You can ignore this email. No account is created unless you use the link.",
  },
  owner: {
    subject: `Set up your ${club.name} owner account`,
    preview: "Choose your password to open the owner dashboard.",
    heading: "Set up your owner account",
    intro: `Use this link to create your ${club.name} owner account, or to choose a new password if you already have one.`,
    steps: ["Open the link below", "Enter your name and phone, and choose a password", "You’re signed in to the owner dashboard"],
    button: "Choose a password",
    expiry: "This link works once and expires in 30 minutes.",
    ignore: "Didn’t ask for this? You can ignore this email. Your account stays as it is.",
  },
} satisfies Record<InvitationType, unknown>;

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Email apps ignore stylesheets and often block pictures, so this uses tables,
 * inline styles and a logo made of text. Every email also has a plain-text version.
 */
export function buildInvitationEmail(type: InvitationType, url: string) {
  const { subject, preview, heading, intro, steps, button, expiry, ignore } = copy[type];
  const link = escapeHtml(url);
  const font = "font-family:Arial,Helvetica,sans-serif;";
  const stepRows = steps.map((step, index) => `
              <tr>
                <td width="40" valign="top" style="padding:0 0 14px;">
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="26" height="26" align="center" valign="middle" bgcolor="#e3f1e7" style="border-radius:13px;${font}font-size:13px;line-height:26px;font-weight:bold;color:#17442c;">${index + 1}</td></tr></table>
                </td>
                <td valign="top" style="padding:2px 0 14px;${font}font-size:15px;line-height:22px;color:#111c16;">${escapeHtml(step)}</td>
              </tr>`).join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef4ef;">
<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:#eef4ef;">${escapeHtml(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eef4ef" style="background-color:#eef4ef;">
  <tr>
    <td align="center" style="padding:32px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
        <tr>
          <td bgcolor="#08120e" style="background-color:#08120e;border-radius:18px 18px 0 0;padding:28px 32px;${font}">
            <span style="font-size:22px;line-height:28px;font-weight:bold;letter-spacing:2px;color:#ffffff;">ELITE <span style="color:#55ef91;">BREAK</span></span><br>
            <span style="font-size:12px;line-height:18px;color:#b9c7be;">Snooker club, Karachi</span>
          </td>
        </tr>
        <tr><td height="4" bgcolor="#55ef91" style="height:4px;font-size:0;line-height:0;background-color:#55ef91;">&nbsp;</td></tr>
        <tr>
          <td bgcolor="#ffffff" style="background-color:#ffffff;border-radius:0 0 18px 18px;padding:36px 32px 32px;">
            <h1 style="margin:0 0 14px;${font}font-size:26px;line-height:33px;font-weight:bold;color:#111c16;">${escapeHtml(heading)}</h1>
            <p style="margin:0 0 26px;${font}font-size:16px;line-height:25px;color:#4c5c50;">${escapeHtml(intro)}</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${stepRows}
            </table>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:14px 0 16px;">
              <tr>
                <td align="center" bgcolor="#17442c" style="background-color:#17442c;border-radius:28px;">
                  <a href="${link}" target="_blank" style="display:inline-block;padding:16px 34px;${font}font-size:16px;line-height:20px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:28px;">${escapeHtml(button)}</a>
                </td>
              </tr>
            </table>
            <p style="margin:0 0 26px;${font}font-size:14px;line-height:21px;color:#4c5c50;">${escapeHtml(expiry)}</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid #e3eae4;padding-top:20px;${font}font-size:13px;line-height:20px;color:#61705f;">
              Button not working? Copy this link into your browser:<br>
              <a href="${link}" target="_blank" style="color:#17442c;word-break:break-all;">${link}</a>
              <br><br>${escapeHtml(ignore)}
            </td></tr></table>
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:22px 20px 0;${font}font-size:12px;line-height:19px;color:#61705f;">
            ${escapeHtml(club.name)}, ${escapeHtml(club.address)}<br>
            <a href="${club.phoneHref}" style="color:#61705f;">${escapeHtml(club.phone)}</a>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

  const text = [
    heading, "", intro, "", ...steps.map((step, index) => `${index + 1}. ${step}`), "",
    `${button}:`, url, "", expiry, "", ignore, "", `${club.name}, ${club.address}`, club.phone,
  ].join("\n");

  return { subject, html, text };
}
