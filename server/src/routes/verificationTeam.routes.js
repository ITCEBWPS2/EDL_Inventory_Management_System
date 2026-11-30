const express = require('express');
const router = express.Router();
const verificationTeamController = require('../controllers/verificationTeamController');
const requireAuth = require('../middleware/requireAuth');
const { requireVerificationTeamsAccess } = require('../middleware/canManageVerificationTeams');

// Verification Teams routes are strictly protected: Super Admin and CE (Com) only
router.use(requireAuth);
router.use(requireVerificationTeamsAccess);

router.get('/locations', verificationTeamController.getLocations);
router.get('/', verificationTeamController.getTeams);
router.post('/', verificationTeamController.saveTeam);
router.delete('/:unitId', verificationTeamController.deleteTeam);

module.exports = router;
