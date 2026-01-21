const { supabase } = require('../../config/supabase');
const dayjs = require('dayjs');

// ==========================================
// 1. System Date Driven
// ==========================================
const getRollingTimeWindows = () => {
  const now = dayjs(); // 系统当前时间
  
  return {
    today: now.format('YYYY-MM-DD'),
    
    // 【基准线】过去90天：用于计算 Fixed/Variable 比例和平均烧钱速度
    past90DaysStart: now.subtract(90, 'day').format('YYYY-MM-DD'),
    
    // 【预警期】未来30天：Chatbot 最关心的“近期压力”
    future30DaysEnd: now.add(30, 'day').format('YYYY-MM-DD'),
    
    // 【本月至今】用于看本月 KPI 完成度
    startOfMonth: now.startOf('month').format('YYYY-MM-DD')
  };
};

// ==========================================
// 2. 数据获取层
// ==========================================

// A. 获取过去 90 天的成本结构 (建立 AI 的判断基准)
async function fetchBaselineStats(orgId, startDate) {
  const { data, error } = await supabase
    .from('payment_terms')
    .select(`
      amount,
      contracts!inner ( cashflow_type, direction )
    `)
    .eq('organization_id', orgId)
    .eq('contracts.direction', 'PAYABLE') // 只看支出
    .gte('due_date', startDate) 
    .lt('due_date', dayjs().format('YYYY-MM-DD')); // 不包含未来的，只算历史发生的

  if (error) throw error;

  let total = 0;
  let fixed = 0;
  data.forEach(item => {
    const amt = Number(item.amount || 0);
    total += amt;
    if (item.contracts?.cashflow_type === 'FIXED') fixed += amt;
  });

  return {
    total_90d: total,
    avg_monthly_burn: total / 3, // 过去3个月的平均月烧钱数
    fixed_ratio: total ? (fixed / total) : 0,
    variable_ratio: total ? (1 - (fixed / total)) : 0
  };
}

async function fetchMonthlyTrend(orgId) {
  const startMonth = dayjs().subtract(5, 'month').startOf('month').format('YYYY-MM-DD');
  const endMonth = dayjs().endOf('month').format('YYYY-MM-DD');

  // 获取过去 6 个月所有的已支付或发生的流水
  const { data, error } = await supabase
    .from('payment_terms')
    .select('amount, direction, due_date, status')
    .eq('organization_id', orgId)
    // 逻辑：只统计已生效的（PAID）或者虽然未付但已过期的（算作应付/应收）
    // 为了简单展示趋势，这里通常统计实际发生的业务日期(due_date)
    .gte('due_date', startMonth)
    .lte('due_date', endMonth)
    .order('due_date', { ascending: true });

  if (error) throw error;

  // JS 聚合：按月分组计算 Net Flow
  const trendMap = {};

  // 初始化过去6个月的 Key，防止某个月没数据导致断层
  for (let i = 5; i >= 0; i--) {
    const monthKey = dayjs().subtract(i, 'month').format('YYYY-MM'); // e.g., "2023-08"
    trendMap[monthKey] = { month: monthKey, in: 0, out: 0, net: 0 };
  }

  data.forEach(item => {
    const monthKey = dayjs(item.due_date).format('YYYY-MM');
    if (trendMap[monthKey]) {
      const amt = Number(item.amount || 0);
      if (item.direction === 'RECEIVABLE') {
        trendMap[monthKey].in += amt;
        trendMap[monthKey].net += amt;
      } else {
        trendMap[monthKey].out += amt;
        trendMap[monthKey].net -= amt;
      }
    }
  });

  return Object.values(trendMap);
}

// B. 获取“紧急 & 未来”的流水 (AI 关注的焦点)
// 包含：所有已逾期的 + 未来30天要付/收的
async function fetchActiveTransactions(orgId, today, futureEnd) {
  const { data, error } = await supabase
    .from('payment_terms')
    .select(`
      id, due_date, amount, direction, status,
      contracts (
        title,
        cashflow_type,
        customer_id,
        customers (customer_name)
      )
    `)
    .eq('organization_id', orgId)
    // 逻辑：状态是逾期 OR (状态是PENDING 且 日期 < 未来30天)
    // Supabase Postgrest 语法：
    .or(`status.eq.OVERDUE,and(status.eq.PENDING,due_date.lte.${futureEnd})`)
    .order('due_date', { ascending: true });

  if (error) throw error;
  return data;
}

// C. 获取项目盈亏 (全生命周期)
async function fetchProjectHealth(orgId) {
  const { data, error } = await supabase
    .from('projects')
    .select(`
      project_name,
      contracts ( direction, total_amount, total_paid )
    `)
    .eq('organization_id', orgId)
    .limit(10); // 限制数量，防止 Token 溢出

  if (error) throw error;

  return data.map(p => {
    let income = 0, expense = 0;
    p.contracts?.forEach(c => {
      const amt = Number(c.total_amount || 0);
      if (c.direction === 'RECEIVABLE') income += amt;
      else expense += amt;
    });
    // 简单的健康标记
    const status = (income > expense) ? 'PROFITABLE' : (expense > income * 1.1) ? 'OVER_BUDGET' : 'INVESTING';
    return { name: p.project_name, status, margin: income - expense };
  });
}

// D. 获取客户画像 (利用 View)
async function fetchCustomerInsights(orgId, customerIds) {
  if (!customerIds.length) return [];
  const { data } = await supabase
    .from('view_customer_behavior_stats')
    .select('customer_id, customer_name, in_avg_overdue_days, in_total_amount')
    .eq('organization_id', orgId)
    .in('customer_id', customerIds);
  return data || [];
}

