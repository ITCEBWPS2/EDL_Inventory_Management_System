const auditLogger = require('../services/auditLogger');

/**
 * Role-Based Access Control Middleware
 * @param {Array<string>} allowedRoles
 * @param {string|null} customMessage
 * @param {string|null} customModule
 */
const requireRole = (allowedRoles = [], customMessage = null, customModule = null) => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized. User session not established.'
      });
    }

    // Super Admin has system-wide access
    if (req.user.role === 'super_admin') {
      return next();
    }

    const isDenied = (req.user.permission_level === 'disposal_only') ||
      (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role));

    if (isDenied) {
      const message = customMessage || (
        req.user.permission_level === 'disposal_only'
          ? 'Access Denied: Disposal-only staff cannot access administrative endpoints.'
          : `Forbidden. Your role (${req.user.role}) is not authorized to perform this action.`
      );

      // If category / item type management or user/settings was denied, log audit entry
      const isUserOrSettings = customModule === 'Users' || customModule === 'Settings' ||
        (customMessage && customMessage.includes('manage users and role permissions'));
      const isItemCategory = customMessage && (customMessage.toLowerCase().includes('item category') || customMessage.toLowerCase().includes('item categories'));

      if (isUserOrSettings || isItemCategory) {
        try {
          const mod = customModule || (isItemCategory ? 'Inventory' : 'Users');
          const entityType = isItemCategory ? 'ItemType' : (mod === 'Settings' ? 'RolePermissions' : 'User');
          const entityRef = String(req.body?.name || req.query?.name || req.params?.id || req.originalUrl || req.url || 'Access');
          const activeUnit = req.user?.unit_id || (Array.isArray(req.user?.unitIds) ? req.user.unitIds[0] : null);

          await auditLogger.log({
            action: 'ACCESS_DENIED',
            module: mod,
            status: 'failed',
            error_message: 'permission denied',
            entity_type: entityType,
            entity_reference: entityRef,
            description: `${req.user?.full_name || req.user?.username || 'User'} (${req.user?.role || 'user'}) denied permission to ${isItemCategory ? 'manage item category types' : 'manage users and role permissions'}: permission denied`,
            unit_id: activeUnit,
            req,
            res
          });
        } catch (auditErr) {
          console.warn('Audit error on forbidden role attempt:', auditErr.message);
        }
      }

      return res.status(403).json({
        success: false,
        message
      });
    }

    next();
  };
};

module.exports = requireRole;
