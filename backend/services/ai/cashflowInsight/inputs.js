const dayjs = require('dayjs');

const { getCashflowStats } = require('../../cashflowDashboard');
const { getDateRange } = require('./dateRange');
const { toNumber } = require('./numbers');
const { fetchOrgSettings, fetchPaymentTermsForInsight, tryFetchAggregatesViaRpc } = require('./queries');
const { buildAggregatedListsFromPayments } = require('./aggregation');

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

  // 3) 聚合输入：优先 RPC（数据库侧聚合），否则回退到明细 + 后端聚合
  let agg = null;
  const rpcRes = await tryFetchAggregatesViaRpc({ orgId, today, upcomingEndDate, startDate, endDate });
  if (rpcRes.ok) {
    agg = rpcRes.data;
  } else {
    const payments = await fetchPaymentTermsForInsight(orgId, startDate, endDate, today, upcomingEndDate);
    agg = buildAggregatedListsFromPayments({
      openOverdue: payments.openOverdue,
      upcomingDue: payments.upcomingDue,
      paidInPeriod: payments.paidInPeriod
    });
  }

  const metrics = {
    period_summary: summary,
    cash_safety: {
      base_cash_balance: org.baseCashBalance,
      min_safe_balance: org.minSafeBalance,
      buffer: org.baseCashBalance != null && org.minSafeBalance != null ? (org.baseCashBalance - org.minSafeBalance) : null
    },
    open_overdue: {
      definition: 'open overdue starts when today >= due_date + 1 day (date-based), outstanding amount',
      ...(agg?.open_overdue || {})
    },
    upcoming_due: {
      definition: `not fully paid and due_date within [today, today+30d], upcoming_end=${upcomingEndDate}`,
      ...(agg?.upcoming_due || {})
    },
    paid_late_in_period: {
      ...(agg?.paid_late_in_period || {})
    },
    payables_paid_in_period: {
      ...(agg?.payables_paid_in_period || {})
    },
    terms: {
      ...(agg?.terms || {})
    }
  };

  // lists 字段保留，但不再塞“整段明细”，只放聚合出来的 TopN（更省 token）
  const lists = {
    open_overdue_top_customers: metrics.open_overdue?.top_customers || [],
    open_overdue_top_items: metrics.open_overdue?.top_items || [],
    upcoming_due_top_items: metrics.upcoming_due?.top_items || [],
    upcoming_payables_category_sums: metrics.upcoming_due?.payables_category_sums || [],
    upcoming_payables_top_counterparties: metrics.upcoming_due?.payables_top_counterparties || [],
    paid_late_top_items: metrics.paid_late_in_period?.top_items || [],
    terms_by_direction: metrics.terms?.by_direction || [],
    payables_paid_category_sums: metrics.payables_paid_in_period?.category_sums || [],
    payables_paid_top_counterparties: metrics.payables_paid_in_period?.top_counterparties || []
  };

  const fmtMoney = (n) => {
    const x = Number(n || 0);
    return `$${Math.round(x).toLocaleString('en-US')}`;
  };
  const pct = (x) => {
    const v = Number(x || 0);
    return `${(v * 100).toFixed(1)}%`;
  };

  // Fixed vs Variable (paid payables, keyword-based category mapping)
  const fixedCategories = new Set([
    'RENT_LEASE',
    'SALARY_WAGES',
    'TAX',
    'UTILITIES',
    'INSURANCE',
    'LOAN_INTEREST',
    'SOFTWARE_SUBS'
  ]);
  const paidCats = lists.payables_paid_category_sums || [];
  const paidFixedTotal = paidCats
    .filter((x) => fixedCategories.has(String(x?.category || '').toUpperCase()))
    .reduce((sum, x) => sum + Number(x?.cash_amount || 0), 0);
  const paidVarTotal = paidCats
    .filter((x) => !fixedCategories.has(String(x?.category || '').toUpperCase()))
    .reduce((sum, x) => sum + Number(x?.cash_amount || 0), 0);
  const paidTotal = paidFixedTotal + paidVarTotal;

  // Evidence lines are NOT shown in UI; only fed to the model to ground analysis (token-efficient).
  const evidenceLines = (() => {
    const out = [];
    const overdueTotal = metrics?.open_overdue?.total_outstanding_amount ?? 0;
    const overdueByDir = metrics?.open_overdue?.by_direction || {};
    const overdueIn = overdueByDir.RECEIVABLE ?? overdueByDir.receivable ?? 0;
    const overdueOut = overdueByDir.PAYABLE ?? overdueByDir.payable ?? 0;
    const top5 = metrics?.open_overdue?.top5_concentration || {};
    const riskShare = metrics?.open_overdue?.risk_bucket_share_61_90_plus;

    out.push(`E1 Open overdue total (outstanding): ${fmtMoney(overdueTotal)} (AR=${fmtMoney(overdueIn)}, AP=${fmtMoney(overdueOut)}).`);
    if (top5 && (top5.receivable != null || top5.all != null)) {
      out.push(`E2 Top-5 concentration (open overdue): all=${pct(top5.all)}, receivable=${pct(top5.receivable)}, payable=${pct(top5.payable)}.`);
    }
    if (riskShare != null) {
      out.push(`E3 High-risk aging share (61–90 + 90+): ${pct(riskShare)} of open overdue.`);
    }

    const topCust = (lists.open_overdue_top_customers || [])[0];
    if (topCust?.customer_name) {
      out.push(`E4 Largest open overdue counterparty: ${topCust.customer_name} (${fmtMoney(topCust.outstanding_amount)}; direction=${topCust.direction}).`);
    }

    const topOverdueItem = (lists.open_overdue_top_items || [])[0];
    if (topOverdueItem?.contract_title || topOverdueItem?.contract_number) {
      out.push(
        `E5 Largest overdue item: ${topOverdueItem.contract_title || topOverdueItem.contract_number} (${fmtMoney(topOverdueItem.outstanding_amount)}; overdue_days=${topOverdueItem.overdue_days}).`
      );
    }

    const upPayCats = lists.upcoming_payables_category_sums || [];
    if (upPayCats.length > 0) {
      out.push(`E6 Upcoming payables (next 30d) top category: ${upPayCats[0].category} ${fmtMoney(upPayCats[0].outstanding_amount)}.`);
    } else {
      out.push(`E6 Upcoming payables (next 30d) top category: none.`);
    }

    const terms = (lists.terms_by_direction || []).find((x) => String(x?.direction || '').toUpperCase() === 'RECEIVABLE')
      || (lists.terms_by_direction || [])[0];
    if (terms?.term_days_actual_p90 != null) {
      out.push(`E7 Terms (RECEIVABLE) p90 actual=${Math.round(Number(terms.term_days_actual_p90 || 0))}d, p90 variance=${Math.round(Number(terms.term_variance_p90 || 0))}d.`);
    } else {
      out.push(`E7 Terms: unavailable (missing invoice_date/policy mapping).`);
    }

    const paidLateTop = (lists.paid_late_top_items || [])[0];
    if (paidLateTop?.days_late != null) {
      out.push(
        `E8 Paid-late example: ${paidLateTop.contract_title || paidLateTop.contract_number || paidLateTop.customer_name || 'item'} (late=${paidLateTop.days_late}d; cash=${fmtMoney(paidLateTop.paid_cash_amount)}; direction=${paidLateTop.direction}).`
      );
    }

    if (paidTotal > 0) {
      out.push(
        `E9 Paid payables split (this period, cash): fixed=${fmtMoney(paidFixedTotal)} (${pct(paidFixedTotal / paidTotal)}), variable=${fmtMoney(paidVarTotal)} (${pct(paidVarTotal / paidTotal)}).`
      );
    } else {
      out.push(`E9 Paid payables split (this period, cash): unavailable (no payables paid in period).`);
    }

    return out.slice(0, 15);
  })();

  return {
    timeframeLabel,
    dateRange: { startDate, endDate, today },
    metrics,
    lists,
    evidenceLines,
    summary,
    org,
    startDate,
    endDate
  };
}

module.exports = {
  computeInsightInputs
};

