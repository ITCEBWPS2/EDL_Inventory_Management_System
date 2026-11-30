/**
 * clear-superadmin-units.js
 *
 * Idempotent data repair script to remove user_units assignments from Super Admin accounts.
 * Super Admins possess system-wide access to all units and should have zero unit assignments.
 *
 * SAFETY RULES:
 * 1. Abort unless connected database name is strictly "edl_ims" (or test db during automated testing).
 * 2. Never touch "bus-booking" or any other database.
 * 3. Dry run by default: inspects Super Admin accounts and reports any unit assignments without modifying them.
 * 4. Only applies changes when explicit --confirm flag is provided.
 *
 * Usage:
 *   DRY RUN:
 *     node src/scripts/clear-superadmin-units.js
 *     OR npm run fix:superadmin-units
 *
 *   APPLY CHANGES:
 *     node src/scripts/clear-superadmin-units.js --confirm
 *     (Note: In PowerShell, use the direct node command above as 'npm run ... -- --confirm' does not forward flags properly)
 */

const mongoose = require('mongoose');
const env = require('../config/env');
const { Profile, UserUnit, Unit } = require('../models');

async function clearSuperAdminUnits(options = {}) {
  const isConfirm = options.confirm !== undefined ? options.confirm : process.argv.includes('--confirm');
  const customConnection = options.connection;

  let conn = customConnection;
  let shouldDisconnect = false;

  if (!conn) {
    if (mongoose.connection && mongoose.connection.readyState === 1) {
      conn = mongoose.connection;
    } else {
      const mongoUri = env.MONGODB_URI || 'mongodb://localhost:27017/edl_ims';
      await mongoose.connect(mongoUri);
      conn = mongoose.connection;
      shouldDisconnect = true;
    }
  }

  const dbName = conn.db ? conn.db.databaseName : conn.name;
  console.log(`[INFO] Connected to MongoDB database: '${dbName}'`);

  // STRICT SAFETY ENFORCEMENT: abort unless connected database name is "edl_ims"
  const isAllowedTestDb = options.allowTestDb && (dbName.startsWith('mongo-mem-') || dbName.includes('test'));
  if (dbName !== 'edl_ims' && !isAllowedTestDb) {
    console.error(`\n[CRITICAL ERROR] Target database is '${dbName}', NOT 'edl_ims'.`);
    console.error(`[ABORT] Aborting immediately to prevent touching unintended databases (e.g. 'bus-booking').\n`);
    if (shouldDisconnect) await mongoose.disconnect();
    if (options.throwOnError) {
      throw new Error(`Aborted: Database '${dbName}' is not 'edl_ims'`);
    }
    process.exit(1);
  }

  console.log(`[INFO] Mode: ${isConfirm ? 'CONFIRMED (APPLYING CHANGES)' : 'DRY RUN (NO CHANGES WILL BE MADE)'}`);

  // Find all Super Admin profiles
  const superAdmins = await Profile.find({ role: 'super_admin' }).lean();
  console.log(`[INFO] Found ${superAdmins.length} Super Admin profile(s) in system.`);

  const superAdminIds = superAdmins.map(sa => sa.id);
  const assignments = await UserUnit.find({ user_id: { $in: superAdminIds } }).lean();

  if (assignments.length === 0) {
    console.log(`\n[SUCCESS] No Super Admin accounts have user_units assignments. Database is clean.`);
    if (shouldDisconnect) await mongoose.disconnect();
    return { superAdminsWithUnits: [], totalAssignments: 0, deletedCount: 0 };
  }

  // Load units for descriptive logging
  const assignedUnitIds = [...new Set(assignments.map(a => a.unit_id))];
  const units = await Unit.find({ id: { $in: assignedUnitIds } }).lean();
  const unitMap = new Map(units.map(u => [u.id, u]));

  const bySuperAdmin = new Map();
  for (const assignment of assignments) {
    if (!bySuperAdmin.has(assignment.user_id)) {
      bySuperAdmin.set(assignment.user_id, []);
    }
    bySuperAdmin.get(assignment.user_id).push(assignment);
  }

  const superAdminsWithUnits = [];
  console.log(`\n================================================================`);
  console.log(`[REPORT] Super Admin Account(s) with user_units assignments:`);
  console.log(`================================================================`);

  for (const sa of superAdmins) {
    const userAssignments = bySuperAdmin.get(sa.id);
    if (!userAssignments || userAssignments.length === 0) continue;

    const unitDetails = userAssignments.map(a => {
      const u = unitMap.get(a.unit_id);
      return u ? `${u.unit_name} (${u.unit_code})` : `Unknown Unit (${a.unit_id})`;
    });

    superAdminsWithUnits.push({
      id: sa.id,
      username: sa.username,
      full_name: sa.full_name,
      assignedUnits: unitDetails,
      assignmentCount: userAssignments.length
    });

    console.log(`- Username: '${sa.username}' | Name: '${sa.full_name}' | ID: ${sa.id}`);
    console.log(`  Assigned Unit(s) [${userAssignments.length}]: ${unitDetails.join(', ')}`);
  }

  console.log(`================================================================`);

  let deletedCount = 0;
  if (isConfirm) {
    const affectedIds = superAdminsWithUnits.map(sa => sa.id);
    const deleteResult = await UserUnit.deleteMany({ user_id: { $in: affectedIds } });
    deletedCount = deleteResult.deletedCount;
    console.log(`\n[CONFIRMED] Successfully removed ${deletedCount} user_units assignment(s) for ${affectedIds.length} Super Admin(s).`);
    console.log(`[SUCCESS] Super Admin accounts now have 0 assigned units.`);
  } else {
    console.log(`\n[DRY RUN] ${superAdminsWithUnits.length} Super Admin(s) have ${assignments.length} user_units assignment(s).`);
    console.log(`[DRY RUN] No database changes were made.`);
    console.log(`[INSTRUCTION] To delete these invalid user_units records, run:`);
    console.log(`              node src/scripts/clear-superadmin-units.js --confirm\n`);
  }

  if (shouldDisconnect) await mongoose.disconnect();
  return {
    superAdminsWithUnits,
    totalAssignments: assignments.length,
    deletedCount
  };
}

// Execute directly if run via CLI
if (require.main === module) {
  clearSuperAdminUnits().catch(err => {
    console.error(`\n[FATAL ERROR]`, err);
    process.exit(1);
  });
}

module.exports = { clearSuperAdminUnits };
