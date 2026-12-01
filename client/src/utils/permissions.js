import React from 'react';

/**
 * Permissions helper for role-based access control across EDL IMS
 * 
 * Standard Capability Keys:
 * - 'view_inventory': View inventory items, categories, transactions, vouchers
 * - 'add_inventory': Add new items, received/expended transactions, verifications
 * - 'update_inventory': Edit/update items, transaction details
 * - 'delete_inventory': Delete items, vouchers, issued/destroyed records
 * - 'view_reports': View reports tab and export data (CSV)
 * - 'manage_permissions': Access User Management and change role permissions matrix
 */

export const DEFAULT_EMPLOYEE_PERMISSIONS = {
  view_inventory: true,
  add_inventory: true,
  update_inventory: true,
  delete_inventory: false, // RESTRICT by default for Employee role
  view_reports: true,
  manage_permissions: false // RESTRICT by default for Employee role
};

export const DEFAULT_READONLY_PERMISSIONS = {
  view_inventory: true,
  add_inventory: false,
  update_inventory: false,
  delete_inventory: false,
  view_reports: true,
  manage_permissions: false
};

export const DEFAULT_NOPERM_PERMISSIONS = {
  view_inventory: false,
  add_inventory: false,
  update_inventory: false,
  delete_inventory: false,
  view_reports: false,
  manage_permissions: false
};

/**
 * Shared employee-like helper: treats CE (Com) as an Employee with Read Write access everywhere.
 */
export const isEmployeeLike = (user) => Boolean(user && (user.role === 'employee' || user.role === 'ce_com'));

/**
 * Single permission check helper for Verification Teams management.
 * Strictly allowed ONLY for Super Admin and CE (Com).
 */
export const canManageVerificationTeams = (user) => {
  if (!user || !user.role) return false;
  return user.role === 'super_admin' || user.role === 'ce_com';
};

/**
 * Single permission check helper for User Management.
 * Strictly allowed ONLY for Super Admin and Local Admin.
 */
export const canViewUserManagement = (user) => {
  if (!user || !user.role) return false;
  return user.role === 'super_admin' || user.role === 'local_admin';
};

/**
 * Single permission check helper for Role Permissions Matrix management.
 * Strictly allowed ONLY for Super Admin and Local Admin.
 */
export const canManageRolePermissions = (user) => {
  if (!user || !user.role) return false;
  return user.role === 'super_admin' || user.role === 'local_admin';
};

/**
 * Computes dynamic sidebar group numbers (1, 2, 3...) for a given user.
 * Groups hidden by permissions (such as User Management for non-admins) get 0
 * and following groups shift up so numbering stays contiguous.
 */
export const getSidebarNumbers = (user) => {
  let n = 0;
  const showInventory = can('view_inventory', user);
  const showTransactions = can('view_inventory', user);
  const showVerification = true;
  const showReports = can('view_reports', user);
  const showUsers = canViewUserManagement(user);
  const showSettings = true;
  return {
    inventory: showInventory ? ++n : 0,
    transactions: showTransactions ? ++n : 0,
    verification: showVerification ? ++n : 0,
    reports: showReports ? ++n : 0,
    users: showUsers ? ++n : 0,
    settings: showSettings ? ++n : 0
  };
};

/**
 * Formats a role key into a human-readable label.
 */
export const formatRoleLabel = (role) => {
  if (!role) return 'User';
  if (role === 'ce_com') return 'CE (Com)';
  return role
    .split('_')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

/**
 * Checks if a user has a specific granular capability.
 * @param {string} permissionKey - e.g. 'delete_inventory', 'add_inventory', etc.
 * @param {object} user - User profile object from AuthContext
 * @returns {boolean}
 */
export const can = (permissionKey, user) => {
  if (!user || !user.role) return false;

  // Administrators have full access across all operations
  if (user.role === 'super_admin' || user.role === 'local_admin') {
    return true;
  }

  // manage_permissions must NEVER be granted to non-admin roles
  if (permissionKey === 'manage_permissions') {
    return false;
  }

  // Check user's resolved permissions object if explicitly present (for non-verification-team keys)
  if (user.permissions && typeof user.permissions[permissionKey] !== 'undefined') {
    return Boolean(user.permissions[permissionKey]);
  }

  // Unit Head has full inventory and report operations, but cannot manage users
  if (user.role === 'unit_head') {
    if (permissionKey === 'manage_permissions') {
      return false;
    }
    return true;
  }

  // Employee & CE (Com) roles: CE (Com) always has Read Write operational permissions
  if (isEmployeeLike(user)) {
    const effectivePermLevel = user.role === 'ce_com' ? 'read_write' : user.permission_level;

    if (effectivePermLevel === 'no_permission' || effectivePermLevel === 'disposal_only') {
      return false;
    }

    if (effectivePermLevel === 'read_only') {
      return Boolean(DEFAULT_READONLY_PERMISSIONS[permissionKey]);
    }

    return Boolean(DEFAULT_EMPLOYEE_PERMISSIONS[permissionKey]);
  }

  return false;
};

/**
 * Checks if a user has permission to manage (Add, Edit/Rename, Delete) item category types
 * Allowed roles: super_admin, local_admin
 * Forbidden roles: unit_head, employee (all permission levels), guest/other
 */
export const canManageCategoryTypes = (user) => {
  if (!user || !user.role) return false;
  return ['super_admin', 'local_admin'].includes(user.role);
};

export const canAddItemTypes = (user) => {
  return canManageCategoryTypes(user);
};

export const canManageCategories = (user) => {
  return canManageCategoryTypes(user);
};

/**
 * Optional Declarative Wrapper Component for permission-guarded UI:
 * <Can permission="delete_inventory" user={user}>
 *   <DeleteButton ... />
 * </Can>
 */
export const Can = ({ permission, user, children, fallback = null }) => {
  if (can(permission, user)) {
    return children;
  }
  return fallback;
};

export default {
  can,
  Can,
  canViewUserManagement,
  canManageRolePermissions,
  getSidebarNumbers,
  canManageCategoryTypes,
  canAddItemTypes,
  canManageCategories,
  DEFAULT_EMPLOYEE_PERMISSIONS,
  DEFAULT_READONLY_PERMISSIONS,
  DEFAULT_NOPERM_PERMISSIONS
};
