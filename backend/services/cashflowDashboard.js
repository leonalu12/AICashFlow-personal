const { supabase } = require("../config/supabase");
const dayjs = require('dayjs');
// 引入插件以支持 isoWeek (用于确定周一)
const isoWeek = require('dayjs/plugin/isoWeek');
dayjs.extend(isoWeek);

async function getCashflowStats({ org_id, timeframe }) {
  const now = dayjs();
  const todayStr = now.format('YYYY-MM-DD');

  // ==========================================
  // 1. 准备 [图表数据] 的参数 (Week/Month/Year)
  // ==========================================
  let chartStart, chartEnd, sqlPeriodType, dateFormat, unit, labelFormat;

  if (timeframe === 'week') {
    chartStart = now.startOf('isoWeek');
    chartEnd = now.endOf('isoWeek');
    sqlPeriodType = 'day';
    dateFormat = 'YYYY-MM-DD';
    unit = 'day';
    labelFormat = 'ddd'; 
  } else if (timeframe === 'month') {
    chartStart = now.startOf('month');
    chartEnd = now.endOf('month');
    sqlPeriodType = 'day';
    dateFormat = 'YYYY-MM-DD';
    unit = 'day';
    labelFormat = 'D'; 
  } else if (timeframe === 'year') {
    chartStart = now.startOf('year');
    chartEnd = now.endOf('year');
    sqlPeriodType = 'month';  // 年视图按月聚合
    dateFormat = 'YYYY-MM';
    unit = 'month';
    labelFormat = 'MMM';
  } else {
    throw new Error('Invalid timeframe');
  }

  // ==========================================
  // 2. 并行请求数据库 (Promise.all)
  // ==========================================
  const [chartResponse, todayResponse] = await Promise.all([
    // 请求 A: 图表的大范围数据
    supabase.rpc('get_periodic_cashflow_stats', {
      p_org_id: org_id,
      p_period_type: sqlPeriodType,
      p_start_date: chartStart.format('YYYY-MM-DD'),
      p_end_date: chartEnd.format('YYYY-MM-DD')
    }),

    // 请求 B: 仅仅请求“今天”的数据 (用于顶部KPI)
    supabase.rpc('get_periodic_cashflow_stats', {
      p_org_id: org_id,
      p_period_type: 'day',          // 强制按天
      p_start_date: todayStr,        // 开始是今天
      p_end_date: todayStr           // 结束也是今天
    })
  ]);

  if (chartResponse.error) throw new Error(`Chart RPC Error: ${chartResponse.error.message}`);
  if (todayResponse.error) throw new Error(`Today RPC Error: ${todayResponse.error.message}`);

  // ==========================================
  // 3. 处理 [图表数据] (骨架填充)
  // ==========================================
  const rawChartData = chartResponse.data || [];
  const dataMap = new Map();
  rawChartData.forEach(item => {
    // 格式化 key 以便匹配
    const key = dayjs(item.period_date).format(dateFormat);
    dataMap.set(key, item);
  });

  const filledChartData = [];
  let current = chartStart;

  while (current.isBefore(chartEnd) || current.isSame(chartEnd, unit)) {
    const key = current.format(dateFormat);
    const match = dataMap.get(key);

    filledChartData.push({
      date: key, 
      label: current.format(labelFormat), 
      inflow: match ? Number(match.inflow) : 0,
      outflow: match ? Number(match.outflow) : 0,
      net: match ? Number(match.net_flow) : 0
    });
    current = current.add(1, unit);
  }

  // ==========================================
  // 4. 处理 [今日 Summary]
  // ==========================================
  // 既然只查了一天，数组里最多只有1条数据，要么就是空
  const todayData = (todayResponse.data && todayResponse.data[0]) || {};

  const summary = {
    // 如果今天没数据，就是0；有数据就取数据
    todayInflow: Number(todayData.inflow || 0),
    todayOutflow: Number(todayData.outflow || 0),
    todayNet: Number(todayData.net_flow || 0)
  };

  return {
    chartData: filledChartData,
    summary // 这里返回的是今日的确切数值
  };
}

module.exports = {
  getCashflowStats
};
