const express = require('express');
const router = express.Router();

// 引入 Service
const { getCashflowStats } = require('../../services/cashflowDashboard');

/**
 * GET /api/analytics/cashflow
 * Query Params: 
 * - orgId (必填): 组织ID
 * - period (可选): 'week' | 'month' | 'year', 默认为 'month'
 * GET /api/analytics/cashflow?orgId=33922f31-6875-47cb-a1c6-dc30cd2a60e0&period=week
 */
const getCashflowAnalytics = async (req, res) => {
  try {
    // 1. 获取参数
    const { orgId, period } = req.query;

    // 2. 简单校验
    if (!orgId) {
      return res.status(400).json({ 
        error: 'Missing required parameter: orgId' 
      });
    }

    // 映射一下参数名 (前端叫 period, 后端 Service 叫 timeframe)
    const timeframe = period || 'month';

    // 校验 period 是否合法
    if (!['week', 'month', 'year'].includes(timeframe)) {
      return res.status(400).json({ 
        error: 'Invalid period parameter. Use week, month, or year.' 
      });
    }

    // 3. 调用 Service
    // 注意：这里不需要传 start_date/end_date，Service 内部会自动根据 timeframe 计算
    const data = await getCashflowStats({
      org_id: orgId,
      timeframe: timeframe
    });

    // 4. 返回结果
    // 结构保持干净，直接返回 data，或者包一层
    return res.status(200).json({
      success: true,
      meta: {
        orgId,
        period: timeframe,
        generatedAt: new Date().toISOString()
      },
      data: data // 这里面包含了 { chartData, summary }
    });

  } catch (error) {
    console.error('API Error:', error.message);
    
    // 区分一下错误类型，如果是我们自己抛出的业务错误
    if (error.message.includes('Invalid timeframe') || error.message.includes('Cannot fetch')) {
        return res.status(500).json({ error: error.message });
    }
    
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

// 挂载路由
router.get('/', getCashflowAnalytics);

// 导出路由
module.exports = router;