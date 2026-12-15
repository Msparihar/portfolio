import nodemailer from "nodemailer";
import { formatSourceLabel } from "./analytics/normalize.js";

const DEFAULT_OWNER_EMAIL = "manishsparihar2020@gmail.com";

export function sanitizeHeaderValue(value, maxLen = 140) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/[\u0000-\u001F\u007F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function sanitizeLine(value, maxLen = 200) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/[\u0000-\u001F\u007F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function sanitizeMultiline(value, maxLen = 10000) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .slice(0, maxLen);
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getOwnerRecipient(env = process.env) {
  return sanitizeHeaderValue(env?.EMAIL_RECIPIENT || DEFAULT_OWNER_EMAIL, 254) || DEFAULT_OWNER_EMAIL;
}

export function isEmailConfigured(env = process.env) {
  return Boolean(env?.SMTP_SERVER && env?.EMAIL && env?.EMAIL_PASSWORD);
}

function createSmtpTransport(env = process.env, transportFactory = nodemailer.createTransport) {
  const port = Number.parseInt(env?.SMTP_PORT || "587", 10) || 587;
  return transportFactory({
    host: env.SMTP_SERVER,
    port,
    secure: port === 465,
    auth: {
      user: env.EMAIL,
      pass: env.EMAIL_PASSWORD,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

function isAcceptedByOwner(result, owner) {
  const target = owner.toLowerCase();
  const accepted = Array.isArray(result?.accepted)
    ? result.accepted.some((recipient) => String(recipient).toLowerCase() === target)
    : false;
  const hasRejected = Array.isArray(result?.rejected) && result.rejected.length > 0;
  return accepted && !hasRejected;
}

function safeErrorCode(error) {
  const raw = typeof error?.code === "string" ? error.code : "smtp_error";
  const clean = raw.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 32);
  return clean || "smtp_error";
}

function formatIstTime(date) {
  try {
    return date.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return date.toISOString();
  }
}

function formatActionItem(action) {
  if (!action) return null;
  if (typeof action === "string") {
    return sanitizeLine(action, 80) || null;
  }
  const name = sanitizeLine(action.name, 40);
  if (!name) return null;
  const target = sanitizeLine(action.target, 64);
  return target ? `${name} (${target})` : name;
}

export async function sendVisitorAlert(source, data = {}, options = {}) {
  const env = options.env || process.env;
  const transportFactory = options.createTransport || nodemailer.createTransport;

  if (!isEmailConfigured(env)) {
    console.error("[Email] Missing email configuration for visitor alert");
    return {
      success: false,
      status: "unconfigured",
      unconfigured: true,
      error: "Email delivery is not configured.",
      errorCode: "unconfigured",
    };
  }

  const normalizedSource = sanitizeHeaderValue(source || "direct", 64) || "direct";
  const sourceLabel = sanitizeHeaderValue(formatSourceLabel(normalizedSource), 64) || "Direct";
  const owner = getOwnerRecipient(env);
  const from = sanitizeHeaderValue(env.EMAIL, 254);

  const device = sanitizeLine(data.device || "Unknown", 40) || "Unknown";
  const browser = sanitizeLine(data.browser || "Unknown", 40) || "Unknown";
  const os = sanitizeLine(data.os || "Unknown", 40) || "Unknown";
  const locationParts = [data.city, data.region, data.country]
    .map((part) => sanitizeLine(part, 64))
    .filter(Boolean);
  const location = locationParts.length > 0 ? locationParts.join(", ") : "Unknown";

  const entryPage = sanitizeLine(data.entryPage || data.path || "/", 160) || "/";
  const referrerHost = sanitizeLine(data.referrerHost, 120);
  const utmMedium = sanitizeLine(data.utmMedium, 48);
  const utmCampaign = sanitizeLine(data.utmCampaign, 64);
  const visitorType = data.isReturning ? "Returning visitor" : "New visitor";

  const pages = Array.isArray(data.pages)
    ? [...new Set(data.pages.map((p) => sanitizeLine(p, 160)).filter(Boolean))].slice(0, 10)
    : [entryPage];
  const actions = Array.isArray(data.actions)
    ? data.actions.map(formatActionItem).filter(Boolean).slice(0, 12)
    : [];

  const now = data.timestamp ? new Date(data.timestamp) : new Date();
  const safeNow = Number.isNaN(now.getTime()) ? new Date() : now;
  const timeDisplay = `${formatIstTime(safeNow)} IST (${safeNow.toISOString()})`;

  const sourceDetailParts = [sourceLabel];
  if (sourceLabel.toLowerCase() !== normalizedSource.toLowerCase()) {
    sourceDetailParts.push(`(${normalizedSource})`);
  }
  if (referrerHost) {
    sourceDetailParts.push(`via ${referrerHost}`);
  }
  const sourceDetail = sourceDetailParts.join(" ");

  const campaignParts = [
    utmMedium ? `medium=${utmMedium}` : null,
    utmCampaign ? `campaign=${utmCampaign}` : null,
  ].filter(Boolean);

  const subject = sanitizeHeaderValue(
    normalizedSource === "direct"
      ? "Portfolio visit (Direct)"
      : `Portfolio visit from ${sourceLabel}`,
    140
  );

  const textLines = [
    `Likely-human visitor engaged on your portfolio (${visitorType}).`,
    "",
    `Source: ${sourceDetail}`,
    ...(campaignParts.length ? [`Campaign: ${campaignParts.join(", ")}`] : []),
    `Landing page: ${entryPage}`,
    `Pages viewed: ${pages.length ? pages.join(" -> ") : entryPage}`,
    `Actions: ${actions.length ? actions.join(", ") : "Engaged on page"}`,
    `Location: ${location}`,
    `Device: ${device} / ${browser} / ${os}`,
    `Time: ${timeDisplay}`,
  ];

  const rows = [
    ["Source", sourceDetail],
    ...(campaignParts.length ? [["Campaign", campaignParts.join(", ")]] : []),
    ["Visitor", visitorType],
    ["Landing page", entryPage],
    ["Pages viewed", pages.length ? pages.join(" -> ") : entryPage],
    ["Actions", actions.length ? actions.join(", ") : "Engaged on page"],
    ["Location", location],
    ["Device", `${device} / ${browser} / ${os}`],
    ["Time", timeDisplay],
  ];

  const htmlRows = rows
    .map(
      ([label, val]) =>
        `<tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>${escapeHtml(label)}</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${escapeHtml(val)}</td></tr>`
    )
    .join("");

  const html = `
    <h2>${escapeHtml(subject)}</h2>
    <p>A likely-human visitor engaged on your portfolio.</p>
    <table style="border-collapse: collapse; font-family: sans-serif; font-size: 14px;">
      ${htmlRows}
    </table>
  `;

  const transport = createSmtpTransport(env, transportFactory);
  try {
    // Owner-only notification: never set replyTo/cc/bcc or relay to any visitor address.
    const result = await transport.sendMail({
      from,
      to: owner,
      subject,
      text: textLines.join("\n"),
      html,
    });

    if (!isAcceptedByOwner(result, owner)) {
      return {
        success: false,
        status: "failed",
        error: "The mail service did not accept the visitor alert.",
        errorCode: "smtp_rejected",
      };
    }

    return {
      success: true,
      status: "sent",
      messageId: result.messageId || null,
    };
  } catch (error) {
    const code = safeErrorCode(error);
    console.error("[Email] Failed to send visitor alert email:", { code });
    return {
      success: false,
      status: "failed",
      error: "Failed to send visitor alert email.",
      errorCode: code,
    };
  } finally {
    if (typeof transport?.close === "function") {
      transport.close();
    }
  }
}

export async function sendContactMessage({ name, email, subject, message }, options = {}) {
  const env = options.env || process.env;
  const transportFactory = options.createTransport || nodemailer.createTransport;

  if (!isEmailConfigured(env)) {
    console.error("[Email] Missing email configuration for contact message");
    return { success: false, unconfigured: true, error: "Email delivery is not configured." };
  }

  const cleanEmail = sanitizeHeaderValue(email, 254);
  if (!cleanEmail || /[\r\n]/.test(String(email ?? ""))) {
    return { success: false, error: "Invalid email format" };
  }

  const cleanName = sanitizeHeaderValue(name || "Anonymous", 200) || "Anonymous";
  const cleanSubject = sanitizeHeaderValue(subject || "(no subject)", 200) || "(no subject)";
  const cleanMessage = sanitizeMultiline(message, 10000);
  const owner = getOwnerRecipient(env);
  const from = sanitizeHeaderValue(env.EMAIL, 254);

  const transport = createSmtpTransport(env, transportFactory);
  try {
    const result = await transport.sendMail({
      from,
      replyTo: cleanEmail,
      to: owner,
      subject: `Portfolio Contact: ${cleanSubject}`,
      text: `New contact form submission:\n\nFrom: ${cleanName} <${cleanEmail}>\nSubject: ${cleanSubject}\n\nMessage:\n${cleanMessage}\n\nSent at: ${new Date().toISOString()}`,
    });

    if (!isAcceptedByOwner(result, owner)) {
      return {
        success: false,
        error: "The mail service did not accept your request. Please try again.",
      };
    }
    return { success: true };
  } catch {
    return { success: false, error: "Failed to send email" };
  } finally {
    if (typeof transport?.close === "function") {
      transport.close();
    }
  }
}
