// 1. 引入 supabase
const { supabase } = require('../config/supabase');

// 2. 控制器函数：GET /api/contract
const getAllContracts = async (req, res) => {
  try {
    // 从 Supabase 的 contracts 表取所有数据
    const { data, error } = await supabase
      .from('contracts')                // 表名叫 contracts
      .select('*')
      .order('signed_date', { ascending: false });

    if (error) {
      console.error('Supabase error fetching contracts:', error);
      return res.status(500).json({ message: 'Failed to fetch contracts' });
    }

    // 成功就把数据返回给前端
    return res.json(data);
  } catch (err) {
    console.error('Unexpected error fetching contracts:', err);
    return res.status(500).json({ message: 'Failed to fetch contracts' });
  }
};

// ✅ GET /api/contract/:id  → 单个合同 + 付款条款
const getContractById = async (req, res) => {
  const { id } = req.params;

  try {
    // 1. 查单个合同
    const { data: contract, error: contractError } = await supabase
      .from('contracts')
      .select('*')
      .eq('id', id)
      .single();

    if (contractError || !contract) {
      console.error('Supabase error fetching contract:', contractError);
      return res.status(404).json({ message: 'Contract not found' });
    }

    // 2. 查这个合同的 payment_terms（如果暂时不想查，可以先删掉这段）
    const { data: paymentTerms, error: termsError } = await supabase
      .from('payment_terms')
      .select('*')
      .eq('contract_id', id)
      .order('sort_order', { ascending: true });

    if (termsError) {
      console.error('Supabase error fetching payment terms:', termsError);
      // 这里我不直接报错，而是只打印日志，仍然返回 contract
    }

    // 3. 把付款条款挂在 contract 上
    contract.paymentTerms = paymentTerms || [];

    return res.json(contract);
  } catch (err) {
    console.error('Unexpected error fetching contract by id:', err);
    return res.status(500).json({ message: 'Failed to fetch contract' });
  }
};

// 3. 导出函数，给 routes 用
module.exports = {
  getAllContracts,
  getContractById,
};
