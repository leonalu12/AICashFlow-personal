const dayjs = require('dayjs');
const isoWeek = require('dayjs/plugin/isoWeek');
dayjs.extend(isoWeek);

const { supabase } = require('../../config/supabase');
const { getCashflowStats } = require('../cashflowDashboard');
const { geminiConverseText, normalizeGeminiError } = require('./geminiText');
const { buildCashflowInsightPrompt } = require('./cashflowInsightPrompt');

const INSIGHT_CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

// month+strict 的结果缓存 & 并发去重（降低 Gemini 频控概率，保证“生成后稳定”）
const monthInsightCache = new Map(); // key -> { value, expiresAt }
const monthInsightInflight = new Map(); // key -> Promise

function toNumber(x) {
  if (x == null) return 0;
  const n = typeof x === 'number' ? x : parseFloat(String(x));
  return Number.isFinite(n) ? n : 0;
}

function toNullableNumber(x) {
  if (x == null) return null;
  const n = typeof x === 'number' ? x : parseFloat(String(x));
  return Number.isFinite(n) ? n : null;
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
  const baseCashBalance = toNullableNumber(data?.base_cash_balance);
  const minSafeBalance = toNullableNumber(data?.min_safe_balance);
  return {
    organizationName: data?.organization_name || null,
    baseCashBalance,
    minSafeBalance
  };
}

async function fetchPaymentTermsForInsight(orgId, startDate, endDate, today, upcomingEndDate) {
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

  // 2) Upcoming due：未来 30 天内（含）即将到期且未结算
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
    .lte('due_date', upcomingEndDate)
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

async function computeInsightInputs({ orgId, timeframe }) {
  const { start, end, label: timeframeLabel } = getDateRange(timeframe);
  const startDate = start.format('YYYY-MM-DD');
  const endDate = end.format('YYYY-MM-DD');
  const today = dayjs().format('YYYY-MM-DD');
  const upcomingEndDate = dayjs().add(30, 'day').format('YYYY-MM-DD');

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
  const payments = await fetchPaymentTermsForInsight(orgId, startDate, endDate, today, upcomingEndDate);

  const openOverdueSummary = summarizeOutstanding(payments.openOverdue);
  const upcomingDueSummary = summarizeOutstanding(payments.upcomingDue);
  const paidCashSummary = summarizePaidCash(payments.paidInPeriod);
  const paidLateCashSummary = summarizePaidCash(payments.paidLateInPeriod);

  const metrics = {
    period_summary: summary,
    cash_safety: {
      base_cash_balance: org.baseCashBalance,
      min_safe_balance: org.minSafeBalance,
      buffer: org.baseCashBalance != null && org.minSafeBalance != null ? (org.baseCashBalance - org.minSafeBalance) : null
    },
    open_overdue: {
      definition: 'not fully paid and today > due_date (outstanding amount)',
      count: payments.openOverdue.length,
      total_outstanding_amount: openOverdueSummary.total,
      by_direction: openOverdueSummary.byDirection
    },
    upcoming_due: {
      definition: `not fully paid and due_date within [today, today+30d] (outstanding amount), upcoming_end=${upcomingEndDate}`,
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

  return {
    timeframeLabel,
    dateRange: { startDate, endDate, today },
    metrics,
    lists,
    // 有些地方还需要这些
    summary,
    org,
    startDate,
    endDate
  };
}

async function getCashflowInsightPrompt({ orgId, timeframe }) {
  const { timeframeLabel, dateRange, metrics, lists } = await computeInsightInputs({ orgId, timeframe });
  const prompt = buildCashflowInsightPrompt({
    timeframe: timeframeLabel,
    dateRange,
    metrics,
    lists
  });

  return {
    prompt,
    meta: {
      orgId,
      timeframe,
      generatedAt: new Date().toISOString()
    }
  };
}

async function generateGeminiInsight({ orgId, timeframe }) {
  const {
    timeframeLabel,
    metrics,
    lists,
    dateRange
  } = await computeInsightInputs({ orgId, timeframe });

  const prompt = buildCashflowInsightPrompt({
    timeframe: timeframeLabel,
    dateRange,
    metrics,
    lists
  });

  const isTooShort = (t) => {
    const s = String(t || '').trim();
    if (!s) return true;
    if (s === 'ERROR: INCOMPLETE_OUTPUT') return true;
    // Must include Action Plan section and have some reasonable length
    if (!/Action Plan:/i.test(s)) return true;
    if (s.length < 400) return true;
    return false;
  };

  try {
    // 1) fast + cheap attempt (flash)
    let text = await geminiConverseText({
      prompt,
      model: process.env.GEMINI_TEXT_MODEL || 'gemini-1.5-flash',
      temperature: 0.2,
      maxTokens: 1400
    });

    // 2) If output is suspiciously short/incomplete, retry with a stronger model
    if (isTooShort(text)) {
      const retryPrompt =
        `${prompt}\n\n` +
        `Your previous answer was incomplete. Start over and fully comply with the Rules. ` +
        `Make sure to include 6-10 "* " bullets and an "Action Plan:" with exactly 4 "- " bullets.`;

      text = await geminiConverseText({
        prompt: retryPrompt,
        model: process.env.GEMINI_INSIGHT_MODEL || 'gemini-1.5-pro',
        temperature: 0.2,
        maxTokens: 2000
      });
    }

    return {
      text,
      meta: {
        orgId,
        timeframe,
        generatedAt: new Date().toISOString(),
        mode: 'gemini'
      }
    };
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

async function getCashflowInsight({ orgId, timeframe, force = false }) {
  const { start } = getDateRange(timeframe);
  const startDate = start.format('YYYY-MM-DD');

  // month：优先返回缓存/复用并发请求，避免多次击穿模型
  if (timeframe === 'month') {
    const cacheKey = `${orgId}:month:${startDate}`;
    if (!force) {
      const cached = monthInsightCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.value;
      }
      const inflight = monthInsightInflight.get(cacheKey);
      if (inflight) {
        return await inflight;
      }
    }

    const promise = (async () => {
      try {
        const result = await generateGeminiInsight({ orgId, timeframe });
        const expiresAt = Date.now() + INSIGHT_CACHE_TTL_MS; // 统一 14 天缓存
        monthInsightCache.set(cacheKey, { value: result, expiresAt });
        return result;
      } finally {
        // 避免并发覆盖时，旧 promise 把新 inflight 删掉
        if (monthInsightInflight.get(cacheKey) === promise) {
          monthInsightInflight.delete(cacheKey);
        }
      }
    })();

    monthInsightInflight.set(cacheKey, promise);
    return await promise;
  }

  // 其他 timeframe：不做缓存，但仍只走真实模型
  return await generateGeminiInsight({ orgId, timeframe });
}

module.exports = {
  getCashflowInsight,
  getCashflowInsightPrompt
};

