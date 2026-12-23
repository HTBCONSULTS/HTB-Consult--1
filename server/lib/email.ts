import nodemailer from "nodemailer";

function createTransport() {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    console.warn("[email] SMTP not configured — emails will be logged to console only");
    return null;
  }

  if (process.env.SMTP_TLS_REJECT_UNAUTHORIZED === "false") {
    console.warn("[email] SMTP_TLS_REJECT_UNAUTHORIZED=false: TLS certificates are NOT being verified");
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    // Certificate checking is on. Only switch it off for a known self-signed relay, and say so in the logs.
    tls: { rejectUnauthorized: process.env.SMTP_TLS_REJECT_UNAUTHORIZED !== "false" },
  });
}

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}

/** Sends through the SMTP mailbox in the SMTP_* secrets. Returns false when SMTP is not configured (the email is only logged). */
export async function sendEmail({ to, subject, html, text, replyTo }: SendEmailOptions): Promise<boolean> {
  const from = process.env.SMTP_FROM || process.env.SMTP_USER || "noreply@htbconsults.com";
  const transport = createTransport();

  if (!transport) {
    console.log(`\n[EMAIL — not sent, SMTP not configured]\nTo: ${to}\nSubject: ${subject}\n---\n${text || html}\n---\n`);
    return false;
  }

  await transport.sendMail({ from, to, subject, html, text, replyTo });
  return true;
}

