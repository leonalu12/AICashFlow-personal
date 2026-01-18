const dayjs = require('dayjs');
const { getDateRange } = require('./dateRange');
const { fetchPaymentTermsForInsight } = require('./queries');

function toNumber(x) {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function getOutstandingAmount(p) {
  const amount = toNumber(p?.amount);
  const paid = toNumber(p?.paid_amount);
  return Math.max(amount - paid, 0);
}

function groupByContract(items, { today }) {
  const map = new Map();
  for (const it of items || []) {
    const c = it?.contracts || {};
    const contractId = c?.id || null;
    const key = contractId || `${c?.contract_number || ''}||${c?.title || ''}||${c?.customers?.customer_name || ''}`;
    const prev =
      map.get(key) || {
        contractId,
        contractNumber: c?.contract_number || null,
        contractTitle: c?.title || null,
        customerName: c?.customers?.customer_name || null,
        customerId: c?.customers?.id || null,
        projectName: c?.projects?.project_name || null,
        invoices: [],
        invoiceCount: 0,
        totalOutstanding: 0
      };

    const due = it?.due_date ? String(it.due_date) : null;
    const paidDate = it?.paid_date ? String(it.paid_date) : null;
    const invoiceDate = it?.invoice_date ? String(it.invoice_date) : null;
    const outstanding = getOutstandingAmount(it);
    const overdueDays =
      due && today && dayjs(today).isAfter(dayjs(due), 'day') ? dayjs(today).diff(dayjs(due), 'day') : null;
    const daysUntilDue = due && today ? dayjs(due).diff(dayjs(today), 'day') : null;

    prev.invoices.push({
      id: it?.id,
      direction: it?.direction || null,
      status: it?.status || null,
      stageName: it?.stage_name || null,
      invoiceDate,
      dueDate: due,
      paidDate,
      amount: toNumber(it?.amount),
      paidAmount: toNumber(it?.paid_amount),
      outstandingAmount: outstanding,
      overdueDays,
      daysUntilDue
    });
    prev.invoiceCount += 1;
    prev.totalOutstanding += outstanding;
    map.set(key, prev);
  }

  return Array.from(map.values())
    .map((c) => ({
      ...c,
      invoices: c.invoices
        .slice()
        .sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || '')))
    }))
    .sort((a, b) => b.totalOutstanding - a.totalOutstanding);
}

async function getCashflowInsightItems({ orgId, timeframe, moduleKey }) {
  const { start, end } = getDateRange(timeframe);
  const startDate = start.format('YYYY-MM-DD');
  const endDate = end.format('YYYY-MM-DD');
  const today = dayjs().format('YYYY-MM-DD');
  const upcomingEndDate = dayjs().add(30, 'day').format('YYYY-MM-DD');

  // Items panel needs better coverage than the insight prompt (token-limited),
  // so we fetch a larger window of records.
  const payments = await fetchPaymentTermsForInsight(orgId, startDate, endDate, today, upcomingEndDate, { limit: 500 });

  const openOverdue = (payments.openOverdue || []).filter((p) => String(p?.direction || '').toUpperCase() === 'RECEIVABLE');
  const upcomingPayables = (payments.upcomingDue || []).filter((p) => String(p?.direction || '').toUpperCase() === 'PAYABLE');
  const paidPayables = (payments.paidInPeriod || []).filter((p) => String(p?.direction || '').toUpperCase() === 'PAYABLE');

  let items = [];
  if (moduleKey === 'ar_overdue') items = openOverdue;
  else if (moduleKey === 'ap_next30') items = upcomingPayables;
  else if (moduleKey === 'aging_ar') items = openOverdue;
  else if (moduleKey === 'fixed_variable') items = paidPayables;
  else if (moduleKey === 'action_plan') items = [...openOverdue, ...upcomingPayables];
  else items = [];

  const contracts = groupByContract(items, { today });
  const invoiceCount = (items || []).length;
  const contractCount = contracts.length;

  return {
    moduleKey,
    timeframe,
    today,
    invoiceCount,
    contractCount,
    contracts
  };
}

async function getCashflowInsightItemsSummary({ orgId, timeframe }) {
  const { start, end } = getDateRange(timeframe);
  const startDate = start.format('YYYY-MM-DD');
  const endDate = end.format('YYYY-MM-DD');
  const today = dayjs().format('YYYY-MM-DD');
  const upcomingEndDate = dayjs().add(30, 'day').format('YYYY-MM-DD');

  const payments = await fetchPaymentTermsForInsight(orgId, startDate, endDate, today, upcomingEndDate, { limit: 500 });

  const openOverdueAR = (payments.openOverdue || []).filter((p) => String(p?.direction || '').toUpperCase() === 'RECEIVABLE');
  const upcomingPayables = (payments.upcomingDue || []).filter((p) => String(p?.direction || '').toUpperCase() === 'PAYABLE');
  const paidPayables = (payments.paidInPeriod || []).filter((p) => String(p?.direction || '').toUpperCase() === 'PAYABLE');

  const arContracts = groupByContract(openOverdueAR, { today });
  const apContracts = groupByContract(upcomingPayables, { today });
  const paidContracts = groupByContract(paidPayables, { today });
  const actionContracts = groupByContract([...openOverdueAR, ...upcomingPayables], { today });

  return {
    timeframe,
    today,
    modules: {
      ar_overdue: { invoiceCount: openOverdueAR.length, contractCount: arContracts.length },
      ap_next30: { invoiceCount: upcomingPayables.length, contractCount: apContracts.length },
      aging_ar: { invoiceCount: openOverdueAR.length, contractCount: arContracts.length },
      fixed_variable: { invoiceCount: paidPayables.length, contractCount: paidContracts.length },
      action_plan: { invoiceCount: openOverdueAR.length + upcomingPayables.length, contractCount: actionContracts.length }
    }
  };
}

module.exports = {
  getCashflowInsightItems,
  getCashflowInsightItemsSummary
};

