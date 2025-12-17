const express = require('express');
const router = express.Router();


const analyticsController = require('../../controllers/analyticsController');
const { getCashflowInsightHandler } = require('../../controllers/cashflowInsightController');

// GET /api/analytics/cashflow?period=week
router.get('/', analyticsController.getCashflowAnalytics);

// GET /api/analytics/cashflow/insight?period=week
router.get('/insight', getCashflowInsightHandler);

module.exports = router;

