function mapContractRow(row) {
  return {
    id: row.id,
    contractNumber: row.contract_number,
    title: row.title,

    direction: row.direction,
    cashflowType: row.cashflow_type,

    totalAmount: row.total_amount,
    totalPaid: row.total_paid,

    customerId: row.customer_id,
    projectId: row.project_id,

    signedDate: row.signed_date,
    expirationDate: row.expiration_date,

    contractUrl: row.contract_url,

    s3Key: row.s3_key,
    paymentTermsSummary: row.payment_terms_summary,
    purchaseOrderNumber: row.purchase_order_number,

    paymentPolicyId: row.payment_policy_id,
    organizationId: row.organization_id,

    status: row.status,
    createdAt: row.created_at,
    updateTime: row.update_time,
  };
}

// 1. 引入 supabase
const { supabase } = require('../config/supabase');

const VALID_DIRECTIONS = ['RECEIVABLE', 'PAYABLE'];
const VALID_CASHFLOW_TYPES = ['FIXED', 'VARIABLE'];
const VALID_PAYMENT_STATUS = ['PENDING', 'PAID', 'PARTIAL', 'OVERDUE'];

// Helper function to automatically determine payment status based on due_date and paid_amount
const determinePaymentStatus = (dueDate, paidAmount, amount, currentStatus) => {
  const today = new Date().toISOString().split('T')[0];
  const paid = parseFloat(paidAmount) || 0;
  const total = parseFloat(amount) || 0;

  // If fully paid, status is PAID
  if (paid >= total && total > 0) {
    return 'PAID';
  }

  // Check if overdue first (takes priority over partial)
  if (dueDate && dueDate < today) {
    return 'OVERDUE';
  }

  // If partially paid and not overdue, status is PARTIAL
  if (paid > 0 && paid < total) {
    return 'PARTIAL';
  }

  // Default to PENDING
  return 'PENDING';
};

// Helper function to update contract status based on payment terms
const updateContractStatus = async (contractId, orgId) => {
  try {
    // Get all payment terms for this contract
    const { data: paymentTerms, error } = await supabase
      .from('payment_terms')
      .select('status')
      .eq('contract_id', contractId)
      .eq('organization_id', orgId);

    if (error) {
      console.error('Error fetching payment terms for contract status:', error);
      return;
    }

    // Check if any payment is overdue
    const hasOverdue = paymentTerms?.some(pt => pt.status === 'OVERDUE');

    // Update contract status
    const contractStatus = hasOverdue ? 'OVERDUE' : 'NORMAL';

    await supabase
      .from('contracts')
      .update({ status: contractStatus })
      .eq('id', contractId)
      .eq('organization_id', orgId);

  } catch (err) {
    console.error('Error updating contract status:', err);
  }
};

// 2. 控制器函数：GET /api/contract
const getAllContracts = async (req, res) => {
  try {
    const { orgId } = req.auth;

    // 从 Supabase 的 contracts 表取所有数据
    const { data, error } = await supabase
      .from('contracts')                // 表名叫 contracts
      .select('*')
      .eq('organization_id', orgId)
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
    const { orgId } = req.auth;

    // 1. 查单个合同
    const { data: contract, error: contractError } = await supabase
      .from('contracts')
      .select('*')
      .eq('id', id)
      .eq('organization_id', orgId)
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
      .eq('organization_id', orgId)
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
      // 新增：
      s3Key,
      paymentTermsSummary,
      purchaseOrderNumber,
      paymentPolicyId,
      organizationId,
    } = req.body;


    const { orgId } = req.auth;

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

          s3_key: s3Key || null,                         // ✅ 新增
          payment_terms_summary: paymentTermsSummary || null, // ✅ 新增
          purchase_order_number: purchaseOrderNumber || null, // ✅ 新增

          payment_policy_id: paymentPolicyId || null,
          organization_id: orgId, // 以后可以从 token 里解析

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
      s3Key,
      paymentTermsSummary,
      purchaseOrderNumber,
      paymentPolicyId,
      organizationId,
      status,
    } = req.body;

    const { orgId } = req.auth;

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
    if (s3Key !== undefined) updatePayload.s3_key = s3Key || null;                             // ✅ 新增
    if (paymentTermsSummary !== undefined) updatePayload.payment_terms_summary = paymentTermsSummary || null; // ✅ 新增
    if (purchaseOrderNumber !== undefined) updatePayload.purchase_order_number = purchaseOrderNumber || null; // ✅ 新增
    if (paymentPolicyId !== undefined) updatePayload.payment_policy_id = paymentPolicyId || null;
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
      .eq('organization_id', orgId)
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

