const express = require('express');
const rateLimit = require('express-rate-limit');
const authenticate = require('./authenticate');
const {
    login,
    refresh,
    logout,
    logoutDevice,
    logoutAll,
    listSessions,
} = require('./auth.controller');
const { forgotPassword, verifyOtp, resetPassword } = require('./passwordReset.controller');

const router = express.Router();

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { error: 'TOO_MANY_ATTEMPTS', message: 'Too many login attempts, try again later' },
});

router.post('/login', limiter, login);
router.post('/refresh', refresh);

router.post('/logout', authenticate, logout);
router.post('/logout-device', authenticate, logoutDevice);
router.post('/logout-all', authenticate, logoutAll);
router.get('/sessions', authenticate, listSessions);


router.post('/forgot-password', limiter, forgotPassword);
router.post('/verify-otp', limiter, verifyOtp);
router.post('/reset-password', limiter, resetPassword);

module.exports = router;