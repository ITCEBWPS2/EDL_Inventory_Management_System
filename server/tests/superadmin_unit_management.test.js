const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/server');
const db = require('../src/services/db');
const { Profile, UserUnit, AuditLog } = require('../src/models');
const { setupTestDb, teardownTestDb } = require('./testHelper');
const { clearSuperAdminUnits } = require('../src/scripts/clear-superadmin-units');

let server = null;
let API_BASE = 'http://localhost:5000/api';

const request = (path, method = 'GET', body = null, token = null) => {
  return new Promise((resolve, reject) => {
    const url = new URL(API_BASE + path);
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const req = http.request(url, {
      method,
      headers
    }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch (e) { json = data; }
        resolve({ status: res.statusCode, body: json });
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
};

test('Super Admin Unit Management & Scoping Test Suite', async (t) => {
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

  // Login as initial super admin
  const saLogin = await request('/auth/login', 'POST', {
    username: 'sadmin@edl.lk',
    password: 'sadmin123'
  });
  assert.equal(saLogin.status, 200);
  const saToken = saLogin.body.data.token;
  const initialSaId = saLogin.body.data.user.id;

  const validUnits = await db.getUnits();
  const operationalUnit = validUnits.find(u => u.unit_type !== 'area');
  assert.ok(operationalUnit, 'Operational unit must exist in seed');

  await t.test('1. Creating a Super Admin without a unit succeeds with empty unit assignments', async () => {
    const res = await request('/users', 'POST', {
      username: 'new_superadmin',
      full_name: 'New Super Admin',
      email: 'new_sadmin@edl.lk',
      role: 'super_admin',
      password: 'Password123!'
    }, saToken);

    assert.equal(res.status, 201, `Expected 201 Created but got ${res.status}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.role, 'super_admin');
    assert.deepEqual(res.body.data.units, []);

    // Verify DB user_units table has no records for this new super admin
    const userUnits = await UserUnit.find({ user_id: res.body.data.id });
    assert.equal(userUnits.length, 0, 'Super admin must not have user_units records');
  });

  await t.test('2. Creating a Super Admin with unit_id passed ignores the unit and clears assignments', async () => {
    const res = await request('/users', 'POST', {
      username: 'ignored_unit_sadmin',
      full_name: 'Ignored Unit Admin',
      email: 'ignored_unit_sadmin@edl.lk',
      role: 'super_admin',
      unit_id: operationalUnit.id,
      password: 'Password123!'
    }, saToken);

    assert.equal(res.status, 201);
    assert.deepEqual(res.body.data.units, []);

    const userUnits = await UserUnit.find({ user_id: res.body.data.id });
    assert.equal(userUnits.length, 0);
  });

  await t.test('3. Updating an existing Super Admin with mistaken unit assignment clears user_units', async () => {
    // Manually inject a mistaken unit assignment into user_units for the initial super admin
    await UserUnit.create({
      id: 'mistake-unit-assignment-001',
      user_id: initialSaId,
      unit_id: operationalUnit.id
    });

    const preAssignments = await UserUnit.find({ user_id: initialSaId });
    assert.equal(preAssignments.length, 1, 'Pre-condition: 1 assignment exists');

    // Update the super admin profile (e.g. updating contact_info)
    const updateRes = await request(`/users/${initialSaId}`, 'PUT', {
      contact_info: '+94 77 1234567'
    }, saToken);

    assert.equal(updateRes.status, 200);
    assert.deepEqual(updateRes.body.data.units, []);

    // Verify mistaken assignment was removed
    const postAssignments = await UserUnit.find({ user_id: initialSaId });
    assert.equal(postAssignments.length, 0, 'Mistaken unit assignment must be cleared on save');
  });

  await t.test('4. Editing only the email of a Super Admin works and records email-only audit log', async () => {
    const newEmail = 'updated_superadmin_email@edl.lk';
    const res = await request(`/users/${initialSaId}`, 'PUT', {
      email: newEmail
    }, saToken);

    assert.equal(res.status, 200);
    assert.equal(res.body.data.email, newEmail);

    // Verify duplicate email check still works
    const dupRes = await request(`/users/${initialSaId}`, 'PUT', {
      email: 'new_sadmin@edl.lk' // already belongs to new_superadmin
    }, saToken);
    assert.equal(dupRes.status, 400);
    assert.match(dupRes.body.message, /already in use/i);

    // Verify invalid email check
    const invalidRes = await request(`/users/${initialSaId}`, 'PUT', {
      email: 'invalid-email-string'
    }, saToken);
    assert.equal(invalidRes.status, 400);

    // Inspect AuditLog for the successful update
    const logEntry = await AuditLog.findOne({
      entity_id: initialSaId,
      action: 'UPDATE'
    }).sort({ created_at: -1 }).lean();

    assert.ok(logEntry, 'Audit log entry must exist for user update');
    assert.ok(logEntry.changes, 'Changes object must exist');
    assert.equal(logEntry.changes.after?.email, newEmail, 'email field must be recorded in changes.after');
    // Ensure only email changed in before and after diffs
    assert.deepEqual(Object.keys(logEntry.changes.after), ['email'], 'Only email should be in changed fields');
  });

  await t.test('5. Non-super_admin roles still require a unit assignment (except disposal_only)', async () => {
    // 5a. Local Admin without unit -> rejected 400
    const laRes = await request('/users', 'POST', {
      username: 'la_no_unit',
      full_name: 'Local Admin No Unit',
      email: 'la_nounit@edl.lk',
      role: 'local_admin',
      password: 'Password123!'
    }, saToken);
    assert.equal(laRes.status, 400);
    assert.match(laRes.body.message, /exactly one unit/i);

    // 5b. Unit Head without unit -> rejected 400
    const uhRes = await request('/users', 'POST', {
      username: 'uh_no_unit',
      full_name: 'Unit Head No Unit',
      email: 'uh_nounit@edl.lk',
      role: 'unit_head',
      password: 'Password123!'
    }, saToken);
    assert.equal(uhRes.status, 400);
    assert.match(uhRes.body.message, /exactly one unit/i);

    // 5c. Employee read_write without unit -> rejected 400
    const empRwRes = await request('/users', 'POST', {
      username: 'emp_rw_no_unit',
      full_name: 'Employee RW No Unit',
      email: 'emp_rw_nounit@edl.lk',
      role: 'employee',
      permission_level: 'read_write',
      password: 'Password123!'
    }, saToken);
    assert.equal(empRwRes.status, 400);
    assert.match(empRwRes.body.message, /exactly one unit/i);

    // 5d. Employee read_only without unit -> rejected 400
    const empRoRes = await request('/users', 'POST', {
      username: 'emp_ro_no_unit',
      full_name: 'Employee RO No Unit',
      email: 'emp_ro_nounit@edl.lk',
      role: 'employee',
      permission_level: 'read_only',
      password: 'Password123!'
    }, saToken);
    assert.equal(empRoRes.status, 400);
    assert.match(empRoRes.body.message, /exactly one unit/i);

    // 5e. Employee disposal_only without unit -> SUCCEEDS (unit is optional)
    const empDispRes = await request('/users', 'POST', {
      username: 'emp_disp_no_unit',
      full_name: 'Employee Disposal No Unit',
      email: 'emp_disp_nounit@edl.lk',
      role: 'employee',
      permission_level: 'disposal_only',
      password: 'Password123!'
    }, saToken);
    assert.equal(empDispRes.status, 201);
    assert.deepEqual(empDispRes.body.data.units, []);
  });

  await t.test('6. Switching Super Admin to another role without a unit is rejected', async () => {
    // Create a temporary super admin
    const createSa = await request('/users', 'POST', {
      username: 'temp_sa_role_switch',
      full_name: 'Temp SA',
      email: 'temp_sa_switch@edl.lk',
      role: 'super_admin',
      password: 'Password123!'
    }, saToken);
    assert.equal(createSa.status, 201);
    const tempSaId = createSa.body.data.id;

    // Try switching role to local_admin without providing unit_id
    const switchRes = await request(`/users/${tempSaId}`, 'PUT', {
      role: 'local_admin'
    }, saToken);
    assert.equal(switchRes.status, 400);
    assert.match(switchRes.body.message, /exactly one unit/i);

    // Switching with a valid unit succeeds
    const switchSuccess = await request(`/users/${tempSaId}`, 'PUT', {
      role: 'local_admin',
      unit_id: operationalUnit.id
    }, saToken);
    assert.equal(switchSuccess.status, 200);
    assert.equal(switchSuccess.body.data.role, 'local_admin');
    assert.equal(switchSuccess.body.data.units.length, 1);

    // Switching back to super_admin without unit clears the assignment
    const switchBack = await request(`/users/${tempSaId}`, 'PUT', {
      role: 'super_admin'
    }, saToken);
    assert.equal(switchBack.status, 200);
    assert.equal(switchBack.body.data.role, 'super_admin');
    assert.deepEqual(switchBack.body.data.units, []);

    const assignments = await UserUnit.find({ user_id: tempSaId });
    assert.equal(assignments.length, 0);
  });

  await t.test('7. Super Admin with zero unit assignments can log in and access system-wide endpoints', async () => {
    // Log in with new_superadmin
    const loginRes = await request('/auth/login', 'POST', {
      username: 'new_superadmin',
      password: 'Password123!'
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.data.user.role, 'super_admin');
    assert.deepEqual(loginRes.body.data.user.units, []);
    const token = loginRes.body.data.token;

    // Call /auth/me
    const meRes = await request('/auth/me', 'GET', null, token);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.role, 'super_admin');
    assert.deepEqual(meRes.body.data.user.units, []);

    // Call /dashboard
    const dashRes = await request('/dashboard', 'GET', null, token);
    assert.equal(dashRes.status, 200);

    // Call /units
    const unitsRes = await request('/units', 'GET', null, token);
    assert.equal(unitsRes.status, 200);
    assert.ok(Array.isArray(unitsRes.body.data));

    // Call unit-scoped inventory endpoint
    const invRes = await request(`/inventory?unit_id=${operationalUnit.id}`, 'GET', null, token);
    assert.equal(invRes.status, 200);

    // Call unit-scoped transactions endpoint
    const txRes = await request(`/transactions/received?unit_id=${operationalUnit.id}`, 'GET', null, token);
    assert.equal(txRes.status, 200);
  });

  await t.test('8. Data repair clearSuperAdminUnits script handles dry run and confirmed deletion with safety check', async () => {
    // 8a. Aborts if database name is not 'edl_ims'
    const fakeWrongConn = { db: { databaseName: 'bus-booking' } };
    await assert.rejects(
      async () => {
        await clearSuperAdminUnits({ connection: fakeWrongConn, throwOnError: true });
      },
      /Aborted: Database 'bus-booking' is not 'edl_ims'/
    );

    // 8b. Inject an invalid user_units record for a super_admin
    const saProfile = await Profile.findOne({ role: 'super_admin' }).lean();
    assert.ok(saProfile);
    await UserUnit.create({
      id: 'repair-test-unit-assignment',
      user_id: saProfile.id,
      unit_id: operationalUnit.id
    });

    // 8c. Dry run: finds the assignment, reports it, does NOT delete
    const dryRunResult = await clearSuperAdminUnits({
      confirm: false,
      allowTestDb: true
    });
    assert.equal(dryRunResult.totalAssignments >= 1, true);
    assert.equal(dryRunResult.deletedCount, 0);

    const checkStillExists = await UserUnit.findOne({ id: 'repair-test-unit-assignment' });
    assert.ok(checkStillExists, 'Dry run must not delete record');

    // 8d. Confirmed run: deletes the record
    const confirmResult = await clearSuperAdminUnits({
      confirm: true,
      allowTestDb: true
    });
    assert.equal(confirmResult.deletedCount >= 1, true);

    const checkDeleted = await UserUnit.findOne({ id: 'repair-test-unit-assignment' });
    assert.equal(checkDeleted, null, 'Confirmed run must delete invalid record');
  });
});
