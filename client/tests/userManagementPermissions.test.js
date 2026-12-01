import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  can,
  canViewUserManagement,
  canManageRolePermissions,
  getSidebarNumbers
} from '../src/utils/permissions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientRoot = path.resolve(__dirname, '..');

test('User Management & Role Permissions Matrix Client Access Control Suite', async (t) => {
  await t.test('1. canViewUserManagement and canManageRolePermissions allow only super_admin and local_admin', () => {
    assert.equal(canViewUserManagement({ role: 'super_admin' }), true);
    assert.equal(canViewUserManagement({ role: 'local_admin' }), true);
    assert.equal(canManageRolePermissions({ role: 'super_admin' }), true);
    assert.equal(canManageRolePermissions({ role: 'local_admin' }), true);

    const forbiddenUsers = [
      { role: 'unit_head' },
      { role: 'ce_com' },
      { role: 'employee', permission_level: 'read_write' },
      { role: 'employee', permission_level: 'read_only' },
      { role: 'employee', permission_level: 'no_permission' },
      { role: 'employee', permission_level: 'disposal_only' },
      { role: 'employee', permission_level: 'read_write', permissions: { manage_permissions: true } },
      null,
      undefined,
      {}
    ];

    for (const u of forbiddenUsers) {
      assert.equal(canViewUserManagement(u), false, `canViewUserManagement must be false for ${JSON.stringify(u)}`);
      assert.equal(canManageRolePermissions(u), false, `canManageRolePermissions must be false for ${JSON.stringify(u)}`);
      assert.equal(can('manage_permissions', u), false, `can('manage_permissions') must be false for ${JSON.stringify(u)}`);
    }
  });

  await t.test('2. Sidebar numbering hides User Management and shifts Settings to 5 for non-admins', () => {
    const superNums = getSidebarNumbers({ role: 'super_admin' });
    assert.deepEqual(superNums, {
      inventory: 1,
      transactions: 2,
      verification: 3,
      reports: 4,
      users: 5,
      settings: 6
    });

    const localNums = getSidebarNumbers({ role: 'local_admin' });
    assert.deepEqual(localNums, {
      inventory: 1,
      transactions: 2,
      verification: 3,
      reports: 4,
      users: 5,
      settings: 6
    });

    for (const nonAdmin of [
      { role: 'unit_head' },
      { role: 'ce_com' },
      { role: 'employee', permission_level: 'read_write' },
      { role: 'employee', permission_level: 'read_only' }
    ]) {
      const nums = getSidebarNumbers(nonAdmin);
      assert.equal(nums.users, 0, `User Management must be hidden for ${nonAdmin.role}`);
      assert.equal(nums.settings, 5, `Settings must become 5 for ${nonAdmin.role}`);
    }
  });

  await t.test('3. AppShell.jsx renders User Management group only via canViewUserManagement(user) and keeps Settings visible', () => {
    const appShellPath = path.join(clientRoot, 'src', 'components', 'layout', 'AppShell.jsx');
    const src = fs.readFileSync(appShellPath, 'utf8');

    assert.match(
      src,
      /import\s*\{[^}]*canViewUserManagement[^}]*getSidebarNumbers[^}]*\}\s*from\s*'\.\.\/\.\.\/utils\/permissions'/,
      'AppShell must import canViewUserManagement and getSidebarNumbers'
    );
    assert.match(
      src,
      /const sidebarNumbers = useMemo\(\(\) => getSidebarNumbers\(user\), \[user\]\)/,
      'AppShell must compute sidebarNumbers via getSidebarNumbers(user)'
    );
    assert.match(
      src,
      /\{canViewUserManagement\(user\) && \(\s*<div>[\s\S]*?<span>User Management<\/span>[\s\S]*?to="\/users"[\s\S]*?All Staff &amp; Roles/,
      'User Management group and All Staff & Roles link must be guarded by canViewUserManagement(user)'
    );
    assert.match(
      src,
      /<span>Settings<\/span>[\s\S]*?to="\/settings"[\s\S]*?Account Profile/,
      'Settings and Account Profile must remain visible'
    );
  });

  await t.test('4. App.jsx guards /users and /users/* with requireUserManagement and redirects non-admins with Access denied toast', () => {
    const appPath = path.join(clientRoot, 'src', 'App.jsx');
    const src = fs.readFileSync(appPath, 'utf8');

    assert.match(
      src,
      /const AccessDeniedRedirect = \(\{ to, message \}\) => \{[\s\S]*?toast\.error\(message\)[\s\S]*?return <Navigate to=\{to\} replace \/>;/,
      'AccessDeniedRedirect must trigger toast.error and Navigate'
    );
    assert.match(
      src,
      /if \(requireUserManagement && !canViewUserManagement\) \{[\s\S]*?user\.permission_level === 'disposal_only' \? '\/disposal-requests' : '\/'[\s\S]*?<AccessDeniedRedirect[\s\S]*?Access denied:/,
      'ProtectedRoute must block non-admins from requireUserManagement routes with Access denied toast and home/disposal redirect'
    );
    assert.match(
      src,
      /<Route path="\/users" element=\{\s*<ProtectedRoute requireUserManagement>\s*<UserManagementPage \/>\s*<\/ProtectedRoute>\s*\}\s*\/>/,
      '/users route must be wrapped in ProtectedRoute requireUserManagement'
    );
    assert.match(
      src,
      /<Route path="\/users\/\*" element=\{\s*<ProtectedRoute requireUserManagement>\s*<UserManagementPage \/>\s*<\/ProtectedRoute>\s*\}\s*\/>/,
      '/users/* child routes must also be wrapped in ProtectedRoute requireUserManagement'
    );
  });

  await t.test('5. SettingsPage.jsx gates Role Permissions Matrix card, Reset, and Save Permissions behind canManageRolePermissions(user)', () => {
    const settingsPath = path.join(clientRoot, 'src', 'pages', 'SettingsPage.jsx');
    const src = fs.readFileSync(settingsPath, 'utf8');

    assert.match(
      src,
      /import\s*\{[^}]*canManageRolePermissions[^}]*\}\s*from\s*'\.\.\/utils\/permissions'/,
      'SettingsPage must import canManageRolePermissions'
    );
    assert.match(
      src,
      /const isAdmin = canManageRolePermissions\(user\);/,
      'SettingsPage must check isAdmin via canManageRolePermissions(user)'
    );
    assert.match(
      src,
      /useEffect\(\(\) => \{\s*if \(isAdmin\) \{\s*fetchMatrix\(\);\s*\}\s*\}, \[isAdmin\]\);/,
      'SettingsPage must only fetch permissions matrix when isAdmin is true'
    );
    assert.match(
      src,
      /\{isAdmin && \(\s*<div[^>]*>[\s\S]*?Role Permissions Matrix \(Employee Access\)[\s\S]*?Reset to Recommended Defaults[\s\S]*?Save Permissions[\s\S]*?\)\}/,
      'Role Permissions Matrix card, Reset button, and Save Permissions button must be rendered only when isAdmin is true'
    );
    assert.doesNotMatch(
      src,
      /key:\s*'manage_permissions'/,
      'manage_permissions must not be assignable in PERMISSION_DEFS'
    );
    assert.match(
      src,
      /Assigned Operational Units:[\s\S]*?Change Account Password/,
      'Profile unit info and Change Account Password card must remain visible for all users'
    );
  });
});
