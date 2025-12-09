const express = require('express');
const router = express.Router();

// 引入 Service
const { getCashflowStats } = require('../../services/cashflowDashboard');

// 引入 date-fns
const { 
  startOfWeek, endOfWeek, 
  startOfMonth, endOfMonth, 
  startOfYear, endOfYear, 
  format 
} = require('date-fns');

/**
 * Controller 函数
 * @param {import('express').Request} req 
 * @param {import('express').Response} res 
 */
const getCashflowAnalytics = async (req, res) => {
  try {
    // 1. 获取参数 (Express 中使用 req.query)
    const { orgId, period, date } = req.query;

    if (!orgId) {
      return res.status(400).json({ error: '缺少 orgId 参数' });
    }

    const periodType = period || 'month'; // 默认看月
    
    // 确定基准日期 (默认是今天)
    const referenceDate = date ? new Date(date) : new Date();

    // 2. 核心逻辑：计算 start 和 end
    let startDate;
    let endDate;

    switch (periodType) {
      case 'week':
        // 设置 weekStartsOn: 1 代表周一为一周的开始
        startDate = startOfWeek(referenceDate, { weekStartsOn: 1 });
        endDate = endOfWeek(referenceDate, { weekStartsOn: 1 });
        break;
      case 'year':
        startDate = startOfYear(referenceDate);
        endDate = endOfYear(referenceDate);
        break;
      case 'month':
      default:
        startDate = startOfMonth(referenceDate);
        endDate = endOfMonth(referenceDate);
        break;
    }

    // 3. 调用 Service (传入计算好的日期)
    // format转成 'YYYY-MM-DD' 格式给 SQL 用
    const data = await getCashflowStats({
      p_org_id: orgId,
      p_period_type: periodType,
      p_start_date: format(startDate, 'yyyy-MM-dd'),
      p_end_date: format(endDate, 'yyyy-MM-dd')
    });

    // 4. 返回结果
    return res.status(200).json({
      meta: {
        range: { start: startDate, end: endDate },
        type: periodType
      },
      data
    });

  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: '服务器内部错误' });
  }
};

// 挂载路由
router.get('/', getCashflowAnalytics);

// 导出路由
module.exports = router;