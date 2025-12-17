const dayjs = require('dayjs');
const isoWeek = require('dayjs/plugin/isoWeek');
dayjs.extend(isoWeek);

const { supabase } = require('../../config/supabase');
const { getCashflowStats } = require('../cashflowDashboard');
const { bedrockConverseText } = require('./bedrockText');
const { buildCashflowInsightPrompt } = require('./cashflowInsightPrompt');

function toNumber(x) {
  if (x == null) return 0;
  const n = typeof x === 'number' ? x : parseFloat(String(x));
  return Number.isFinite(n) ? n : 0;
}

function getOutstandingAmount(p) {
  const amount = toNumber(p?.amount);
  const paidAmount = toNumber(p?.paid_amount);
  // PARTIAL：按未结算余额算（避免把已付部分重复计入未来压力/风险）
  if ((p?.status || '').toUpperCase() === 'PARTIAL') {
    return Math.max(amount - paidAmount, 0);
  }
  // 其他未付：默认按全额
  return amount;
}

function getPaidCashAmount(p) {
  // 现金流发生以实际支付金额为准（paid_amount 优先）
  const paidAmount = toNumber(p?.paid_amount);
  if (paidAmount > 0) return paidAmount;
  return toNumber(p?.amount);
}

function getDateRange(timeframe) {
  const now = dayjs();
  if (timeframe === 'week') {
    return {
      start: now.startOf('isoWeek'),
      end: now.endOf('isoWeek'),
      label: 'Week'
    };
  }
  if (timeframe === 'month') {
    return {
      start: now.startOf('month'),
      end: now.endOf('month'),
      label: 'Month'
    };
  }
  if (timeframe === 'year') {
    return {
      start: now.startOf('year'),
      end: now.endOf('year'),
      label: 'Year'
    };
  }
  throw new Error('Invalid timeframe');
}

async function fetchOrgSettings(orgId) {
  const { data, error } = await supabase
    .from('organizations')
    .select('base_cash_balance, min_safe_balance, organization_name')
    .eq('id', orgId)
    .single();

  if (error) throw error;
  return {
    organizationName: data?.organization_name || null,
    baseCashBalance: toNumber(data?.base_cash_balance),
    minSafeBalance: toNumber(data?.min_safe_balance)
  };
}

async function fetchPaymentTermsForInsight(orgId, startDate, endDate, today) {
  // 1) Open overdue：未结算 + 已过 due_date（今天 > due_date）
  const { data: openOverdue, error: openOverdueError } = await supabase
    .from('payment_terms')
    .select(
      `
      id,
      due_date,
      paid_date,
      amount,
      paid_amount,
      status,
      direction,
      stage_name,
      invoice_date,
      contracts(
        contract_number,
        title,
        customers(customer_name),
        projects(project_name)
      )
    `
    )
    .eq('organization_id', orgId)
    .neq('status', 'PAID') // 包含 NULL/PENDING/PARTIAL/OVERDUE
    .not('due_date', 'is', null)
    .lt('due_date', today)
    .order('due_date', { ascending: true })
    .limit(50);

  if (openOverdueError) throw openOverdueError;

  // 2) Upcoming due：本周期内（今天到周期末）即将到期且未结算
  const { data: upcomingDue, error: upcomingDueError } = await supabase
    .from('payment_terms')
    .select(
      `
      id,
      due_date,
      paid_date,
      amount,
      paid_amount,
      status,
      direction,
      stage_name,
      invoice_date,
      contracts(
        contract_number,
        title,
        customers(customer_name),
        projects(project_name)
      )
    `
    )
    .eq('organization_id', orgId)
    .neq('status', 'PAID')
    .not('due_date', 'is', null)
    .gte('due_date', today)
    .lte('due_date', endDate)
    .order('due_date', { ascending: true })
    .limit(50);

  if (upcomingDueError) throw upcomingDueError;

  // 3) Paid/Partial within period：用于解释本周期现金流（实际发生的收/付）
  const { data: paidInPeriod, error: paidError } = await supabase
    .from('payment_terms')
    .select(
      `
      id,
      due_date,
      paid_date,
      amount,
      paid_amount,
      status,
      direction,
      stage_name,
      invoice_date,
      contracts(
        contract_number,
        title,
        customers(customer_name),
        projects(project_name)
      )
    `
    )
    .eq('organization_id', orgId)
    .not('paid_date', 'is', null)
    .gte('paid_date', startDate)
    .lte('paid_date', endDate)
    .in('status', ['PAID', 'PARTIAL'])
    .order('paid_date', { ascending: true })
    .limit(50);

  if (paidError) throw paidError;

  // 4) Paid late：paid_date > due_date（已付款但晚付，属于履约/回款管理信号）
  const paidLateInPeriod = (paidInPeriod || []).filter((p) => {
    if (!p?.due_date || !p?.paid_date) return false;
    return dayjs(p.paid_date).isAfter(dayjs(p.due_date), 'day');
  });

  return {
    openOverdue: openOverdue || [],
    upcomingDue: upcomingDue || [],
    paidInPeriod: paidInPeriod || [],
    paidLateInPeriod
  };
}

