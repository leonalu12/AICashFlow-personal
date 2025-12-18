const { supabase } = require('../../config/supabase');

async function getFinancialContext(orgId) {
  // 1. 修正时区问题：获取本地日期的 YYYY-MM-DD
  // 这是一个简单的技巧，适配你的本地时区
  const localDate = new Date();
  localDate.setMinutes(localDate.getMinutes() - localDate.getTimezoneOffset());
  const today = localDate.toISOString().split('T')[0];

  console.log(`[DEBUG] 查询日期基准: ${today}, OrgID: ${orgId}`);

  // 执行查询
  const results = await Promise.all([
    supabase.from('organizations').select('organization_name, base_cash_balance, min_safe_balance').eq('id', orgId).single(),
    
    // 注意：这里尝试明确指定外键
    supabase
      .from('payment_terms')
      .select(`
        amount, due_date, direction, stage_name, status,
        contracts!payment_terms_contract_id_fkey ( title ) 
      `)
      .eq('organization_id', orgId)
      // 这里的逻辑是：(状态是OVERDUE) OR (状态是PENDING 且 日期 < 今天)
      .or(`status.eq.OVERDUE,and(status.eq.PENDING,due_date.lt.${today})`) 
      .order('due_date', { ascending: true }),

    supabase
      .from('payment_terms')
      .select('amount, due_date, direction, stage_name, contracts!payment_terms_contract_id_fkey ( title )')
      .eq('organization_id', orgId)
      .eq('status', 'PENDING')
      .gte('due_date', today)
      .order('due_date', { ascending: true })
      .limit(15),

    supabase
      .from('payment_terms')
      .select('amount, paid_date, direction, stage_name, contracts!payment_terms_contract_id_fkey ( title )')
      .eq('organization_id', orgId)
      .eq('status', 'PAID')
      .order('paid_date', { ascending: false })
      .limit(10)
  ]);

  const [orgRes, overdueRes, upcomingRes, historyRes] = results;

  // 2. 核心：打印报错信息 (如果不加这一步，你永远不知道数据库在骂你)
  if (orgRes.error) console.error("❌ Org Query Error:", orgRes.error);
  if (overdueRes.error) console.error("❌ Overdue Query Error:", overdueRes.error);
  if (upcomingRes.error) console.error("❌ Upcoming Query Error:", upcomingRes.error);
  
  // 如果 Overdue 查询报错 'Could not find relationship'，那就是外键问题

  // 辅助函数
  const mapDirection = (dir) => {
    if (dir === 'PAYABLE') return 'OUTFLOW (Expense)';
    if (dir === 'RECEIVABLE') return 'INFLOW (Income)';
    return dir;
  };

  const orgData = orgRes.data || {};
  const isBalanceDataMissing = !orgData.base_cash_balance && orgData.base_cash_balance !== 0;

  const contextData = {
    meta: {
      date: today,
      currency: "CNY",
      balance_available: !isBalanceDataMissing,
      current_balance: orgData.base_cash_balance || 0,
      safe_threshold: orgData.min_safe_balance || 0
    },
    risks_overdue: overdueRes.data?.map(item => ({
      type: mapDirection(item.direction),
      amount: item.amount,
      due_date: item.due_date,
      status: item.status,
      // 安全获取 contract title，防止 contracts 为 null 报错
      contract: item.contracts?.title || "未知合同", 
      stage: item.stage_name
    })) || [],
    upcoming_schedule: upcomingRes.data?.map(item => ({
      type: mapDirection(item.direction),
      amount: item.amount,
      date: item.due_date,
      desc: `${item.contracts?.title || '未命名'} - ${item.stage_name}`
    })) || [],
    recent_history: historyRes.data?.map(item => ({
      type: mapDirection(item.direction),
      amount: item.amount,
      date: item.paid_date,
      desc: item.contracts?.title || '未命名'
    })) || []
  };

  // 打印一下最终结果的摘要，看看有没有数
  console.log(`[DEBUG] 数据统计 - 风险项: ${contextData.risks_overdue.length}, 未来: ${contextData.upcoming_schedule.length}`);

  return JSON.stringify(contextData, null, 2);
}

module.exports = { getFinancialContext };