const express = require('express');
const router = express.Router();
const HeavyComputationController = require('../controllers/HeavyComputationController');

router.get('/heavy-task-blocking', HeavyComputationController.blockingTask);
router.get('/heavy-task-worker', HeavyComputationController.workerTask);
router.get('/backup-db', HeavyComputationController.backupDb);

module.exports = router;
