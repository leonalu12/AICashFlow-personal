const express = require('express');
const router = express.Router();


const analyticsController = require('../../controllers/analyticsController');

// GET /api/analytics/cashflow?period=week
router.get('/', analyticsController.getCashflowAnalytics);

module.exports = router;

