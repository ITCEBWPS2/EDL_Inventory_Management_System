import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientRoot = path.resolve(__dirname, '..');

test('Super Admin Unit Management Client Tests', async (t) => {
  const userMgmtPath = path.join(clientRoot, 'src', 'pages', 'UserManagementPage.jsx');
  const userMgmtSrc = fs.readFileSync(userMgmtPath, 'utf8');

  const settingsPath = path.join(clientRoot, 'src', 'pages', 'SettingsPage.jsx');
  const settingsSrc = fs.readFileSync(settingsPath, 'utf8');

  await t.test('1. Add/Edit Staff Account Form: Unit section is optional and displays information box for Super Admin', () => {
    // 1a. Asterisk removal for Super Admin
    assert.match(
      userMgmtSrc,
      /Assigned Organizational Unit\s*\{formData\.role === 'super_admin'\s*\?\s*null\s*:/,
      'Unit label must omit red asterisk when formData.role is super_admin'
    );

    // 1b. Short information box text
    assert.match(
      userMgmtSrc,
      /Super Admin has access to all units\.\s*No unit assignment is needed\./,
      'Must display the exact information box text for Super Admin'
    );

    // 1c. Unit tree and selection feedback are hidden when role is super_admin
    assert.match(
      userMgmtSrc,
      /formData\.role === 'super_admin'\s*\?\s*\([\s\S]*?Super Admin has access to all units[\s\S]*?\)\s*:\s*\(/,
      'Must render info box for super_admin and tree/picker only in the alternative branch'
    );

    // 1d. Role description text under role select is preserved
    assert.match(
      userMgmtSrc,
      /formData\.role === 'super_admin' &&\s*'Super Admin: System-wide access, can manage item category types, categories, and all unit inventories\.'/,
      'Role description under role select must remain intact'
    );
  });

  await t.test('2. Form validation and payload construction: Super Admin unit requirement is skipped and stripped', () => {
    // 2a. Validation in handleSave
    assert.match(
      userMgmtSrc,
      /const isSuperAdmin = formData\.role === 'super_admin';/,
      'isSuperAdmin flag must be defined in handleSave'
    );
    assert.match(
      userMgmtSrc,
      /if\s*\(!formData\.unit_id && !isDisposalOnly && !isSuperAdmin\)/,
      'Unit requirement validation must skip super_admin'
    );

    // 2b. Payload: unit_id is null and unit_ids is empty array for Super Admin
    assert.match(
      userMgmtSrc,
      /unit_id:\s*isSuperAdmin\s*\?\s*null\s*:\s*\(formData\.unit_id \|\| null\)/,
      'payload unit_id must be null for Super Admin'
    );
    assert.match(
      userMgmtSrc,
      /unit_ids:\s*isSuperAdmin\s*\?\s*\[\]\s*:\s*\(formData\.unit_id \? \[formData\.unit_id\] : \[\]\)/,
      'payload unit_ids must be empty array for Super Admin'
    );

    // 2c. handleOpenEdit initializes unit_id to empty string for Super Admin
    assert.match(
      userMgmtSrc,
      /const currentUnitId = user\.role === 'super_admin'\s*\?\s*''\s*:/,
      'Editing a Super Admin must initialize form unit_id to empty'
    );
  });

  await t.test('3. Staff & Roles table display: Super Admin row renders "All Units" badge with Globe icon', () => {
    // 3a. Table column render for Assigned Unit
    assert.match(
      userMgmtSrc,
      /row\.role === 'super_admin'\s*\?\s*\([\s\S]*?All Units[\s\S]*?\)\s*:\s*row\.units/,
      'Assigned Unit column must render "All Units" badge for super_admin'
    );

    // 3b. Globe icon used for Super Admin badge
    assert.match(
      userMgmtSrc,
      /<Globe className="w-3\.5 h-3\.5 text-maroon shrink-0" \/>/,
      'Must use Globe icon in "All Units" badge'
    );

    // 3c. Other roles with unit display unit_name and unit_code chip
    assert.match(
      userMgmtSrc,
      /row\.units\[0\]\.unit_name/,
      'Other roles must show unit name'
    );
    assert.match(
      userMgmtSrc,
      /row\.units\[0\]\.unit_code/,
      'Other roles must show unit code'
    );

    // 3d. Users without units display "None assigned" in grey italic
    assert.match(
      userMgmtSrc,
      /<span className="text-\[10px\] text-slate italic">None assigned<\/span>/,
      'Unassigned users must display "None assigned"'
    );
  });

  await t.test('4. Staff CSV Export: Assigned Unit is "All Units" for Super Admin', () => {
    assert.match(
      userMgmtSrc,
      /'Assigned Unit':\s*u\.role === 'super_admin'\s*\?\s*'All Units'\s*:/,
      'CSV export must set Assigned Unit to "All Units" for super_admin'
    );
  });

  await t.test('5. Settings Page: Assigned Operational Units displays "All Units" for Super Admin', () => {
    assert.match(
      settingsSrc,
      /user\?\.role === 'super_admin'\s*\?\s*\([\s\S]*?All Units[\s\S]*?\)\s*:\s*user\?\.units/,
      'Settings page must display "All Units" for super_admin'
    );
    assert.match(
      settingsSrc,
      /None assigned/,
      'Settings page must display "None assigned" when no units are assigned'
    );
  });
});
