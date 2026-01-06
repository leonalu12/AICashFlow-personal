const { supabase } = require('../../config/supabase');

async function getFinancialContext(orgId) {
  const localDate = new Date();
  localDate.setMinutes(localDate.getMinutes() - localDate.getTimezoneOffset());
  const today = localDate.toISOString().split('T')[0];
  const fk = 'contracts!payment_terms_contract_id_fkey(title)';
  const results = await Promise.all([
    // 1.  RPC 函数获取宏观全貌
    supabase.rpc('get_org_stats', { target_org_id: orgId }),

    // 2. 只查最紧急的 5 条逾期 (作为样本)
    supabase.from('payment_terms')
      .select(`amount, due_date, direction, ${fk}`)
      .eq('organization_id', orgId)
      .or(`status.eq.OVERDUE,and(status.eq.PENDING,due_date.lt.${today})`)
      .order('due_date', { ascending: true })
      .limit(5),

    // 3. 只查最近的 5 条未来支出 (作为样本)
    supabase.from('payment_terms')
      .select(`amount, due_date, direction, ${fk}`)
      .eq('organization_id', orgId)
      .eq('status', 'PENDING')
      .gte('due_date', today)
      .order('due_date', { ascending: true })
      .limit(5)
  ]); 

  const [statsRes, overdueRes, upcomingRes] = results;
  if (statsRes.error) console.error("RPC Error:", statsRes.error);
  
// 辅助缩写函数
  const mapDir = (d) => d === 'PAYABLE' ? 'OUT' : 'IN';
  const mapRow = (item) => ({
    t: mapDir(item.direction),
    a: item.amount,
    d: item.due_date,
    n: item.contracts?.title || 'N/A'
  });

// 构建最终发给 AI 的数据
  const contextData = {
    // 宏观统计 (这是 AI 判断趋势的关键)
    stats: statsRes.data || {}, 
    
    sample_risk: overdueRes.data?.map(mapRow) || [],
    sample_plan: upcomingRes.data?.map(mapRow) || []
  };


  return JSON.stringify(contextData, null, 2);
}

module.exports = { getFinancialContext };