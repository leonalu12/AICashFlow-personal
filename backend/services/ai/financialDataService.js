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
      type: mapDir(item.direction),      
      amount: item.amount,               
      due_date: item.due_date,           
      title: item.contracts?.title || 'N/A' 
  });

  const contextData = {
    financial_summary: {
        current_balance: statsRes.data.bal,
        safety_threshold: statsRes.data.safe,
        total_overdue: statsRes.data.ov_sum,
        
        last_30_days: { 
            income: statsRes.data.m1_in, 
            expense: statsRes.data.m1_out 
        },
        previous_30_days: { 
            income: statsRes.data.m2_in, 
            expense: statsRes.data.m2_out 
        },
        next_30_days_forecast: { 
            income: statsRes.data.next_in, 
            expense: statsRes.data.next_out 
        },
        biggest_expense_source: statsRes.data.top_ven
    },
    urgent_overdue_items: overdueRes.data?.map(mapRow) || [],
    upcoming_payments: upcomingRes.data?.map(mapRow) || []
  };


  return JSON.stringify(contextData, null, 2);
}

module.exports = { getFinancialContext };