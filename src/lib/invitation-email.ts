import "server-only";
import nodemailer from "nodemailer";

type InvitationEmailConfig = {
  host: string;
  port: number;
  username: string;
  password: string;
  from: string;
  baseUrl: string;
};

export function getInvitationEmailConfig(): InvitationEmailConfig | null {
  const host = process.env.EMAIL_SERVER_HOST;
  const port = Number(process.env.EMAIL_SERVER_PORT);
  const username = process.env.EMAIL_SERVER_USER;
  const password = process.env.EMAIL_SERVER_PASSWORD;
  const from = process.env.EMAIL_FROM;
  const baseUrl = process.env.NEXTAUTH_URL;

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !username || !password || !from || !baseUrl) return null;
  return { host, port, username, password, from, baseUrl };
}

export async function sendInvitationEmail(email: string, token: string, type: "owner" | "staff") {
  const config = getInvitationEmailConfig();
  if (!config) throw new Error("Email delivery is not configured.");

  const invitationUrl = new URL("/accept-invitation", config.baseUrl);
  invitationUrl.searchParams.set("token", token);
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: { user: config.username, pass: config.password },
  });
  const ownerSetup = type === "owner";

  await transporter.sendMail({
    from: config.from,
    to: email,
    subject: ownerSetup ? "Set up your Elite Break owner account" : "Your Elite Break staff invitation",
    text: ownerSetup
      ? `Use this one-time link to create or reset the password for the configured owner account: ${invitationUrl.toString()}`
      : `You have been invited to the Elite Break staff dashboard. Use this one-time link to create your account: ${invitationUrl.toString()}`,
  });
}