// ==========================================
// [新增] 获取过去 90 天的支出排行榜 (Top Vendors/Contracts)
// ==========================================
async function fetchTopExpenses(orgId, startDate) {
  const { data, error } = await supabase
    .from('payment_terms')
    .select(`
      amount,
      contracts!inner (
        title,
        direction,
        customers (customer_name) 
      )
    `)
    .eq('organization_id', orgId)
    .eq('contracts.direction', 'PAYABLE') // 只看支出
    .gte('due_date', startDate)           // 过去 90 天
    .order('amount', { ascending: false }); // 按金额排序（初步排序，后面还需要聚合）

  if (error) throw error;

  // JS 聚合逻辑：按 "供应商名称" 或 "合同标题" 归类
  const expenseMap = {};
  let totalExpense = 0;

  data.forEach(item => {
    // 优先取 Vendor Name，如果没有则取 Contract Title
    const sourceName = item.contracts?.customers?.customer_name || item.contracts?.title || 'Unknown Vendor';
    const amount = Number(item.amount || 0);

    if (!expenseMap[sourceName]) {
      expenseMap[sourceName] = 0;
    }
    expenseMap[sourceName] += amount;
    totalExpense += amount;
  });

  // 转为数组并排序
  const sortedExpenses = Object.entries(expenseMap)
    .map(([source, amount]) => ({
      source,
      amount,
      percentage: totalExpense ? ((amount / totalExpense) * 100).toFixed(1) + '%' : '0%'
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5); // 只取前 5 名

  return sortedExpenses;
}

// ==========================================
// 3. 主入口：AI 上下文组装器
// ==========================================
async function getFinancialContext(orgId) {
  // 1. System Date
  const timeWindow = getRollingTimeWindows();

  // 2. 获取当前余额 (Live Balance)
  const { data: orgData } = await supabase
    .from('organizations')
    .select('base_cash_balance, min_safe_balance')
    .eq('id', orgId)
    .single();
  
  const currentBalance = Number(orgData?.base_cash_balance || 0);
  const minSafeBalance = Number(orgData?.min_safe_balance || 0);

  // 3. 并行获取分析数据
const [baselineStats, activeTransactions, projectHealth, monthlyTrend, topExpenses] = await Promise.all([
    fetchBaselineStats(orgId, timeWindow.past90DaysStart),
    fetchActiveTransactions(orgId, timeWindow.today, timeWindow.future30DaysEnd),
    fetchProjectHealth(orgId),
    fetchMonthlyTrend(orgId),
    fetchTopExpenses(orgId, timeWindow.past90DaysStart) // <--- 新增：传过去90天作为范围
  ]);

  // 4. 客户画像增强 (Enrichment)
  const involvedCustomerIds = [...new Set(activeTransactions
    .filter(t => t.contracts?.customer_id)
    .map(t => t.contracts.customer_id)
  )];
  const customerStats = await fetchCustomerInsights(orgId, involvedCustomerIds);

  // 5. 整理交易列表，打标 "Risk"
  // 分离出 "逾期 (Action Needed)" 和 "未来 (Forecast)"
  const overdueItems = [];
  const upcomingItems = [];
  
  activeTransactions.forEach(t => {
    // 找到对应客户画像
    const custStat = customerStats.find(c => c.customer_id === t.contracts?.customer_id);
    
    // 生成 AI 易读的对象
    const item = {
      client_name: t.contracts?.customers?.customer_name || 'Unknown Client',
      title: t.contracts?.title || 'Unknown',
      amount: t.amount,
      due_date: t.due_date,
      direction: t.direction,
      // 关键：如果这是收入，且客户历史上爱拖欠，给 AI 一个 Hint
      risk_hint: (t.direction === 'RECEIVABLE' && custStat?.in_avg_overdue_days > 10) 
        ? `High Risk: Customer avg delay ${Math.round(custStat.in_avg_overdue_days)} days` 
        : 'Normal'
    };

    if (t.status === 'OVERDUE' || dayjs(t.due_date).isBefore(dayjs())) {
      overdueItems.push(item);
    } else {
      upcomingItems.push(item);
    }
  });

  // 6. 计算 Runway (生存期)
  const avgBurn = baselineStats.avg_monthly_burn || 1;
  const runwayMonths = (currentBalance / avgBurn).toFixed(1);

  // ==========================================
  // 4. 最终 Payload (AI Prompt Material)
  // ==========================================
  const contextData = {
    system_date: timeWindow.today,
    
    // 宏观健康诊断
    health_diagnosis: {
      current_cash: currentBalance,
      safety_threshold: minSafeBalance,
      avg_monthly_burn: Math.round(avgBurn),
      runway_months: runwayMonths,
      status: runwayMonths < 3 ? "CRITICAL" : (runwayMonths < 6 ? "WARNING" : "HEALTHY"),
      cost_structure: {
        fixed: (baselineStats.fixed_ratio * 100).toFixed(0) + '%',
        variable: (baselineStats.variable_ratio * 100).toFixed(0) + '%'
      }
    },
 
    expense_analysis: {
      summary: "Top expense sources in the last 90 days. Use this to identify where money is going.",
      top_sources: topExpenses 
    },
    historical_trend: {
      summary: "Last 6 months cash flow. Use this to determine if cash flow is improving or worsening.",
      data: monthlyTrend
    },
    urgent_actions: {
      count: overdueItems.length,
      items: overdueItems.slice(0, 5) // 只取前5条最紧急的
    },
    forecast_next_30d: {
      summary: "Projected cash movements based on contracts due in next 30 days.",
      items: upcomingItems.slice(0, 5) // 取前5条大额或最近的
    },
    project_context: projectHealth.filter(p => p.status === 'OVER_BUDGET' || p.margin < 0) 
  };

  return JSON.stringify(contextData, null, 2);
}

module.exports = { getFinancialContext };