// controllers/analyticsController.js
const { getCashflowStats } = require('../services/cashflowDashboard');

const getCashflowAnalytics = async (req, res, next) => {
  try {
    //从中间件注入的 req.auth 拿到 orgId
    const { orgId } = req.auth; 

    const { period } = req.query; // 前端传 ?period=week

    // 映射参数名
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

    // 返回结果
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
    // 传给统一的错误处理中间件 (你 server.js 里配置过的 errorHandler)
    next(error);
  }
};

module.exports = {
  getCashflowAnalytics
};