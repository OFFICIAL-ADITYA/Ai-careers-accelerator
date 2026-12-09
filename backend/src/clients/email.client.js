import nodemailer from 'nodemailer';

/**
 * Creates a transactional email client supporting `console`, `smtp`, and `resend` providers.
 * Never logs raw verification or password reset tokens.
 */
export function createEmailClient(config, logger) {
  let smtpTransporter = null;

  if (config.EMAIL_PROVIDER === 'smtp') {
    smtpTransporter = nodemailer.createTransport({
      host: config.SMTP_HOST || 'localhost',
      port: config.SMTP_PORT || 1025,
      secure: Number(config.SMTP_PORT) === 465,
      ...(config.SMTP_USER && config.SMTP_PASS
        ? { auth: { user: config.SMTP_USER, pass: config.SMTP_PASS } }
        : {}),
    });
  }

  async function sendMail({ to, subject, text, html }) {
    if (config.EMAIL_PROVIDER === 'console') {
      logger?.info({ provider: 'console', subject }, 'Simulated transactional email dispatched');
      return { accepted: [to], provider: 'console' };
    }

    if (config.EMAIL_PROVIDER === 'resend') {
      if (!config.RESEND_API_KEY) {
        throw new Error('RESEND_API_KEY is required when EMAIL_PROVIDER=resend');
      }
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: config.EMAIL_FROM,
          to: [to],
          subject,
          text,
          html,
        }),
      });
      if (!response.ok) {
        throw new Error(`Resend API error: ${response.status}`);
      }
      return response.json();
    }

    return smtpTransporter.sendMail({
      from: config.EMAIL_FROM,
      to,
      subject,
      text,
      html,
    });
  }

  return {
    sendMail,
    async sendVerificationEmail({ to, fullName, verificationUrl }) {
      return sendMail({
        to,
        subject: 'Verify your CareerPilot AI email address',
        text: `Hi ${fullName}, verify your account by opening: ${verificationUrl}`,
        html: `<p>Hi ${fullName},</p><p>Verify your CareerPilot AI account by clicking <a href="${verificationUrl}">Verify Email</a>.</p>`,
      });
    },
    async sendPasswordResetEmail({ to, fullName, resetUrl }) {
      return sendMail({
        to,
        subject: 'Reset your CareerPilot AI password',
        text: `Hi ${fullName}, reset your password using this single-use link: ${resetUrl}`,
        html: `<p>Hi ${fullName},</p><p>Reset your password using this single-use link: <a href="${resetUrl}">Reset Password</a>.</p>`,
      });
    },
  };
}
