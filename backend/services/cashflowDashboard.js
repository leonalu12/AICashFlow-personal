const { supabase } = require("../config/supabase");
const dayjs = require('dayjs');
const isoWeek = require('dayjs/plugin/isoWeek');
dayjs.extend(isoWeek);

async function getCashflowStats({ org_id, timeframe }) {
  const now = dayjs();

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
    labelFormat = 'ddd'; // Mon, Tue...
  } else if (timeframe === 'month') {
    chartStart = now.startOf('month');
    chartEnd = now.endOf('month');
    sqlPeriodType = 'day';
    dateFormat = 'YYYY-MM-DD';
    unit = 'day';
    labelFormat = 'D';   // 1, 2, 3...
  } else if (timeframe === 'year') {
    chartStart = now.startOf('year');
    chartEnd = now.endOf('year');
    sqlPeriodType = 'month'; // 年视图按月聚合
    dateFormat = 'YYYY-MM';
    unit = 'month';
    labelFormat = 'MMM'; // Jan, Feb...
  } else {
    throw new Error('Invalid timeframe');
  }

  // ==========================================
  // 2. 请求数据库 (只请求一次范围数据)
  // ==========================================
  // 注意：不再需要 Promise.all，也不再请求 "today"
  const { data: rawChartData, error } = await supabase.rpc('get_periodic_cashflow_stats', {
    p_org_id: org_id,
    p_period_type: sqlPeriodType,
    p_start_date: chartStart.format('YYYY-MM-DD'),
    p_end_date: chartEnd.format('YYYY-MM-DD')
  });

  if (error) throw new Error(`Chart RPC Error: ${error.message}`);

  // ==========================================
  // 3. 处理数据：填充骨架 + 计算总计
  // ==========================================
  const dataMap = new Map();
  (rawChartData || []).forEach(item => {
    // 格式化 key 以便匹配
    const key = dayjs(item.period_date).format(dateFormat);
    dataMap.set(key, item);
  });

  const filledChartData = [];
  
  // --- 新增：初始化总计变量 ---
  let totalInflow = 0;
  let totalOutflow = 0;
  // -------------------------

  let current = chartStart;

  // 循环直到结束日期
  while (current.isBefore(chartEnd) || current.isSame(chartEnd, unit)) {
    const key = current.format(dateFormat);
    const match = dataMap.get(key);

    // 获取当前点数值（如果没数据就是0）
    const valInflow = match ? Number(match.inflow) : 0;
    const valOutflow = match ? Number(match.outflow) : 0;
    const valNet = match ? Number(match.net_flow) : 0;

    // 累加到该周期的总数 ---
    totalInflow += valInflow;
    totalOutflow += valOutflow;

    filledChartData.push({
      date: key, 
      label: current.format(labelFormat), 
      inflow: valInflow,
      outflow: valOutflow,
      net: valNet
    });
    
    current = current.add(1, unit);
  }

  // 4. 返回结果
  return {
    chartData: filledChartData, // 图表用的详细数组
    periodSummary: {            // 左侧面板展示用的总数
      inflow: totalInflow,
      outflow: totalOutflow,
      net: totalInflow - totalOutflow // 实时计算净值
    }
  };
}

module.exports = {
  getCashflowStats
};