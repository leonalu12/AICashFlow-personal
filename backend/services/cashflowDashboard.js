const { supabase } = require("../config/supabase");
const dayjs = require('dayjs');
const isoWeek = require('dayjs/plugin/isoWeek');
const quarterOfYear = require('dayjs/plugin/quarterOfYear'); 
const advancedFormat = require('dayjs/plugin/advancedFormat');
const isBetween = require('dayjs/plugin/isBetween');

dayjs.extend(isoWeek);
dayjs.extend(quarterOfYear);
dayjs.extend(advancedFormat);
dayjs.extend(isBetween);

function calculateChange(current, previous) {
  if (!previous || previous === 0) return null; 
  return ((current - previous) / Math.abs(previous)) * 100;
}

async function getCashflowStats({ org_id, timeframe }) {
  const now = dayjs();

  // ==========================================
  // 1. 准备时间范围
  // ==========================================
  let chartStart, chartEnd;
  let prevStart, prevEnd;
  let unit, dateFormat, labelFormat;

  if (timeframe === 'week') {
    chartStart = now.startOf('isoWeek');
    chartEnd = now.endOf('isoWeek');
    prevStart = chartStart.subtract(1, 'week');
    prevEnd = chartEnd.subtract(1, 'week');
    unit = 'day'; dateFormat = 'YYYY-MM-DD'; labelFormat = 'ddd'; 
  } else if (timeframe === 'month') {
    chartStart = now.startOf('month');
    chartEnd = now.endOf('month');
    prevStart = chartStart.subtract(1, 'month');
    prevEnd = chartEnd.subtract(1, 'month');
    unit = 'day'; dateFormat = 'YYYY-MM-DD'; labelFormat = 'D';
  } else if (timeframe === 'quarter') {
    chartStart = now.startOf('year'); 
    chartEnd = now.endOf('year');
    const lastQuarter = now.subtract(1, 'quarter');
    prevStart = lastQuarter.startOf('quarter');
    prevEnd = lastQuarter.endOf('quarter');
    unit = 'quarter'; dateFormat = 'YYYY-MM'; labelFormat = '[Q]Q';
  } else if (timeframe === 'year') {
    chartStart = now.startOf('year');
    chartEnd = now.endOf('year');
    prevStart = chartStart.subtract(1, 'year');
    prevEnd = chartEnd.subtract(1, 'year');
    unit = 'month'; dateFormat = 'YYYY-MM'; labelFormat = 'MMM';
  } else {
    throw new Error('Invalid timeframe');
  }

  const sDate = chartStart.format('YYYY-MM-DD');
  const eDate = chartEnd.format('YYYY-MM-DD');

  // ==========================================
  // 2. 并行请求
  // ==========================================
  // 不再调用 chart RPC，而是直接拉取原始数据并在内存计算
  // 查询条件：(due_date 在范围内) OR (paid_date 在范围内)
  const [rawDataRes, prevTotalRes] = await Promise.all([
    supabase
      .from('payment_terms')
      .select(`
        id,
        due_date,
        paid_date,
        amount,
        paid_amount,
        contracts!inner (
          title,
          direction,
          customers (customer_name)
        )
      `)
      .eq('organization_id', org_id)
      // 逻辑：只要 due_date 或 paid_date 任意一个落在范围内，就把它查出来
      .or(`and(due_date.gte.${sDate},due_date.lte.${eDate}),and(paid_date.gte.${sDate},paid_date.lte.${eDate})`),

    // 上期总数保持 RPC 
    supabase.rpc('get_cashflow_range_total', {
      p_org_id: org_id,
      p_start_date: prevStart.format('YYYY-MM-DD'),
      p_end_date: prevEnd.format('YYYY-MM-DD')
    })
  ]);

  if (rawDataRes.error) throw new Error(`Data Fetch Error: ${rawDataRes.error.message}`);
  if (prevTotalRes.error) throw new Error(`Summary RPC Error: ${prevTotalRes.error.message}`);

  const rawTransactions = rawDataRes.data || [];
  const prevTotals = prevTotalRes.data?.[0] || { inflow: 0, outflow: 0, net_flow: 0 };

  // ==========================================
  // 3. 内存聚合 (Data Processing & Splitting)
  // ==========================================
  
  // 初始化时间桶 Map
  // Map Key: 'YYYY-MM-DD' (如果是季度/年视图，Key是对应粒度的起始日)
  const aggregationMap = new Map();

  // 预填充 Map，确保图表 X 轴连续，不会因为某天没数据就断了
  let cursor = dayjs(chartStart);
  while (cursor.isBefore(chartEnd) || cursor.isSame(chartEnd, unit)) {
    // 统一 key 格式，方便查找
    const key = cursor.format(dateFormat); 
    aggregationMap.set(key, {
      dateObj: cursor,
      inflow: 0,
      outflow: 0,
      net: 0,
      transactions: []
    });
    cursor = cursor.add(1, unit);
  }

  // 辅助函数：往 Map 里加数据
  const addToBucket = (dateStr, amount, term, type) => {
    // 1. 找到对应的 Key
    const dateObj = dayjs(dateStr);
    
    // 如果日期不在图表范围内，直接忽略 (比如 fetch 到了 paid_date 在范围内但 due_date 在 2029 年的数据)
    if (!dateObj.isBetween(chartStart, chartEnd, null, '[]')) return;

    let key = dateObj.format(dateFormat);
    
    // 特殊处理：如果是季度视图，要把具体日期归一化到该季度的 Key (e.g., 2025-02-15 -> 2025-01)
    if (timeframe === 'quarter') {
        // quarter 下 unit='quarter', cursor add 1 quarter, key 为 YYYY-MM (季度的开始月)
        // 我们需要把 dateObj 转换成该季度的标识
        // [修正]: 让 key 对应预填充的逻辑
        // 所以我们要把任意日期转成那个季度的首月
        const qStart = dateObj.startOf('quarter'); 
        key = qStart.format(dateFormat); 
    }

    const bucket = aggregationMap.get(key);
    if (!bucket) return; // 理论上不应该发生，除非范围判断有误

    // 2. 累加金额
    const val = Number(amount);
    const direction = term.contracts?.direction; // 'RECEIVABLE' (IN) or 'PAYABLE' (OUT)

    if (direction === 'RECEIVABLE') {
      bucket.inflow += val;
      bucket.net += val;
    } else {
      bucket.outflow += val;
      bucket.net -= val;
    }

    // 3. 添加 Transaction 明细
    bucket.transactions.push({
      client_name: term.contracts?.customers?.customer_name || 'Unknown',
      contract_title: term.contracts?.title || 'No Title',
      amount: val,
      direction: direction,
      date: dateStr,      // 这里显示该笔金额实际发生的日期（Paid Date 或 Due Date）
      type: type,         // 'PAID' or 'DUE' (用于前端区分显示)
      original_total: term.amount // 可选：显示原始总额
    });
  };

  // --- 核心拆分循环 ---
  rawTransactions.forEach(term => {
    const totalAmount = Number(term.amount || 0);
    const paidAmount = Number(term.paid_amount || 0);
    const remainingAmount = totalAmount - paidAmount;

    // A. 处理已付部分 (Paid Portion) -> 落在 Paid Date
    if (paidAmount > 0 && term.paid_date) {
      addToBucket(term.paid_date, paidAmount, term, 'PAID');
    }

    // B. 处理未付部分 (Remaining Portion) -> 落在 Due Date
    // 注意：只有当有剩余金额时才显示
    if (remainingAmount > 0 && term.due_date) {
      addToBucket(term.due_date, remainingAmount, term, 'DUE');
    }
  });

  // ==========================================
  // 4. 组装最终数组
  // ==========================================
  const filledChartData = [];
  let totalInflow = 0;
  let totalOutflow = 0;

  // 按时间顺序遍历 Map
  // Map 的遍历顺序取决于插入顺序，我们之前是按 cursor 顺序插入的，所以是排序好的
  for (const [key, bucket] of aggregationMap) {
    const { dateObj, inflow, outflow, net, transactions } = bucket;

    // 排序 transactions: 金额大到小
    transactions.sort((a, b) => b.amount - a.amount);

    // 累加总数 (Quarter 视图只加本季度逻辑同前)
    if (timeframe === 'quarter') {
      if (dateObj.isSame(now, 'quarter')) {
        totalInflow += inflow;
        totalOutflow += outflow;
      }
    } else {
      totalInflow += inflow;
      totalOutflow += outflow;
    }

    // 连线逻辑
    let netActual = null;
    let netFuture = null;
    const isCurrentUnit = dateObj.isSame(now, unit);
    const isPastUnit = dateObj.isBefore(now, unit);

    if (isCurrentUnit) {
       netActual = net;
       netFuture = net;
    } else if (isPastUnit) {
       netActual = net;
    } else {
       netFuture = net;
    }

    filledChartData.push({
      date: dateObj.format('YYYY-MM-DD'),
      label: dateObj.format(labelFormat),
      inflow: Number(inflow.toFixed(2)),
      outflow: Number(outflow.toFixed(2)),
      net: Number(net.toFixed(2)),
      netActual,
      netFuture,
      transactions: transactions
    });
  }

  const totalNet = totalInflow - totalOutflow;

  return {
    chartData: filledChartData,
    periodSummary: {
      inflow: totalInflow,
      outflow: totalOutflow,
      net: totalNet,
      // 注意：prevTotals 这里还是用的 RPC 结果，如果需要极致严谨，prevTotals 也要用同样的逻辑重算
      inflowChange: calculateChange(totalInflow, Number(prevTotals.inflow)),
      outflowChange: calculateChange(totalOutflow, Number(prevTotals.outflow)),
      netChange: calculateChange(totalNet, Number(prevTotals.net_flow))
    }
  };
}

module.exports = {
  getCashflowStats
};