export function buildVerificationEmailHtml(verifyUrl: string, userName: string) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify Your Email</title>
  <style>
    body { margin: 0; padding: 0; background: #0e2a23; font-family: 'Segoe UI', Arial, sans-serif; }
    .wrapper { background: #0e2a23; padding: 40px 20px; }
    .card { max-width: 520px; margin: 0 auto; background: #162f28; border-radius: 12px; overflow: hidden; }
    .header { background: linear-gradient(135deg, #e67000, #c85a00); padding: 32px 40px; text-align: center; }
    .header h1 { color: #fff; font-size: 22px; margin: 0; font-weight: 700; letter-spacing: -0.5px; }
    .header p { color: rgba(255,255,255,0.8); font-size: 13px; margin: 6px 0 0; }
    .body { padding: 36px 40px; }
    .body p { color: rgba(255,255,255,0.75); font-size: 14px; line-height: 1.7; margin: 0 0 16px; }
    .btn { display: inline-block; background: linear-gradient(135deg, #e67000, #c85a00); color: #fff;
           text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 15px;
           font-weight: 600; margin: 8px 0 20px; }
    .url-box { background: #0e2a23; border: 1px solid rgba(255,255,255,0.1); border-radius: 6px;
               padding: 12px 16px; margin: 0 0 20px; word-break: break-all; }
    .url-box span { color: rgba(255,255,255,0.5); font-size: 12px; font-family: monospace; }
    .footer { border-top: 1px solid rgba(255,255,255,0.08); padding: 20px 40px; text-align: center; }
    .footer p { color: rgba(255,255,255,0.35); font-size: 12px; margin: 0; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="card">
      <div class="header">
        <h1>HTB Consult Academy</h1>
        <p>Account Verification</p>
      </div>
      <div class="body">
        <p>Hi ${userName || "there"},</p>
        <p>Welcome to HTB Consult Academy! To activate your account and start learning, please verify your email address by clicking the button below. This link expires in <strong style="color:#e67000">24 hours</strong>.</p>
        <p style="text-align:center">
          <a href="${verifyUrl}" class="btn">Verify My Email</a>
        </p>
        <p>Or copy and paste this link into your browser:</p>
        <div class="url-box"><span>${verifyUrl}</span></div>
        <p>If you did not create an account with us, you can safely ignore this email.</p>
      </div>
      <div class="footer">
        <p>&copy; ${new Date().getFullYear()} HTB Consults. All rights reserved.</p>
      </div>
    </div>
  </div>
</body>
</html>`.trim();
}

export function buildResetEmailHtml(resetUrl: string, userName: string, includeCyberWelcome = false, whatsappGroupUrl = "", zoomUrl = "") {
  const cyberWelcome = includeCyberWelcome ? `
        <div style="background:#203f34;border:1px solid rgba(230,112,0,0.45);border-radius:8px;padding:18px 20px;margin:0 0 24px">
          <p style="color:#fff;margin:0 0 10px;font-size:15px;font-weight:600">Welcome to the HTB Consult Cybersecurity Programme</p>
          <p style="color:rgba(255,255,255,0.78);margin:0;font-size:14px;line-height:1.6">You have been selected to take part in our five-day cybersecurity programme, starting today at 9:00 AM. Please use the password-reset button below to set your password and gain access to the programme.</p>
          <p style="color:rgba(255,255,255,0.78);margin:10px 0 0;font-size:14px;line-height:1.6">It is safe to reset your password using this link. If you did not expect this invitation, please contact the HTB Consult team.</p>
        </div>` : "";
  const whatsappInvite = whatsappGroupUrl ? `
        <div style="background:#163b2d;border:1px solid rgba(37,211,102,0.45);border-radius:8px;padding:18px 20px;margin:0 0 24px">
          <p style="color:#fff;margin:0 0 10px;font-size:15px;font-weight:600">Join the Cybersecurity Bootcamp WhatsApp Group</p>
          <p style="color:rgba(255,255,255,0.78);margin:0 0 12px;font-size:14px;line-height:1.6">Use the link below to join the programme group:</p>
          <p style="margin:0"><a href="${whatsappGroupUrl}" style="color:#7dffad;word-break:break-all">${whatsappGroupUrl}</a></p>
        </div>` : "";
  const zoomReminder = zoomUrl ? `
        <div style="background:#202d4a;border:1px solid rgba(120,170,255,0.5);border-radius:8px;padding:18px 20px;margin:0 0 24px">
          <p style="color:#fff;margin:0 0 10px;font-size:15px;font-weight:600">Reminder: Cybersecurity Bootcamp Meeting</p>
          <p style="color:rgba(255,255,255,0.8);margin:0 0 12px;font-size:14px;line-height:1.6">This is a reminder to join the cybersecurity bootcamp meeting. Please use the Zoom link below:</p>
          <p style="margin:0"><a href="${zoomUrl}" style="color:#a9caff;word-break:break-all">${zoomUrl}</a></p>
        </div>` : "";
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset Your Password</title>
  <style>
    body { margin: 0; padding: 0; background: #0e2a23; font-family: 'Segoe UI', Arial, sans-serif; }
    .wrapper { background: #0e2a23; padding: 40px 20px; }
    .card { max-width: 520px; margin: 0 auto; background: #162f28; border-radius: 12px; overflow: hidden; }
    .header { background: linear-gradient(135deg, #e67000, #c85a00); padding: 32px 40px; text-align: center; }
    .header h1 { color: #fff; font-size: 22px; margin: 0; font-weight: 700; letter-spacing: -0.5px; }
    .header p { color: rgba(255,255,255,0.8); font-size: 13px; margin: 6px 0 0; }
    .body { padding: 36px 40px; }
    .body p { color: rgba(255,255,255,0.75); font-size: 14px; line-height: 1.7; margin: 0 0 16px; }
    .btn { display: inline-block; background: linear-gradient(135deg, #e67000, #c85a00); color: #fff;
           text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 15px;
           font-weight: 600; margin: 8px 0 20px; }
    .url-box { background: #0e2a23; border: 1px solid rgba(255,255,255,0.1); border-radius: 6px;
               padding: 12px 16px; margin: 0 0 20px; word-break: break-all; }
    .url-box span { color: rgba(255,255,255,0.5); font-size: 12px; font-family: monospace; }
    .footer { border-top: 1px solid rgba(255,255,255,0.08); padding: 20px 40px; text-align: center; }
    .footer p { color: rgba(255,255,255,0.35); font-size: 12px; margin: 0; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="card">
      <div class="header">
        <h1>HTB Consult Academy</h1>
        <p>Password Reset Request</p>
      </div>
      <div class="body">
        <p>Hi ${userName || "there"},</p>
        ${cyberWelcome}
        ${whatsappInvite}
        ${zoomReminder}
        <p>We received a request to reset the password for your HTB Consult Academy account. Click the button below to set a new password. This link expires in <strong style="color:#e67000">1 hour</strong>.</p>
        <p style="text-align:center">
          <a href="${resetUrl}" class="btn">Reset My Password</a>
        </p>
        <p>Or copy and paste this link into your browser:</p>
        <div class="url-box"><span>${resetUrl}</span></div>
        <p>If you didn't request a password reset, you can safely ignore this email — your password will not be changed.</p>
      </div>
      <div class="footer">
        <p>&copy; ${new Date().getFullYear()} HTB Consults. All rights reserved.</p>
      </div>
    </div>
  </div>
</body>
</html>`.trim();
}
