/**
 * Verification Teams Access Control Helper & Middleware
 * Rule: Verification Teams access is strictly allowed ONLY for Super Admin and CE (Com).
 * Every other role (Local Admin, Unit Head, Employee Read Write/Read Only/Restricted) is denied.
 */

const { canManageVerificationTeams } = require('../utils/roleHelpers');

const requireVerificationTeamsAccess = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized. User session not established.'
    });
  }

  if (!canManageVerificationTeams(req.user)) {
    return res.status(403).json({
      success: false,
      message: 'Access Denied: Verification Teams can only be managed by Super Admin and CE (Com).'
    });
  }

  next();
};

module.exports = {
  canManageVerificationTeams,
  requireVerificationTeamsAccess
};
