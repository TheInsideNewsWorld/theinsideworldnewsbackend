const crypto = require('crypto');
const User = require('../models/base/user.model');
const Session = require('../models/base/session.model');
const PasswordReset = require('../models/passwordreset.model');
const ApiResponse = require('../core/ApiResponse');
const { sendOtpEmail } = require('../utils/mailer');

const { OTP_SECRET } = process.env;
if (!OTP_SECRET) throw new Error('OTP_SECRET env variable is required');

const OTP_TTL_MIN = 10;
const RESET_TOKEN_TTL_MIN = 10;
const MAX_ATTEMPTS = 5; // wrong guesses allowed per OTP
const MAX_SENDS = 5; // cleared after 1 hour without a new OTP
const RESEND_COOLDOWN_SEC = 60;

function fail(res, statusCode, code, message) {
    return new ApiResponse(statusCode, { error: code }, message).send(res);
}

const hash = (value) => crypto.createHmac('sha256', OTP_SECRET).update(value).digest('hex');
const minutesFromNow = (m) => new Date(Date.now() + m * 60 * 1000);
const normalizeEmail = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : '');

/**
 * POST /auth/forgot-password   body: { email }
 * Also used for "resend OTP". The response is the same whether or not
 * the account exists, so nobody can use it to discover registered emails.
 */
async function forgotPassword(req, res) {
    const email = normalizeEmail(req.body.email);
    if (!email) return fail(res, 400, 'MISSING_FIELDS', 'email is required');

    const done = () =>
        new ApiResponse(200, null, 'If this email is registered, an OTP has been sent').send(res);

    const user = await User.findOne({ email }).select('_id');
    if (!user) return done();

    const otp = crypto.randomInt(0, 1000000).toString().padStart(6, '0');

    try {
        // If cooldown or send limit blocks the match, the upsert hits the
        // unique email index and throws 11000.
        await PasswordReset.findOneAndUpdate(
            {
                email,
                sendCount: { $lt: MAX_SENDS },
                lastSentAt: { $lte: new Date(Date.now() - RESEND_COOLDOWN_SEC * 1000) },
            },
            {
                $set: {
                    otpHash: hash(`${email}:${otp}`),
                    otpExpiresAt: minutesFromNow(OTP_TTL_MIN),
                    attempts: 0,
                    lastSentAt: new Date(),
                    expireAt: minutesFromNow(60),
                },
                $unset: { resetTokenHash: 1, resetTokenExpiresAt: 1 },
                $inc: { sendCount: 1 },
            },
            { upsert: true }
        );
    } catch (err) {
        if (err.code === 11000) return done();
        throw err;
    }

    // Not awaited, so response time doesn't depend on the mail server
    sendOtpEmail(email, otp, OTP_TTL_MIN).catch((err) => console.error('OTP email failed:', err));

    return done();
}

/**
 * POST /auth/verify-otp   body: { email, otp }
 * Returns a short-lived resetToken.
 */
async function verifyOtp(req, res) {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || '').trim();
    if (!email || !otp) return fail(res, 400, 'MISSING_FIELDS', 'email and otp are required');

    const invalid = () =>
        fail(res, 400, 'INVALID_OTP', 'Invalid or expired OTP. Please try again or request a new one.');

    // Count the attempt atomically BEFORE comparing, so parallel requests can't skip the limit
    const record = await PasswordReset.findOneAndUpdate(
        {
            email,
            otpHash: { $exists: true },
            otpExpiresAt: { $gt: new Date() },
            attempts: { $lt: MAX_ATTEMPTS },
        },
        { $inc: { attempts: 1 } },
        { new: true }
    );
    if (!record) return invalid();

    const matches = crypto.timingSafeEqual(
        Buffer.from(record.otpHash),
        Buffer.from(hash(`${email}:${otp}`))
    );
    if (!matches) return invalid();

    const resetToken = crypto.randomBytes(32).toString('hex');

    // Matching on otpHash makes the OTP single-use
    const used = await PasswordReset.updateOne(
        { _id: record._id, otpHash: record.otpHash },
        {
            $set: {
                resetTokenHash: hash(resetToken),
                resetTokenExpiresAt: minutesFromNow(RESET_TOKEN_TTL_MIN),
                expireAt: minutesFromNow(60),
            },
            $unset: { otpHash: 1, otpExpiresAt: 1 },
        }
    );
    if (used.modifiedCount === 0) return invalid();

    return new ApiResponse(200, { resetToken }, 'OTP verified').send(res);
}

/**
 * POST /auth/reset-password   body: { email, resetToken, newPassword }
 * Changes the password and logs out every device.
 */
async function resetPassword(req, res) {
    const email = normalizeEmail(req.body.email);
    const { resetToken, newPassword } = req.body;

    if (!email || typeof resetToken !== 'string' || typeof newPassword !== 'string') {
        return fail(res, 400, 'MISSING_FIELDS', 'email, resetToken and newPassword are required');
    }
    // bcrypt only uses the first 72 bytes
    if (newPassword.length < 8 || Buffer.byteLength(newPassword) > 72) {
        return fail(res, 400, 'WEAK_PASSWORD', 'Password must be 8 to 72 characters');
    }

    const invalid = () =>
        fail(res, 400, 'INVALID_RESET_TOKEN', 'Reset session expired. Please request a new OTP.');

    // Consume the token atomically (single use)
    const record = await PasswordReset.findOneAndUpdate(
        { email, resetTokenHash: hash(resetToken), resetTokenExpiresAt: { $gt: new Date() } },
        { $unset: { resetTokenHash: 1, resetTokenExpiresAt: 1 } }
    );
    if (!record) return invalid();

    const user = await User.findOne({ email });
    if (!user) return invalid();

    await user.setPassword(newPassword);
    await user.save();

    await Session.updateMany({ userId: user._id }, { revoked: true });

    return new ApiResponse(200, null, 'Password reset successful. Please log in again.').send(res);
}

module.exports = { forgotPassword, verifyOtp, resetPassword };