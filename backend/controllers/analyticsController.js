// controllers/analyticsController.js
const { getCashflowStats } = require('../services/cashflowDashboard');

const getCashflowAnalytics = async (req, res, next) => {
  try {
    const { orgId } = req.auth; 

    const { period } = req.query; // 前端传 ?period=week

    const timeframe = period || 'month';

    // 校验 period 是否合法
    if (!['week', 'month', 'year'].includes(timeframe)) {
      return res.status(400).json({ 
        error: 'Invalid period parameter. Use week, month, or year.' 
      });
    }

    // 调用 Service
    const data = await getCashflowStats({
      org_id: orgId,      // 此时 orgId 绝对安全，因为是后端认证过的
      timeframe: timeframe
    });

    return res.status(200).json({
      success: true,
      meta: {
        orgId, // 可以返回去给前端确认，但不用前端传
        period: timeframe,
        generatedAt: new Date().toISOString()
      },
      data: data 
    });

  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCashflowAnalytics
};