/**
 * Shared role helpers on server.
 * Single source of truth for employee-like role behavior and verification teams access.
 */

const isEmployeeLike = (user) => Boolean(user && (user.role === 'employee' || user.role === 'ce_com'));

const canManageVerificationTeams = (user) => Boolean(user && (user.role === 'super_admin' || user.role === 'ce_com'));

module.exports = {
  isEmployeeLike,
  canManageVerificationTeams
};
