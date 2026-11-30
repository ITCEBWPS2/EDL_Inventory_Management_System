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
  canManageCategoryTypes,
  canAddItemTypes,
  canManageCategories,
  DEFAULT_EMPLOYEE_PERMISSIONS,
  DEFAULT_READONLY_PERMISSIONS,
  DEFAULT_NOPERM_PERMISSIONS
};
