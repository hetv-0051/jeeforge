'use strict';
/**
 * v8.2.3 outgoing email (parent consent link). Off unless SMTP_USER and SMTP_PASS are set (Netlify env, secret).
 * Default: Gmail SMTP with an App Password for the support address (Google Account → Security → 2-Step Verification →
 * App passwords). SMTP_HOST / SMTP_PORT / MAIL_FROM can point at any other provider.
 */
function createMailer(env, transportImpl) {
  const user = env.SMTP_USER, pass = env.SMTP_PASS;
  if (!user || !pass) return { enabled: false, send: async () => { throw new Error('Email is not set up'); } };
  const port = parseInt(env.SMTP_PORT || '465', 10);
  const t = transportImpl || require('nodemailer').createTransport({
    host: env.SMTP_HOST || 'smtp.gmail.com', port, secure: port === 465, auth: { user, pass }
  });
  const from = env.MAIL_FROM || `JEEForge <${user}>`;
  return { enabled: true, send: (m) => t.sendMail({ from, ...m }) };
}
module.exports = { createMailer };