function summarizeOutstanding(payments) {
  const sumByDirection = (payments || []).reduce(
    (acc, p) => {
      const dir = p?.direction || 'UNKNOWN';
      const amount = getOutstandingAmount(p);
      acc.total += amount;
      acc.byDirection[dir] = (acc.byDirection[dir] || 0) + amount;
      return acc;
    },
    { total: 0, byDirection: {} }
  );
  return sumByDirection;
}

function summarizePaidCash(payments) {
  const sumByDirection = (payments || []).reduce(
    (acc, p) => {
      const dir = p?.direction || 'UNKNOWN';
      const amount = getPaidCashAmount(p);
      acc.total += amount;
      acc.byDirection[dir] = (acc.byDirection[dir] || 0) + amount;
      return acc;
    },
    { total: 0, byDirection: {} }
  );
  return sumByDirection;
}

function pickTop(payments, n) {
  return (payments || [])
    .slice(0, n)
    .map((p) => ({
      direction: p?.direction || null,
      status: p?.status || null,
      amount: toNumber(p?.amount),
      paid_amount: toNumber(p?.paid_amount),
      outstanding_amount: getOutstandingAmount(p),
      paid_cash_amount: getPaidCashAmount(p),
      due_date: p?.due_date || null,
      paid_date: p?.paid_date || null,
      invoice_date: p?.invoice_date || null,
      stage_name: p?.stage_name || null,
      contract_number: p?.contracts?.contract_number || null,
      contract_title: p?.contracts?.title || null,
      customer_name: p?.contracts?.customers?.customer_name || null,
      project_name: p?.contracts?.projects?.project_name || null
    }));
}

function mockInsightText({ timeframeLabel, summary, org, overdueCount, overdueAmount, upcomingCount, upcomingAmount }) {
  const trend = summary.net >= 0 ? 'positive' : 'negative';
  const liquidity = org.baseCashBalance - org.minSafeBalance;
  return [
    `AI Performance Analysis (${timeframeLabel})`,
    `- Net cash flow is ${trend}: inflow ${summary.inflow.toFixed(0)}, outflow ${summary.outflow.toFixed(0)}, net ${summary.net.toFixed(0)}.`,
    `- Overdue items: ${overdueCount} (total ${overdueAmount.toFixed(0)}).`,
    `- Upcoming due within period: ${upcomingCount} (total ${upcomingAmount.toFixed(0)}).`,
    `- Cash buffer vs min safe balance: ${(liquidity).toFixed(0)}.`,
    '',
    'Action Plan:',
    '- Chase top overdue receivables first; agree a payment date.',
    '- Review upcoming payables and reschedule non-critical ones if needed.',
    '- Track large payments (top 5) daily to avoid liquidity surprises.'
  ].join('\n');
}

