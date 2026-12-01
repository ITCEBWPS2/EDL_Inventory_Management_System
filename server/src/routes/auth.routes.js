const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const { authLimiter, passwordResetLimiter } = require('../middleware/rateLimiter');

router.post('/login', authLimiter, authController.login);
router.post('/logout', requireAuth, authController.logout);
router.post('/register', authLimiter, authController.register);
router.post('/reset-password', passwordResetLimiter, authController.resetPassword);
router.post('/update-password', passwordResetLimiter, authController.updatePassword);
router.post('/forgot-password', passwordResetLimiter, authController.forgotPassword);
router.get('/me', requireAuth, authController.getMe);
router.get('/my-permissions', requireAuth, authController.getMyPermissions);

// Role Permissions Matrix: Super Admin and Local Admin only
router.get(
  '/permissions/matrix',
  requireAuth,
  requireRole(['super_admin', 'local_admin'], 'You do not have permission to manage users and role permissions.', 'Settings'),
  authController.getPermissionsMatrix
);
router.put(
  '/permissions/matrix',
  requireAuth,
  requireRole(['super_admin', 'local_admin'], 'You do not have permission to manage users and role permissions.', 'Settings'),
  authController.updatePermissionsMatrix
);
router.post(
  '/permissions/matrix',
  requireAuth,
  requireRole(['super_admin', 'local_admin'], 'You do not have permission to manage users and role permissions.', 'Settings'),
  authController.updatePermissionsMatrix
);

module.exports = router;
