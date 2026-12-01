const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/server');
const { setupTestDb, teardownTestDb } = require('./testHelper');
const { AuditLog } = require('../src/models');

let server = null;
let API_BASE = '';

test('User Management & Role Permissions Matrix Access Control Test Suite', async (t) => {
  await setupTestDb();

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const port = server.address().port;
      API_BASE = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });

  t.after(async () => {
    if (server) {
      await new Promise(resolve => server.close(resolve));
    }
    await teardownTestDb();
  });

  let superAdminToken = null;
  let localAdminToken = null;
  let unitHeadToken = null;
  let employeeRwToken = null;
  let employeeRoToken = null;
  let employeeNoneToken = null;
  let disposalOnlyToken = null;

  // ================================================================
  // 1. Setup authentication tokens for all roles
  // ================================================================
  await t.test('1. Obtain auth tokens for all roles', async () => {
    const login = async (username, password) => {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const json = await res.json();
      return json.data?.token || json.token;
    };

    superAdminToken = await login('superadmin', 'sadmin123');
    assert.ok(superAdminToken, 'Super Admin token obtained');

    localAdminToken = await login('localadmin', 'ladmin123');
    assert.ok(localAdminToken, 'Local Admin token obtained');

    unitHeadToken = await login('unithead', 'head123');
    assert.ok(unitHeadToken, 'Unit Head token obtained');

    employeeRwToken = await login('employeerw', 'emprw123');
    assert.ok(employeeRwToken, 'Employee RW token obtained');

    employeeRoToken = await login('employeero', 'empro123');
    assert.ok(employeeRoToken, 'Employee RO token obtained');

    employeeNoneToken = await login('employeenone', 'empnone123');
    assert.ok(employeeNoneToken, 'Employee None token obtained');

    disposalOnlyToken = await login('disposalonly', 'disposal123');
    assert.ok(disposalOnlyToken, 'Disposal Only token obtained');
  });

  // ================================================================
  // 2. Super Admin CAN list users
  // ================================================================
  await t.test('2. Super Admin can list users (GET /api/users)', async () => {
    const res = await fetch(`${API_BASE}/users`, {
      headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    assert.equal(res.status, 200, 'Status 200');
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(Array.isArray(json.data), 'Returns array of users');
    assert.ok(json.data.length > 0, 'At least one user returned');
  });

  // ================================================================
  // 3. Local Admin CAN list users
  // ================================================================
  await t.test('3. Local Admin can list users (GET /api/users)', async () => {
    const res = await fetch(`${API_BASE}/users`, {
      headers: { Authorization: `Bearer ${localAdminToken}` }
    });
    assert.equal(res.status, 200, 'Status 200');
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(Array.isArray(json.data));
  });

  // ================================================================
  // 4. Unit Head gets 403 on user list
  // ================================================================
  await t.test('4. Unit Head is denied access to user list (403)', async () => {
    const res = await fetch(`${API_BASE}/users`, {
      headers: { Authorization: `Bearer ${unitHeadToken}` }
    });
    assert.equal(res.status, 403, 'Status 403 for Unit Head');
    const json = await res.json();
    assert.equal(json.success, false);
    assert.ok(json.message.includes('permission'), 'Denial message mentions permission');
  });

  // ================================================================
  // 5. Employee (read_write) gets 403 on user list
  // ================================================================
  await t.test('5. Employee RW is denied access to user list (403)', async () => {
    const res = await fetch(`${API_BASE}/users`, {
      headers: { Authorization: `Bearer ${employeeRwToken}` }
    });
    assert.equal(res.status, 403, 'Status 403 for Employee RW');
    const json = await res.json();
    assert.equal(json.success, false);
  });

  // ================================================================
  // 6. Employee (read_only) gets 403 on user list
  // ================================================================
  await t.test('6. Employee RO is denied access to user list (403)', async () => {
    const res = await fetch(`${API_BASE}/users`, {
      headers: { Authorization: `Bearer ${employeeRoToken}` }
    });
    assert.equal(res.status, 403);
  });

  // ================================================================
  // 7. Employee (no_permission) gets 403 on user list
  // ================================================================
  await t.test('7. Employee None is denied access to user list (403)', async () => {
    const res = await fetch(`${API_BASE}/users`, {
      headers: { Authorization: `Bearer ${employeeNoneToken}` }
    });
    assert.equal(res.status, 403);
  });

  // ================================================================
  // 8. Disposal Only employee gets 403 on user list
  // ================================================================
  await t.test('8. Disposal Only employee is denied access to user list (403)', async () => {
    const res = await fetch(`${API_BASE}/users`, {
      headers: { Authorization: `Bearer ${disposalOnlyToken}` }
    });
    assert.equal(res.status, 403);
  });

  // ================================================================
  // 9. Unauthenticated request gets 401 on user list
  // ================================================================
  await t.test('9. Unauthenticated request gets 401 on user list', async () => {
    const res = await fetch(`${API_BASE}/users`);
    assert.equal(res.status, 401, 'Status 401 for unauthenticated');
  });

  // ================================================================
  // 10. Super Admin CAN read permissions matrix
  // ================================================================
  await t.test('10. Super Admin can read permissions matrix (GET /api/auth/permissions/matrix)', async () => {
    const res = await fetch(`${API_BASE}/auth/permissions/matrix`, {
      headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.matrix, 'Returns matrix object');
  });

  // ================================================================
  // 11. Local Admin CAN read permissions matrix
  // ================================================================
  await t.test('11. Local Admin can read permissions matrix', async () => {
    const res = await fetch(`${API_BASE}/auth/permissions/matrix`, {
      headers: { Authorization: `Bearer ${localAdminToken}` }
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.matrix);
  });

  // ================================================================
  // 12. Super Admin CAN save permissions matrix
  // ================================================================
  await t.test('12. Super Admin can save permissions matrix (PUT /api/auth/permissions/matrix)', async () => {
    const res = await fetch(`${API_BASE}/auth/permissions/matrix`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`
      },
      body: JSON.stringify({
        employee: {
          view_inventory: true,
          add_inventory: true,
          update_inventory: true,
          delete_inventory: false,
          view_reports: true
        }
      })
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
  });

  // ================================================================
  // 13. Local Admin CAN save permissions matrix
  // ================================================================
  await t.test('13. Local Admin can save permissions matrix', async () => {
    const res = await fetch(`${API_BASE}/auth/permissions/matrix`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localAdminToken}`
      },
      body: JSON.stringify({
        employee: {
          view_inventory: true,
          add_inventory: true,
          update_inventory: true,
          delete_inventory: false,
          view_reports: true
        }
      })
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
  });

  // ================================================================
  // 14. Unit Head gets 403 on permissions matrix GET
  // ================================================================
  await t.test('14. Unit Head is denied access to permissions matrix (403)', async () => {
    const res = await fetch(`${API_BASE}/auth/permissions/matrix`, {
      headers: { Authorization: `Bearer ${unitHeadToken}` }
    });
    assert.equal(res.status, 403);
    const json = await res.json();
    assert.equal(json.success, false);
    assert.ok(json.message.includes('permission'));
  });

  // ================================================================
  // 15. Employee RW gets 403 on permissions matrix GET
  // ================================================================
  await t.test('15. Employee RW is denied access to permissions matrix (403)', async () => {
    const res = await fetch(`${API_BASE}/auth/permissions/matrix`, {
      headers: { Authorization: `Bearer ${employeeRwToken}` }
    });
    assert.equal(res.status, 403);
  });

  // ================================================================
  // 16. Employee RW, RO, and None get 403 on permissions matrix GET/PUT/POST
  // ================================================================
  await t.test('16. Employee tiers are denied GET/PUT/POST on permissions matrix (403)', async () => {
    for (const [label, tok] of [
      ['Employee RW', employeeRwToken],
      ['Employee RO', employeeRoToken],
      ['Employee None', employeeNoneToken]
    ]) {
      const getRes = await fetch(`${API_BASE}/auth/permissions/matrix`, {
        headers: { Authorization: `Bearer ${tok}` }
      });
      assert.equal(getRes.status, 403, `${label} gets 403 on GET matrix`);

      const putRes = await fetch(`${API_BASE}/auth/permissions/matrix`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tok}`
        },
        body: JSON.stringify({
          employee: { view_inventory: true, manage_permissions: true }
        })
      });
      assert.equal(putRes.status, 403, `${label} gets 403 on PUT matrix`);

      const postRes = await fetch(`${API_BASE}/auth/permissions/matrix`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tok}`
        },
        body: JSON.stringify({
          employee: { view_inventory: true, manage_permissions: true }
        })
      });
      assert.equal(postRes.status, 403, `${label} gets 403 on POST matrix`);
    }
  });

  // ================================================================
  // 17. Disposal Only gets 403 on permissions matrix
  // ================================================================
  await t.test('17. Disposal Only is denied access to permissions matrix (403)', async () => {
    const res = await fetch(`${API_BASE}/auth/permissions/matrix`, {
      headers: { Authorization: `Bearer ${disposalOnlyToken}` }
    });
    assert.equal(res.status, 403);
  });

  // ================================================================
  // 18. Unauthenticated gets 401 on permissions matrix
  // ================================================================
  await t.test('18. Unauthenticated gets 401 on permissions matrix', async () => {
    const res = await fetch(`${API_BASE}/auth/permissions/matrix`);
    assert.equal(res.status, 401);
  });

  // ================================================================
  // 19. Employees still receive their own permissions via /auth/me
  // ================================================================
  await t.test('19. Employee RW receives own permissions via /auth/me', async () => {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${employeeRwToken}` }
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.data?.user?.permissions, 'User object has permissions');
    assert.equal(typeof json.data.user.permissions.view_inventory, 'boolean', 'Has view_inventory flag');
    assert.equal(typeof json.data.user.permissions.add_inventory, 'boolean', 'Has add_inventory flag');
    assert.equal(json.data.user.permissions.manage_permissions, false, 'manage_permissions is false for employee');
  });

  // ================================================================
  // 20. Employees receive permissions via /auth/my-permissions
  // ================================================================
  await t.test('20. Employee RW receives own permissions via /auth/my-permissions', async () => {
    const res = await fetch(`${API_BASE}/auth/my-permissions`, {
      headers: { Authorization: `Bearer ${employeeRwToken}` }
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.permissions || json.data, 'Has permissions data');
    const perms = json.permissions || json.data;
    assert.equal(typeof perms.view_inventory, 'boolean');
    assert.equal(perms.manage_permissions, false, 'manage_permissions is always false for employees');
  });

  // ================================================================
  // 21. Unit Head receives own permissions via /auth/my-permissions
  // ================================================================
  await t.test('21. Unit Head receives own permissions via /auth/my-permissions', async () => {
    const res = await fetch(`${API_BASE}/auth/my-permissions`, {
      headers: { Authorization: `Bearer ${unitHeadToken}` }
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    const perms = json.permissions || json.data;
    assert.equal(perms.manage_permissions, false, 'Unit Head manage_permissions is false');
    assert.equal(perms.view_inventory, true, 'Unit Head can view inventory');
  });

  // ================================================================
  // 22. Disposal Only receives own permissions via /auth/me
  // ================================================================
  await t.test('22. Disposal Only receives own permissions via /auth/me', async () => {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${disposalOnlyToken}` }
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.data?.user?.permissions);
    assert.equal(json.data.user.permissions.view_inventory, false, 'Disposal only has no view_inventory');
    assert.equal(json.data.user.permissions.manage_permissions, false, 'Disposal only has no manage_permissions');
  });

  // ================================================================
  // 23. manage_permissions is forced false even if set via matrix
  // ================================================================
  await t.test('23. manage_permissions is forced false in matrix save even if admin tries to set it true', async () => {
    // Save matrix with manage_permissions=true for employee
    const saveRes = await fetch(`${API_BASE}/auth/permissions/matrix`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`
      },
      body: JSON.stringify({
        employee: {
          view_inventory: true,
          add_inventory: true,
          update_inventory: true,
          delete_inventory: false,
          view_reports: true,
          manage_permissions: true  // attempt to grant
        }
      })
    });
    assert.equal(saveRes.status, 200);

    // Read back the matrix
    const readRes = await fetch(`${API_BASE}/auth/permissions/matrix`, {
      headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    const readJson = await readRes.json();
    assert.equal(readJson.matrix.employee.manage_permissions, false,
      'manage_permissions is forced false in the saved matrix');
  });

  // ================================================================
  // 24. Denied attempts are logged in audit log
  // ================================================================
  await t.test('24. Denied user management attempts are written to audit log', async () => {
    // Clear any existing ACCESS_DENIED logs
    await AuditLog.deleteMany({ action: 'ACCESS_DENIED' });

    // Unit Head tries to access user list -> should be denied and audited
    await fetch(`${API_BASE}/users`, {
      headers: { Authorization: `Bearer ${unitHeadToken}` }
    });

    // Employee RW tries to access user list -> should be denied and audited
    await fetch(`${API_BASE}/users`, {
      headers: { Authorization: `Bearer ${employeeRwToken}` }
    });

    // Employee RW tries to access permissions matrix -> should be denied and audited
    await fetch(`${API_BASE}/auth/permissions/matrix`, {
      headers: { Authorization: `Bearer ${employeeRwToken}` }
    });

    // Allow time for async audit writes
    await new Promise(r => setTimeout(r, 300));

    const deniedLogs = await AuditLog.find({ action: 'ACCESS_DENIED' }).lean();
    assert.ok(deniedLogs.length >= 3,
      `Expected at least 3 ACCESS_DENIED audit entries, found ${deniedLogs.length}`);

    // Verify the user management denial has correct module
    const userDeniedLog = deniedLogs.find(l => l.module === 'Users');
    assert.ok(userDeniedLog, 'At least one ACCESS_DENIED log has module "Users"');
    assert.equal(userDeniedLog.status, 'failed', 'Denied log status is "failed"');

    // Verify the settings/permissions matrix denial has correct module
    const settingsDeniedLog = deniedLogs.find(l => l.module === 'Settings');
    assert.ok(settingsDeniedLog, 'At least one ACCESS_DENIED log has module "Settings"');
  });

  // ================================================================
  // 25. Non-admin roles get 403 on user CRUD operations
  // ================================================================
  await t.test('25. Non-admin roles get 403 on user create (POST /api/users)', async () => {
    const body = JSON.stringify({
      username: 'shouldfail',
      full_name: 'Should Not Be Created',
      email: 'shouldfail@edl.lk',
      role: 'employee',
      permission_level: 'read_write',
      password: 'test12345',
      unit_id: '11111111-1111-1111-1111-111111111145'
    });

    // Unit Head
    const uhRes = await fetch(`${API_BASE}/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${unitHeadToken}` },
      body
    });
    assert.equal(uhRes.status, 403, 'Unit Head gets 403 on create user');

    // Employee RW
    const rwRes = await fetch(`${API_BASE}/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${employeeRwToken}` },
      body
    });
    assert.equal(rwRes.status, 403, 'Employee RW gets 403 on create user');
  });

  // ================================================================
  // 26. Non-admin roles get 403 on user update and delete
  // ================================================================
  await t.test('26. Non-admin roles get 403 on user update and delete', async () => {
    const targetId = '00000000-0000-0000-0000-000000000004'; // employeerw

    // Unit Head tries update
    const uhUpdate = await fetch(`${API_BASE}/users/${targetId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${unitHeadToken}` },
      body: JSON.stringify({ full_name: 'Hacked Name' })
    });
    assert.equal(uhUpdate.status, 403);

    // Employee RW tries delete
    const rwDelete = await fetch(`${API_BASE}/users/${targetId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${employeeRwToken}` }
    });
    assert.equal(rwDelete.status, 403);

    // Employee RW tries status toggle
    const rwToggle = await fetch(`${API_BASE}/users/${targetId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${employeeRwToken}` }
    });
    assert.equal(rwToggle.status, 403);
  });

  // ================================================================
  // 27. Server role helpers return correct values
  // ================================================================
  await t.test('27. Server roleHelpers canViewUserManagement and canManageRolePermissions', async () => {
    const { canViewUserManagement, canManageRolePermissions } = require('../src/utils/roleHelpers');

    assert.equal(canViewUserManagement({ role: 'super_admin' }), true);
    assert.equal(canViewUserManagement({ role: 'local_admin' }), true);
    assert.equal(canViewUserManagement({ role: 'unit_head' }), false);
    assert.equal(canViewUserManagement({ role: 'employee' }), false);
    assert.equal(canViewUserManagement({ role: 'ce_com' }), false);
    assert.equal(canViewUserManagement(null), false);
    assert.equal(canViewUserManagement({}), false);

    assert.equal(canManageRolePermissions({ role: 'super_admin' }), true);
    assert.equal(canManageRolePermissions({ role: 'local_admin' }), true);
    assert.equal(canManageRolePermissions({ role: 'unit_head' }), false);
    assert.equal(canManageRolePermissions({ role: 'employee' }), false);
    assert.equal(canManageRolePermissions(null), false);
  });
});