async function getCashflowInsight({ orgId, timeframe }) {
  const { start, end, label: timeframeLabel } = getDateRange(timeframe);
  const startDate = start.format('YYYY-MM-DD');
  const endDate = end.format('YYYY-MM-DD');
  const today = dayjs().format('YYYY-MM-DD');

  // 1) 图表汇总（已有 RPC，复用）
  const stats = await getCashflowStats({ org_id: orgId, timeframe });
  const summary = {
    inflow: toNumber(stats?.periodSummary?.inflow),
    outflow: toNumber(stats?.periodSummary?.outflow),
    net: toNumber(stats?.periodSummary?.net)
  };

  // 2) 组织安全现金线
  const org = await fetchOrgSettings(orgId);

  // 3) 付款条款（逾期/即将到期/本周期已支付）
  const payments = await fetchPaymentTermsForInsight(orgId, startDate, endDate, today);

  const openOverdueSummary = summarizeOutstanding(payments.openOverdue);
  const upcomingDueSummary = summarizeOutstanding(payments.upcomingDue);
  const paidCashSummary = summarizePaidCash(payments.paidInPeriod);
  const paidLateCashSummary = summarizePaidCash(payments.paidLateInPeriod);

  const metrics = {
    period_summary: summary,
    cash_safety: {
      base_cash_balance: org.baseCashBalance,
      min_safe_balance: org.minSafeBalance,
      buffer: org.baseCashBalance - org.minSafeBalance
    },
    open_overdue: {
      definition: 'not fully paid and today > due_date (outstanding amount)',
      count: payments.openOverdue.length,
      total_outstanding_amount: openOverdueSummary.total,
      by_direction: openOverdueSummary.byDirection
    },
    upcoming_due: {
      definition: 'not fully paid and due_date within [today, period_end] (outstanding amount)',
      count: payments.upcomingDue.length,
      total_outstanding_amount: upcomingDueSummary.total,
      by_direction: upcomingDueSummary.byDirection
    },
    paid_in_period: {
      count: payments.paidInPeriod.length,
      total_cash_amount: paidCashSummary.total,
      by_direction: paidCashSummary.byDirection
    },
    paid_late_in_period: {
      definition: 'paid_date > due_date (cash amount)',
      count: payments.paidLateInPeriod.length,
      total_cash_amount: paidLateCashSummary.total,
      by_direction: paidLateCashSummary.byDirection
    }
  };

  const lists = {
    top_open_overdue: pickTop(payments.openOverdue, 5),
    top_upcoming_due: pickTop(payments.upcomingDue, 5),
    top_paid_late: pickTop(payments.paidLateInPeriod, 5),
    top_paid_in_period: pickTop(payments.paidInPeriod, 5)
  };

  // 4) Mock / 无模型：返回规则化文案（保证功能可用）
  // 注意：Insight 不依赖合同提取的 BEDROCK_MODEL_ID；这里仅在显式开启 MOCK 时走 mock
  if (process.env.MOCK_INSIGHT === 'true') {
    return {
      text: mockInsightText({
        timeframeLabel,
        summary,
        org,
        overdueCount: metrics.open_overdue.count,
        overdueAmount: metrics.open_overdue.total_outstanding_amount,
        upcomingCount: metrics.upcoming_due.count,
        upcomingAmount: metrics.upcoming_due.total_outstanding_amount
      }),
      meta: {
        orgId,
        timeframe,
        generatedAt: new Date().toISOString(),
        mode: 'mock'
      }
    };
  }

  const prompt = buildCashflowInsightPrompt({
    timeframe: timeframeLabel,
    dateRange: { startDate, endDate, today },
    metrics,
    lists
  });

  try {
    const text = await bedrockConverseText({
      prompt,
      temperature: 0.2,
      maxTokens: 900
    });

    return {
      text,
      meta: {
        orgId,
        timeframe,
        generatedAt: new Date().toISOString(),
        mode: 'bedrock'
      }
    };
  } catch (err) {
    // Bedrock 失败时降级到 mock 文案，避免前端崩
    const fallback = mockInsightText({
      timeframeLabel,
      summary,
      org,
      overdueCount: metrics.open_overdue.count,
      overdueAmount: metrics.open_overdue.total_outstanding_amount,
      upcomingCount: metrics.upcoming_due.count,
      upcomingAmount: metrics.upcoming_due.total_outstanding_amount
    });

    return {
      text: fallback,
      meta: {
        orgId,
        timeframe,
        generatedAt: new Date().toISOString(),
        mode: 'mock',
        bedrock_error: err?.message ? String(err.message) : String(err)
      }
    };
  }
}

module.exports = {
  getCashflowInsight
};

