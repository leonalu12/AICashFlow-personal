// 1. 引入 supabase
const { supabase } = require('../config/supabase');

const VALID_DIRECTIONS = ['RECEIVABLE', 'PAYABLE'];
const VALID_CASHFLOW_TYPES = ['FIXED', 'VARIABLE'];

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

// POST /api/contract → 新建合同（最简：只插 contracts 表）
const createContract = async (req, res) => {
  try {
    const {
      contractNumber,
      title,
      direction,
      cashflowType,
      totalAmount,
      customerId,
      projectId,
      signedDate,
      expirationDate,
      contractUrl,
      paymentPolicyId,
      organizationId,
    } = req.body;

    // 1. 简单校验（防止一些明显错误）
    if (!contractNumber || !title) {
      return res.status(400).json({ message: 'contractNumber and title are required' });
    }

    if (!direction || !VALID_DIRECTIONS.includes(direction)) {
      return res.status(400).json({ message: 'direction must be RECEIVABLE or PAYABLE' });
    }

    if (!cashflowType || !VALID_CASHFLOW_TYPES.includes(cashflowType)) {
      return res.status(400).json({ message: 'cashflowType must be FIXED or VARIABLE' });
    }

    // totalAmount 可以为 0，但不能是 undefined
    if (totalAmount == null) {
      return res.status(400).json({ message: 'totalAmount is required' });
    }

    // 2. 插入数据库（只插 contracts 一张表）
    const { data, error } = await supabase
      .from('contracts')
      .insert([
        {
          contract_number: contractNumber,
          title,
          direction,                             // 枚举：contract_direction
          cashflow_type: cashflowType,           // 枚举：contract_cashflow_type
          total_amount: totalAmount,
          total_paid: 0,                         // 新建合同时先写 0

          customer_id: customerId || null,
          project_id: projectId || null,

          signed_date: signedDate || null,
          expiration_date: expirationDate || null,
          contract_url: contractUrl || null,

          payment_policy_id: paymentPolicyId || null,
          organization_id: organizationId || null, // 以后可以从 token 里解析

          status: 'NORMAL',                      // 你现在只有 NORMAL / ABNORMAL
          update_time: null,
        },
      ])
      .select('*')
      .single();

    if (error) {
      console.error('Supabase error creating contract:', error);
      return res.status(500).json({ message: 'Failed to create contract' });
    }

    // 返回新建成功的合同
    return res.status(201).json(data);
  } catch (err) {
    console.error('Unexpected error creating contract:', err);
    return res.status(500).json({ message: 'Failed to create contract' });
  }
};

// ✅ PUT /api/contract/:id → 更新合同（只改传进来的字段，部分更新）
const updateContract = async (req, res) => {
  const { id } = req.params;

  try {
    const {
      contractNumber,
      title,
      direction,
      cashflowType,
      totalAmount,
      customerId,
      projectId,
      signedDate,
      expirationDate,
      contractUrl,
      paymentPolicyId,
      organizationId,
      status,
    } = req.body;

    // 如果 direction 有传，就校验
    if (direction !== undefined && !VALID_DIRECTIONS.includes(direction)) {
      return res.status(400).json({ message: 'direction must be RECEIVABLE or PAYABLE' });
    }

    // 如果 cashflowType 有传，就校验
    if (cashflowType !== undefined && !VALID_CASHFLOW_TYPES.includes(cashflowType)) {
      return res.status(400).json({ message: 'cashflowType must be FIXED or VARIABLE' });
    }

    // 构造要更新的字段（只把前端传来的、非 undefined 的字段写进去）
    const updatePayload = {};

    if (contractNumber !== undefined) updatePayload.contract_number = contractNumber;
    if (title !== undefined) updatePayload.title = title;
    if (direction !== undefined) updatePayload.direction = direction;
    if (cashflowType !== undefined) updatePayload.cashflow_type = cashflowType;
    if (totalAmount !== undefined) updatePayload.total_amount = totalAmount;
    if (customerId !== undefined) updatePayload.customer_id = customerId || null;
    if (projectId !== undefined) updatePayload.project_id = projectId || null;
    if (signedDate !== undefined) updatePayload.signed_date = signedDate || null;
    if (expirationDate !== undefined) updatePayload.expiration_date = expirationDate || null;
    if (contractUrl !== undefined) updatePayload.contract_url = contractUrl || null;
    if (paymentPolicyId !== undefined) updatePayload.payment_policy_id = paymentPolicyId || null;
    if (organizationId !== undefined) updatePayload.organization_id = organizationId || null;
    if (status !== undefined) updatePayload.status = status;

    // 更新更新时间
    updatePayload.update_time = new Date().toISOString();

    // 如果什么都没传，其实没东西更新
    if (Object.keys(updatePayload).length === 1 && updatePayload.update_time) {
      return res.status(400).json({ message: 'No fields provided to update' });
    }

    const { data, error } = await supabase
      .from('contracts')
      .update(updatePayload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      console.error('Supabase error updating contract:', error);
      // Supabase 如果找不到记录，有时会返回特定 error；这里简单一点，统一 404/500 处理也可以
      if (error.code === 'PGRST116') {
        // 没匹配到记录（PostgREST no rows）
        return res.status(404).json({ message: 'Contract not found' });
      }
      return res.status(500).json({ message: 'Failed to update contract' });
    }

    if (!data) {
      return res.status(404).json({ message: 'Contract not found' });
    }

    // 返回更新后的合同数据
    return res.json(data);
  } catch (err) {
    console.error('Unexpected error updating contract:', err);
    return res.status(500).json({ message: 'Failed to update contract' });
  }
};


// 3. 导出函数，给 routes 用
module.exports = {
  getAllContracts,
  getContractById,
  createContract,
  updateContract, 
};
