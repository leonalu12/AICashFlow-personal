const express = require('express');
const router = express.Router();


const analyticsController = require('../../controllers/analyticsController');
const { getCashflowInsightHandler, getCashflowInsightPromptHandler } = require('../../controllers/cashflowInsightController');

// GET /api/analytics/cashflow?period=week
router.get('/', analyticsController.getCashflowAnalytics);

// GET /api/analytics/cashflow/insight/prompt?period=month (dev/debug only)
router.get('/insight/prompt', getCashflowInsightPromptHandler);

// GET /api/analytics/cashflow/insight?period=month
router.get('/insight', getCashflowInsightHandler);

module.exports = router;