// ✅ POST /api/contract/:id/payment-terms → 为某合同新增一条付款条款
const createPaymentTerm = async (req, res) => {
  const { id: contractId } = req.params;

  try {
    const { orgId } = req.auth;

    // 1. 先确认合同存在，并拿到 direction / organization_id 用来默认填充
    const { data: contract, error: contractError } = await supabase
      .from('contracts')
      .select('id, direction, organization_id')
      .eq('id', contractId)
      .eq('organization_id', orgId)
      .single();

    if (contractError || !contract) {
      console.error('Supabase error fetching contract for payment term:', contractError);
      return res.status(404).json({ message: 'Contract not found' });
    }

    // 2. 从 body 取字段（驼峰命名，和你 contracts 的 API 风格一致）
    const {
      sortOrder,
      stageName,
      amount,
      invoiceDate,
      invoiceUrl,
      paymentPolicyId,
      paymentPolicyName,
      customDaysOffset,
      dueDate,
      paidDate,
      direction,
      status,
      paidAmount,
      organizationId,
    } = req.body;

    // ---- 基本校验 ----

    // amount 必填
    if (amount == null) {
      return res.status(400).json({ message: 'amount is required' });
    }

    // direction 如果传了就校验；没传就默认用合同的 direction
    if (direction !== undefined && !VALID_DIRECTIONS.includes(direction)) {
      return res.status(400).json({ message: 'direction must be RECEIVABLE or PAYABLE' });
    }

    // status 如果传了就校验
    if (status !== undefined && !VALID_PAYMENT_STATUS.includes(status)) {
      return res.status(400).json({ message: 'status must be PENDING, PAID, PARTIAL, or OVERDUE' });
    }

    // 3. 计算 sort_order：如果前端没传，就自动=当前最大+1
    let finalSortOrder = sortOrder || null;

    if (finalSortOrder === null) {
      const { data: lastTerm, error: sortError } = await supabase
        .from('payment_terms')
        .select('sort_order')
        .eq('contract_id', contractId)
        .eq('organization_id', orgId)
        .order('sort_order', { ascending: false })
        .limit(1);

      if (!sortError && lastTerm && lastTerm.length > 0 && lastTerm[0].sort_order != null) {
        finalSortOrder = lastTerm[0].sort_order + 1;
      } else {
        finalSortOrder = 1; // 第一条
      }
    }

    // 4. 计算 due_date
    let finalDueDate = dueDate || null;

    // 如果前端没显式传 dueDate，但传了 invoiceDate + customDaysOffset，就自动算一个
    if (!finalDueDate && invoiceDate && customDaysOffset != null) {
      const base = new Date(invoiceDate); // invoiceDate 形式：'2023-11-01'
      if (!isNaN(base.getTime())) {
        base.setDate(base.getDate() + Number(customDaysOffset));
        // 转成 'YYYY-MM-DD'
        finalDueDate = base.toISOString().slice(0, 10);
      }
    }

    // 5. Auto-determine status if not provided
    const finalPaidAmount = paidAmount != null ? paidAmount : 0;
    const finalStatus = status || determinePaymentStatus(finalDueDate, finalPaidAmount, amount, null);

    // --- Resolve payment policy name (DB uses payment_policy_name) ---
    let finalPaymentPolicyName = paymentPolicyName || null;

    // Backward-compatible: if frontend sends paymentPolicyId, look up its name
    if (!finalPaymentPolicyName && paymentPolicyId) {
      const { data: policyRow, error: policyErr } = await supabase
        .from('payment_policies')
        .select('name')
        .eq('id', paymentPolicyId)
        .single();

      if (!policyErr && policyRow?.name) {
        finalPaymentPolicyName = policyRow.name;
      } else {
        // Don't fail the whole request; just ignore invalid policyId
        console.warn('paymentPolicyId provided but failed to resolve name:', policyErr);
      }
    }


    // 6. 组织要插入的 payload（注意字段名 ↔ 数据库列名的映射）
    const payload = {
      contract_id: contractId,
      sort_order: finalSortOrder,
      stage_name: stageName || null,
      amount,

      invoice_date: invoiceDate || null,
      invoice_url: invoiceUrl || null,
      payment_policy_name: finalPaymentPolicyName, // ✅ aligns with DB column

      custom_days_offset: customDaysOffset || null,

      due_date: finalDueDate,
      paid_date: paidDate || null,

      direction: direction || contract.direction,
      status: finalStatus,
      paid_amount: finalPaidAmount,

      organization_id: orgId,
    };

    const { data, error } = await supabase
      .from('payment_terms')
      .insert([payload])
      .select('*')
      .single();

    if (error) {
      console.error('Supabase error creating payment term:', error);
      return res.status(500).json({ message: 'Failed to create payment term' });
    }

    // Update contract status based on payment terms
    await updateContractStatus(contractId, orgId);

    return res.status(201).json(data);
  } catch (err) {
    console.error('Unexpected error creating payment term:', err);
    return res.status(500).json({ message: 'Failed to create payment term' });
  }
};

