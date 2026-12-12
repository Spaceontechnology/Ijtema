import { Router } from 'express';
import * as authCtrl from '../controllers/authController.js';
import { authenticate, verifyCsrf } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { authRateLimiter } from '../middleware/rateLimit.js';

export const authRouter = Router();

authRouter.post('/login', authRateLimiter, asyncHandler(authCtrl.login));
authRouter.post('/verify-login-otp', authRateLimiter, asyncHandler(authCtrl.verifyLoginOtp));
authRouter.post('/resend-login-otp', authRateLimiter, asyncHandler(authCtrl.resendLoginOtp));
authRouter.post('/refresh', verifyCsrf, asyncHandler(authCtrl.refresh));
authRouter.post('/logout', verifyCsrf, asyncHandler(authCtrl.logout));
authRouter.post('/logout-all', authenticate, verifyCsrf, asyncHandler(authCtrl.logoutAll));
authRouter.get('/me', authenticate, asyncHandler(authCtrl.me));
authRouter.post(
  '/forgot-password',
  authRateLimiter,
  asyncHandler(authCtrl.forgotPassword),
);
authRouter.post('/reset-password', authRateLimiter, asyncHandler(authCtrl.resetPassword));
