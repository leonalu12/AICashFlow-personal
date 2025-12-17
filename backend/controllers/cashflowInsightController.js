const { getCashflowInsight } = require('../services/ai/cashflowInsight.service');

const getCashflowInsightHandler = async (req, res, next) => {
  try {
    const { orgId } = req.auth;
    const { period } = req.query;
    const timeframe = period || 'month';

    if (!['week', 'month', 'year'].includes(timeframe)) {
      return res.status(400).json({
        error: 'Invalid period parameter. Use week, month, or year.'
      });
    }

    const result = await getCashflowInsight({ orgId, timeframe });
    return res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCashflowInsightHandler
};

