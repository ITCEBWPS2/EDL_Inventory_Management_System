/**
 * Shared role helpers on server.
 * Single source of truth for employee-like role behavior, verification teams access,
 * user management, and role permissions matrix access.
 */

const isEmployeeLike = (user) => Boolean(user && (user.role === 'employee' || user.role === 'ce_com'));

const canManageVerificationTeams = (user) => Boolean(user && (user.role === 'super_admin' || user.role === 'ce_com'));

const canViewUserManagement = (user) => Boolean(user && (user.role === 'super_admin' || user.role === 'local_admin'));

const canManageRolePermissions = (user) => Boolean(user && (user.role === 'super_admin' || user.role === 'local_admin'));

module.exports = {
  isEmployeeLike,
  canManageVerificationTeams,
  canViewUserManagement,
  canManageRolePermissions
};
