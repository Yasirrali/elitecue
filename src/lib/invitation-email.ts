import "server-only";
import nodemailer from "nodemailer";
import { club } from "@/lib/club";
import { buildInvitationEmail, type InvitationType } from "@/lib/invitation-email-content";
import { getSiteUrl } from "@/lib/site-url";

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
  const baseUrl = getSiteUrl();

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !username || !password || !from || !baseUrl) return null;
  return { host, port, username, password, from, baseUrl };
}

export async function sendInvitationEmail(email: string, token: string, type: InvitationType) {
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

  await transporter.sendMail({
    // Show the club's name in the inbox instead of a bare address.
    from: config.from.includes("<") ? config.from : { name: club.name, address: config.from },
    to: email,
    ...buildInvitationEmail(type, invitationUrl.toString()),
  });
}