// ✅ PUT /api/contract/:id/payment-terms/:termId → 编辑某条付款条款
const updatePaymentTerm = async (req, res) => {
  const { id: contractId, termId } = req.params;

  try {
    const { orgId } = req.auth;

    // 1. 先查出这条 payment term，确保它属于当前 contract
    const { data: term, error: termError } = await supabase
      .from('payment_terms')
      .select('*')
      .eq('id', termId)
      .eq('contract_id', contractId)
      .eq('organization_id', orgId)
      .single();

    if (termError || !term) {
      console.error('Supabase error fetching payment term:', termError);
      return res.status(404).json({ message: 'Payment term not found for this contract' });
    }

    // 2. 取 body 里的字段（部分更新）
    const {
      sortOrder,
      stageName,
      amount,
      invoiceDate,
      invoiceUrl,
      paymentPolicyId,
      paymentPolicyName,
      customDaysOffset,
      dueDate,
      paidDate,
      direction,
      status,
      paidAmount,
      organizationId,
    } = req.body;

    // ---- 校验 ----

    if (direction !== undefined && !VALID_DIRECTIONS.includes(direction)) {
      return res.status(400).json({ message: 'direction must be RECEIVABLE or PAYABLE' });
    }

    if (status !== undefined && !VALID_PAYMENT_STATUS.includes(status)) {
      return res.status(400).json({ message: 'status must be PENDING, PAID, PARTIAL, or OVERDUE' });
    }

    // amount 显式传 null 会违反 not null 约束，直接拦掉
    if (amount === null) {
      return res.status(400).json({ message: 'amount cannot be null' });
    }

    // 3. 构造 updatePayload（只更新有传的字段）
    const updatePayload = {};

    if (sortOrder !== undefined) updatePayload.sort_order = sortOrder;
    if (stageName !== undefined) updatePayload.stage_name = stageName;
    if (amount !== undefined) updatePayload.amount = amount;

    if (invoiceDate !== undefined) updatePayload.invoice_date = invoiceDate || null;
    if (invoiceUrl !== undefined) updatePayload.invoice_url = invoiceUrl || null;
    // ✅ Align with DB: payment_policy_name
    if (paymentPolicyName !== undefined) {
      updatePayload.payment_policy_name = paymentPolicyName || null;
    } else if (paymentPolicyId !== undefined) {
      // Backward-compatible: resolve name from id
      let resolvedName = null;

      if (paymentPolicyId) {
        const { data: policyRow, error: policyErr } = await supabase
          .from('payment_policies')
          .select('name')
          .eq('id', paymentPolicyId)
          .single();

        if (!policyErr && policyRow?.name) {
          resolvedName = policyRow.name;
        } else {
          console.warn('paymentPolicyId provided but failed to resolve name:', policyErr);
        }
      }

      updatePayload.payment_policy_name = resolvedName; // null if not resolved
    }

    if (customDaysOffset !== undefined) updatePayload.custom_days_offset = customDaysOffset;

    if (paidDate !== undefined) updatePayload.paid_date = paidDate || null;
    if (direction !== undefined) updatePayload.direction = direction;
    if (paidAmount !== undefined) updatePayload.paid_amount = paidAmount;
    if (organizationId !== undefined) updatePayload.organization_id = orgId;

    // Auto-determine status if not explicitly provided or if amount/date changed
    const finalDueDate = updatePayload.due_date !== undefined ? updatePayload.due_date : term.due_date;
    const finalPaidAmount = updatePayload.paid_amount !== undefined ? updatePayload.paid_amount : term.paid_amount;
    const finalAmount = updatePayload.amount !== undefined ? updatePayload.amount : term.amount;

    if (status !== undefined) {
      updatePayload.status = status;
    } else if (paidAmount !== undefined || amount !== undefined || dueDate !== undefined) {
      // Auto-determine status if payment amount, total amount, or due date changed
      updatePayload.status = determinePaymentStatus(finalDueDate, finalPaidAmount, finalAmount, term.status);
    }

    // 4. 处理 due_date 逻辑
    //   规则：
    //   - 如果前端传了 dueDate：直接用（即使是 null）
    //   - 否则，如果 invoiceDate/customDaysOffset 有变化，就用“最新的发票日 + 偏移天数”重新计算
    let finalDueDateAlreadyDecided = false;

    if (dueDate !== undefined) {
      updatePayload.due_date = dueDate || null;
      finalDueDateAlreadyDecided = true;
    }

    if (!finalDueDateAlreadyDecided && (invoiceDate !== undefined || customDaysOffset !== undefined)) {
      // 使用最新的 invoiceDate / customDaysOffset（没传的就沿用旧值）
      const invoiceToUse =
        invoiceDate !== undefined ? invoiceDate : term.invoice_date;
      const offsetToUse =
        customDaysOffset !== undefined ? customDaysOffset : term.custom_days_offset;

      if (invoiceToUse && offsetToUse != null) {
        const base = new Date(invoiceToUse);
        if (!isNaN(base.getTime())) {
          base.setDate(base.getDate() + Number(offsetToUse));
          const computedDueDate = base.toISOString().slice(0, 10);
          updatePayload.due_date = computedDueDate;
        }
      }
      // 如果算不出来（缺字段），那就不动原来的 due_date
    }

    if (Object.keys(updatePayload).length === 0) {
      return res.status(400).json({ message: 'No fields provided to update' });
    }

    // 5. 更新数据库
    const { data, error } = await supabase
      .from('payment_terms')
      .update(updatePayload)
      .eq('id', termId)
      .eq('contract_id', contractId)
      .eq('organization_id', orgId)
      .select('*')
      .single();

    if (error) {
      console.error('Supabase error updating payment term:', error);
      return res.status(500).json({ message: 'Failed to update payment term' });
    }

    if (!data) {
      return res.status(404).json({ message: 'Payment term not found' });
    }

    // Update contract status based on payment terms
    await updateContractStatus(contractId, orgId);

    return res.json(data);
  } catch (err) {
    console.error('Unexpected error updating payment term:', err);
    return res.status(500).json({ message: 'Failed to update payment term' });
  }
};


// 3. 导出函数，给 routes 用
module.exports = {
  getAllContracts,
  getContractById,
  createContract,
  updateContract,
  createPaymentTerm,
  updatePaymentTerm,
};
