const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_PORT === '465',
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

function sendOtpEmail(to, otp, minutes) {
  return transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: 'Your password reset code',
    text: `Your password reset code is ${otp}. It expires in ${minutes} minutes.\n\nIf you did not request this, you can ignore this email.`,
  });
}

module.exports = { sendOtpEmail };