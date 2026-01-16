const { supabase } = require("../config/supabase");
const dayjs = require('dayjs');
const isoWeek = require('dayjs/plugin/isoWeek');
const quarterOfYear = require('dayjs/plugin/quarterOfYear'); 
const advancedFormat = require('dayjs/plugin/advancedFormat');
//注册插件
dayjs.extend(isoWeek);
dayjs.extend(quarterOfYear);
dayjs.extend(advancedFormat);

/**
 * 计算增长率 (Current - Previous) / |Previous| * 100
 */
function calculateChange(current, previous) {
  if (!previous || previous === 0) return null; //前端显示 N/A 设置报错
  return ((current - previous) / Math.abs(previous)) * 100;
}

async function getCashflowStats({ org_id, timeframe }) {
  const now = dayjs();

  // ==========================================
  // 1. 准备时间范围 (Current & Previous)
  // ==========================================
  let chartStart, chartEnd;
  let prevStart, prevEnd;
  let sqlPeriodType, dateFormat, unit, labelFormat;

  if (timeframe === 'week') {
    // 本周
    chartStart = now.startOf('isoWeek');
    chartEnd = now.endOf('isoWeek');
    // 上周
    prevStart = chartStart.subtract(1, 'week');
    prevEnd = chartEnd.subtract(1, 'week');
    
    sqlPeriodType = 'day';
    dateFormat = 'YYYY-MM-DD';
    unit = 'day';
    labelFormat = 'ddd'; 
  } else if (timeframe === 'month') {
    // 本月
    chartStart = now.startOf('month');
    chartEnd = now.endOf('month');
    // 上月
    prevStart = chartStart.subtract(1, 'month');
    prevEnd = chartEnd.subtract(1, 'month');

    sqlPeriodType = 'day';
    dateFormat = 'YYYY-MM-DD';
    unit = 'day';
    labelFormat = 'D';
  } else if (timeframe === 'quarter') {
    // 范围是整年
    chartStart = now.startOf('year'); 
    chartEnd = now.endOf('year');
    // 上季度
    const lastQuarter = now.subtract(1, 'quarter');
    prevStart = lastQuarter.startOf('quarter');
    prevEnd = lastQuarter.endOf('quarter');

    // 季度视图通常按季度展示
    sqlPeriodType = 'quarter';
    dateFormat = 'YYYY-MM';
    unit = 'quarter';
    labelFormat = '[Q]Q';
  } else if (timeframe === 'year') {
    // 本年
    chartStart = now.startOf('year');
    chartEnd = now.endOf('year');
    // 去年
    prevStart = chartStart.subtract(1, 'year');
    prevEnd = chartEnd.subtract(1, 'year');

    sqlPeriodType = 'month';
    dateFormat = 'YYYY-MM';
    unit = 'month';
    labelFormat = 'MMM';
  } else {
    throw new Error('Invalid timeframe');
  }

  // ==========================================
  // 2. 并行请求: 本期图表数据 + 上期总数汇总
  // ==========================================
  const [currentChartRes, prevTotalRes] = await Promise.all([
    // A. 请求本期详细数据 (用于画图)
    supabase.rpc('get_periodic_cashflow_stats', {
      p_org_id: org_id,
      p_period_type: sqlPeriodType,
      p_start_date: chartStart.format('YYYY-MM-DD'),
      p_end_date: chartEnd.format('YYYY-MM-DD')
    }),
    
    // B. [新增] 请求上期总数 (用于计算增长率)
    supabase.rpc('get_cashflow_range_total', {
      p_org_id: org_id,
      p_start_date: prevStart.format('YYYY-MM-DD'),
      p_end_date: prevEnd.format('YYYY-MM-DD')
    })
  ]);

  if (currentChartRes.error) throw new Error(`Chart RPC Error: ${currentChartRes.error.message}`);
  if (prevTotalRes.error) throw new Error(`Summary RPC Error: ${prevTotalRes.error.message}`);

  const rawChartData = currentChartRes.data || [];
  const prevTotals = prevTotalRes.data?.[0] || { inflow: 0, outflow: 0, net_flow: 0 }; // RPC 返回的是数组，取第一项

  // ==========================================
  // 3. 处理图表数据 & 计算本期总计
  // ==========================================
  const dataMap = new Map();
  rawChartData.forEach(item => {
    const key = dayjs(item.period_date).format(dateFormat);
    dataMap.set(key, item);
  });

  const filledChartData = [];
  let totalInflow = 0;
  let totalOutflow = 0;

  let current = chartStart;

  while (current.isBefore(chartEnd) || current.isSame(chartEnd, unit)) {
    const key = current.format(dateFormat);
    const match = dataMap.get(key);

    const valInflow = match ? Number(match.inflow) : 0;
    const valOutflow = match ? Number(match.outflow) : 0;
    const valNet = match ? Number(match.net_flow) : 0;

    // 累加本期总数
    // 如果是 Quarter 视图，我们只想显示“本季度”的总数，而不是图表上所有季度的总和
    if (timeframe === 'quarter') {
      if (current.isSame(now, 'quarter')) { // 只有当循环到“本季度”时，才累加到左侧面板
        totalInflow += valInflow;
        totalOutflow += valOutflow;
      }
    } else {
      // 其他视图（Week/Month/Year）保持原逻辑，累加图表上的所有点
      totalInflow += valInflow;
      totalOutflow += valOutflow;
    }

    // --- 图表连线逻辑  ---
    let netActual = null;
    let netFuture = null;
    
    // 判断逻辑：
    // 如果是本时间单位 (当天/当月)，则即是 Actual 结尾也是 Future 开头
    const isCurrentUnit = current.isSame(now, unit);
    const isPastUnit = current.isBefore(now, unit);

    if (isCurrentUnit) {
       netActual = valNet;
       netFuture = valNet;
    } else if (isPastUnit) {
       netActual = valNet;
    } else {
       netFuture = valNet;
    }
    // -------------------------------------

    filledChartData.push({
      date: key, 
      label: current.format(labelFormat), 
      inflow: valInflow,
      outflow: valOutflow,
      net: valNet,
      netActual,
      netFuture
    });
    
    current = current.add(1, unit);
  }

  const totalNet = totalInflow - totalOutflow;

  // ==========================================
  // 4. 计算增长率并返回
  // ==========================================
  return {
    chartData: filledChartData,
    periodSummary: {
      inflow: totalInflow,
      outflow: totalOutflow,
      net: totalNet,
      
      // 环比增长率
      inflowChange: calculateChange(totalInflow, Number(prevTotals.inflow)),
      outflowChange: calculateChange(totalOutflow, Number(prevTotals.outflow)),
      netChange: calculateChange(totalNet, Number(prevTotals.net_flow))
    }
  };
}

module.exports = {
  getCashflowStats
};