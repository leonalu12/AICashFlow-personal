const { supabase } = require("../config/supabase");

async function getCashflowStats(params) {
  
  const { data, error } = await supabase
    .rpc('get_periodic_cashflow_stats', {
      p_org_id: params.p_org_id,
      p_period_type: params.p_period_type,
      p_start_date: params.p_start_date,
      p_end_date: params.p_end_date
    });

  if (error) {
    console.error('RPC Error:', error);
    throw new Error('Cannot fetch cashflow stats');
  }

  return data;
}

module.exports = {
  getCashflowStats
};
