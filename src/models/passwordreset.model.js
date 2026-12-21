const mongoose = require('mongoose');
const { Schema } = mongoose;

const passwordResetSchema = new Schema(
    {
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },

        otpHash: { type: String },
        otpExpiresAt: { type: Date },
        attempts: { type: Number, default: 0 },

        resetTokenHash: { type: String },
        resetTokenExpiresAt: { type: Date },

        sendCount: { type: Number, default: 0 },
        lastSentAt: { type: Date },

        // MongoDB deletes the document after this time (this also resets sendCount)
        expireAt: { type: Date, required: true, index: { expires: 0 } },
    },
    { collection: 'password_resets' }
);

module.exports = mongoose.model('PasswordReset', passwordResetSchema);