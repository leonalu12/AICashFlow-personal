const { geminiConverseText, normalizeGeminiError } = require('../geminiText');
const { computeInsightInputs } = require('./inputs');
const { getDateRange } = require('./dateRange');
const {
  buildArOverduePrompt,
  buildApNext30Prompt,
  buildArAgingPrompt,
  buildFixedVariablePrompt,
  buildActionAndRiskPrompt
} = require('./modulePromptBuilder');

const INSIGHT_CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

// month+strict 的结果缓存 & 并发去重（降低 Gemini 频控概率，保证“生成后稳定”）
const monthInsightCache = new Map(); // key -> { value, expiresAt }
const monthInsightInflight = new Map(); // key -> Promise

function isIncompleteInsightText(t) {
  const s = String(t || '').trim();
  if (!s) return true;
  if (s === 'ERROR: INCOMPLETE_OUTPUT') return true;
  // For the modular format, require the key sections to exist.
  if (!/Action Plan\b/i.test(s)) return true;
  if (!/To Collect\b/i.test(s)) return true;
  if (!/To Pay\b/i.test(s)) return true;
  if (!/Risk Watchlist\b/i.test(s)) return true;
  if (s.length < 220) return true;
  return false;
}

function normalizeInsightText(raw) {
  let s = String(raw || '');
  // Strip simple markdown bold markers which sometimes leak into plain text
  s = s.replace(/\*\*(.+?)\*\*/g, '$1');

  // Drop common preamble lines like "Okay, here's..." to keep UI clean
  s = s.replace(/^\s*(okay|alright)[^\n]*\n+/i, '');
  s = s.replace(/^\s*here'?s[^\\n]*\n+/i, '');

  // Normalize headings (allow fullwidth colon)
  s = s.replace(/^\s*Action Plan\s*[:：]?\s*$/gim, 'Action Plan:');
  s = s.replace(/^\s*To Collect\s*\(?.*?\)?\s*[:：]?\s*$/gim, (m) => (m.toLowerCase().includes('collect') ? 'To Collect (AR - Top 3):' : m));
  s = s.replace(/^\s*To Pay\s*\(?.*?\)?\s*[:：]?\s*$/gim, (m) => (m.toLowerCase().includes('pay') ? 'To Pay (AP - Top 3 due in next 30 days):' : m));
  s = s.replace(/^\s*Risk Watchlist\s*[:：]?\s*$/gim, 'Risk Watchlist:');

  // Normalize bullet prefixes without truncating count
  s = s
    .split(/\r?\n/)
    .map((line) => {
      const t = line.trimEnd();
      const trimmed = t.trimStart();
      const m =
        trimmed.match(/^[-–—•*▪▫]\s+(.+)$/) ||
        trimmed.match(/^\d+[.)]\s+(.+)$/);
      if (m && m[1]) return `- ${m[1].trim()}`;
      return t;
    })
    .join('\n')
    .trim();

  return s;
}

function hasEnoughNumericEvidence(text) {
  // Rough heuristic: require multiple numbers to appear in the analysis body
  const head = String(text || '').split(/Action Plan:/i)[0] || '';
  const nums = head.match(/[\d]+(?:[.,][\d]+)*/g) || [];
  return nums.length >= 6;
}

function hasRequiredEvidenceMarkers(text) {
  const head = String(text || '').split(/Action Plan:/i)[0] || '';
  const hasTop5 = /top\s*[- ]?\s*5/i.test(head) || /top5/i.test(head);
  const hasRiskBucket = /(61\s*[-–]\s*90|90\+|61-90\+|risk_bucket)/i.test(head);
  const hasTerms = /\bterm(s)?\b/i.test(head) || /\bp90\b/i.test(head);
  const hasUpcomingPayables = /(upcoming|next)\s+\d+\s+days/i.test(head) || /upcoming_due/i.test(head) || /\bpayable(s)?\b/i.test(head);
  return hasTop5 && hasRiskBucket && hasTerms && hasUpcomingPayables;
}

function fmtMoney(n) {
  return `$${Math.round(Number(n || 0)).toLocaleString('en-US')}`;
}

function buildArOverdueDeterministic({ metrics }) {
  const ov = metrics?.open_overdue || {};
  const byDir = ov?.by_direction || {};
  const ovAR = byDir.RECEIVABLE ?? byDir.receivable ?? 0;

  const topItems = Array.isArray(ov?.top_items) ? ov.top_items : [];
  const topByAmount = topItems
    .filter((it) => String(it?.direction || '').toUpperCase() === 'RECEIVABLE')
    .slice()
    .sort((a, b) => Number(b?.outstanding_amount ?? 0) - Number(a?.outstanding_amount ?? 0))
    .slice(0, 3);

  const topByOverdue = (Array.isArray(ov?.top_items_by_overdue_days) ? ov.top_items_by_overdue_days : [])
    .filter((it) => String(it?.direction || '').toUpperCase() === 'RECEIVABLE')
    .slice()
    .sort((a, b) => {
      const da = Number(a?.overdue_days ?? 0);
      const db = Number(b?.overdue_days ?? 0);
      if (db !== da) return db - da;
      return Number(b?.outstanding_amount ?? 0) - Number(a?.outstanding_amount ?? 0);
    })
    .slice(0, 3);

  const fmtItem = (it, idx) => {
    const name = it?.customer_name || it?.contract_title || it?.contract_number || 'UNMAPPED_COUNTERPARTY';
    const money = fmtMoney(it?.outstanding_amount);
    const due = it?.due_date ? String(it.due_date) : 'n/a';
    const days = it?.overdue_days != null ? `${Math.round(Number(it.overdue_days))} days` : 'n/a';
    return `  - ${idx + 1}) ${name} — ${money} (due ${due}, overdue ${days})`;
  };

  const lines = [];
  lines.push(`1. Open overdue: ${fmtMoney(ovAR)}`);

  lines.push(`2. AR overdue top 3 invoices by outstanding:`);
  if (topByAmount.length) lines.push(...topByAmount.map((it, i) => fmtItem(it, i)));
  else lines.push('  - None identified from evidence.');

  lines.push(`3. AR overdue oldest top 3 invoices:`);
  if (topByOverdue.length) lines.push(...topByOverdue.map((it, i) => fmtItem(it, i)));
  else lines.push('  - None identified from evidence.');

  return lines.join('\n');
}

function buildApNext30Deterministic({ metrics }) {
  const up = metrics?.upcoming_due || {};
  const byDir = up?.by_direction || {};
  const upAP = byDir.PAYABLE ?? byDir.payable ?? 0;
  const missingDue = Number(up?.missing_due_date_payables_count || 0) || 0;

  const topItems = Array.isArray(up?.top_items) ? up.top_items : [];
  const topByAmount = topItems
    .filter((it) => String(it?.direction || '').toUpperCase() === 'PAYABLE')
    .filter((it) => it?.due_date) // defensive: missing due_date are excluded from the scope
    .slice()
    .sort((a, b) => Number(b?.outstanding_amount ?? 0) - Number(a?.outstanding_amount ?? 0))
    .slice(0, 3);

  const urgentItems = (Array.isArray(up?.top_items_by_due_date) ? up.top_items_by_due_date : topItems)
    .filter((it) => String(it?.direction || '').toUpperCase() === 'PAYABLE')
    .filter((it) => it?.due_date)
    .slice()
    .sort((a, b) => {
      const da = String(a?.due_date || '');
      const db = String(b?.due_date || '');
      const cmp = da.localeCompare(db);
      if (cmp !== 0) return cmp;
      return Number(b?.outstanding_amount ?? 0) - Number(a?.outstanding_amount ?? 0);
    })
    .slice(0, 3);

  const fmtItem = (it, idx) => {
    // For AP cards, show only counterparty/company name (do not fall back to contract title/number).
    const name = it?.customer_name || 'UNMAPPED_COUNTERPARTY';
    const money = fmtMoney(it?.outstanding_amount);
    const due = it?.due_date ? String(it.due_date) : 'n/a';
    const days =
      it?.days_until_due != null ? `${Math.round(Number(it.days_until_due))} days` : 'n/a';
    return `  - ${idx + 1}) ${name} — ${money} (due ${due}, due in ${days})`;
  };

  const cash = metrics?.cash_safety || {};
  const buffer = cash?.buffer;
  const bufferMoney = buffer != null ? Number(buffer) : null;

  const buckets = Array.isArray(up?.aging_buckets) ? up.aging_buckets : [];
  const ap15 = buckets
    .filter((b) => String(b?.direction || '').toUpperCase() === 'PAYABLE')
    .filter((b) => String(b?.bucket || '') === '0-15')
    .reduce((sum, b) => sum + Number(b?.amount ?? b?.amt ?? 0), 0);
  const ap30 = Number(upAP || 0);

  const fmtCoverage = (due) => {
    if (bufferMoney == null) return { ratio: 'n/a', headroom: 'n/a' };
    const d = Number(due || 0);
    if (d <= 0) return { ratio: 'n/a', headroom: fmtMoney(bufferMoney) };
    const ratio = bufferMoney / d;
    const headroom = bufferMoney - d;
    return { ratio: `${ratio.toFixed(1)}x`, headroom: fmtMoney(headroom) };
  };
  const c15 = fmtCoverage(ap15);
  const c30 = fmtCoverage(ap30);

  const lines = [];
  const note = missingDue > 0 ? ` (excluded ${missingDue} unpaid AP invoices missing due_date)` : '';
  lines.push(`1. Upcoming AP (next 30 days): ${fmtMoney(upAP)}${note}`);

  lines.push(`2. AP top 3 invoices by outstanding:`);
  if (topByAmount.length) lines.push(...topByAmount.map((it, i) => fmtItem(it, i)));
  else lines.push('  - None identified from evidence.');

  lines.push(`3. AP most urgent top 3 invoices (earliest due):`);
  if (urgentItems.length) lines.push(...urgentItems.map((it, i) => fmtItem(it, i)));
  else lines.push('  - None identified from evidence.');

  if (bufferMoney == null) {
    lines.push('4. Cash coverage (15 days / 30 days): unavailable (missing cash safety settings)');
  } else {
    lines.push(
      `4. Cash coverage (using cash buffer): 15 days ${c15.ratio} (headroom ${c15.headroom}); 30 days ${c30.ratio} (headroom ${c30.headroom})`
    );
  }

  return lines.join('\n');
}

function buildArAgingBucketsDeterministic({ metrics }) {
  const ov = metrics?.open_overdue || {};
  const byDir = ov?.by_direction || {};
  const ovAR = Number(byDir.RECEIVABLE ?? byDir.receivable ?? 0) || 0;

  const bucketOrder = ['0-15', '16-30', '31-45', '46-60', '61-90', '90+'];
  const buckets = Array.isArray(ov?.aging_buckets) ? ov.aging_buckets : [];
  const arBucketSums = new Map(bucketOrder.map((b) => [b, 0]));
  for (const b of buckets) {
    if (String(b?.direction || '').toUpperCase() !== 'RECEIVABLE') continue;
    const key = String(b?.bucket || '').trim();
    if (!arBucketSums.has(key)) continue;
    arBucketSums.set(key, Number(arBucketSums.get(key) || 0) + Number(b?.amount ?? b?.amt ?? 0));
  }

  const lines = [];
  lines.push('1. AR overdue aging buckets (amount):');
  for (const k of bucketOrder) {
    const label = k === '90+' ? '90+ days' : `${k} days`;
    lines.push(`- ${label}: ${fmtMoney(arBucketSums.get(k) || 0)}`);
  }

  return {
    text: lines.join('\n'),
    bucketOrder,
    arBucketSums,
    ovAR
  };
}

function buildArAgingRiskPrompt({ bucketOrder, arBucketSums, ovAR, thresholds }) {
  const P = Number(thresholds?.highRiskSharePct ?? 20);
  const Q = Number(thresholds?.largestBucketSharePct ?? 40);

  const total = Math.max(Number(ovAR || 0), 0);
  const amt61_90 = Number(arBucketSums.get('61-90') || 0);
  const amt90 = Number(arBucketSums.get('90+') || 0);
  const highRiskShare = total > 0 ? (amt61_90 + amt90) / total : 0;

  let largestBucket = '0-15';
  let largestAmt = -1;
  for (const b of bucketOrder) {
    const amt = Number(arBucketSums.get(b) || 0);
    if (amt > largestAmt) {
      largestAmt = amt;
      largestBucket = b;
    }
  }
  const largestShare = total > 0 ? largestAmt / total : 0;

  const pct1 = `${(highRiskShare * 100).toFixed(1)}%`;
  const pct2 = `${(largestShare * 100).toFixed(1)}%`;

  const facts = [
    `Total AR open overdue: ${fmtMoney(total)}.`,
    ...bucketOrder.map((b) => `Bucket ${b}: ${fmtMoney(arBucketSums.get(b) || 0)}.`),
    `High-risk share (61-90 + 90+): ${pct1}. Threshold: ${P}%.`,
    `Largest bucket: ${largestBucket} with share ${pct2}. Threshold: ${Q}%.`
  ];

  const prompt = [
    'You are a finance analyst writing for a business user.',
    'Write in clear, professional English.',
    '',
    'Task: Write "Risk reminders" for AR overdue aging buckets.',
    'Output rules (strict):',
    '- 2 to 4 sentences, one short paragraph.',
    '- Cautious / risk-aware tone. No action plan.',
    '- Do NOT mention any company/contract/customer names.',
    '- Do NOT introduce any new numbers. Use only the FACTS values verbatim.',
    '- Must explicitly state whether High-risk share is above or below the 20% threshold, and whether Largest bucket share is above or below the 40% threshold.',
    '',
    'FACTS (copy values exactly; do not change formatting):',
    ...facts.map((l) => `- ${l}`)
  ].join('\n');

  const allowedMoney = new Set(bucketOrder.map((b) => fmtMoney(arBucketSums.get(b) || 0)));
  allowedMoney.add(fmtMoney(total));
  const allowedPct = new Set([pct1, pct2, `${P}%`, `${Q}%`]);

  return {
    prompt,
    facts: { total, highRiskSharePct: pct1, largestBucket, largestBucketSharePct: pct2, P, Q },
    allowedMoney,
    allowedPct
  };
}

function buildArAgingRiskFallback({ facts }) {
  // Deterministic fallback if the model violates numeric constraints (kept short & cautious).
  const hi = String(facts?.highRiskSharePct || 'n/a');
  const lb = String(facts?.largestBucket || 'n/a');
  const lbPct = String(facts?.largestBucketSharePct || 'n/a');
  const P = Number(facts?.P ?? 20);
  const Q = Number(facts?.Q ?? 40);
  return `High-risk aging (61-90 + 90+) is ${hi} versus the ${P}% threshold. The largest bucket is ${lb} at ${lbPct} versus the ${Q}% threshold. This aging profile indicates elevated timing uncertainty in collections relative to the thresholds.`;
}

function buildFixedVariableDeterministic({ metrics, dateRange }) {
  const fv = metrics?.payables_paid_in_period?.fixed_variable_by_supplier || null;
  if (!fv || !fv?.totals) return 'No paid AP expense was recorded for this month, so fixed vs variable cannot be evaluated.';

  const total = Number(fv?.totals?.total_cash_paid || 0);
  const fixed = Number(fv?.totals?.fixed_cash_paid || 0);
  const variable = Number(fv?.totals?.variable_cash_paid || 0);
  const fixedShare = Number(fv?.totals?.fixed_share || 0);
  const threshold = Number(fv?.threshold_pct ?? 20);

  if (total <= 0) return 'No paid AP expense was recorded for this month, so fixed vs variable cannot be evaluated.';

  const fmtPct = (x) => `${(Number(x || 0) * 100).toFixed(1)}%`;

  const monthLabel = (() => {
    const s = String(dateRange?.startDate || '').slice(0, 10);
    // Prefer "January 2026" style; fallback to YYYY-MM.
    try {
      const dayjs = require('dayjs');
      if (s) return dayjs(s).format('MMMM YYYY');
    } catch {}
    return s ? s.slice(0, 7) : 'this month';
  })();

  const fmtDelta = (r) => {
    const prev = Number(r?.prevAmt || 0);
    const curr = Number(r?.currAmt || 0);
    if (prev <= 0) return 'new';
    const pct = ((curr - prev) / Math.max(prev, 1)) * 100;
    const sign = pct >= 0 ? '+' : '';
    return `${sign}${pct.toFixed(0)}% vs prior`;
  };

  const rigidity = (() => {
    if (fixedShare >= 0.6) return 'more rigid';
    if (fixedShare <= 0.4) return 'more flexible';
    return 'mixed';
  })();

  const lines = [];
  lines.push(`1. Paid AP expense (${monthLabel}):`);
  lines.push(`- total: ${fmtMoney(total)}`);
  lines.push(`- fixed: ${fmtMoney(fixed)} (${fmtPct(fixedShare)})`);
  lines.push(`- variable: ${fmtMoney(variable)} (${fmtPct(1 - fixedShare)})`);
  lines.push(`Interpretation: this month's AP spend appears ${rigidity} (fixed vs variable split based on supplier stability, <= ${threshold}% change vs prior).`);

  const topFixed = Array.isArray(fv?.top_fixed_suppliers) ? fv.top_fixed_suppliers : [];
  const topVar = Array.isArray(fv?.top_variable_suppliers) ? fv.top_variable_suppliers : [];

  lines.push('2. Top suppliers (fixed vs variable):');
  lines.push('   Fixed (most stable):');
  if (topFixed.length) {
    topFixed.slice(0, 3).forEach((r, i) => {
      lines.push(`   - ${i + 1}) ${r.name}: ${fmtMoney(r.currAmt)} (${fmtDelta(r)})`);
    });
  } else {
    lines.push('   - None identified (no recurring suppliers within threshold).');
  }
  lines.push('   Variable (least stable):');
  if (topVar.length) {
    topVar.slice(0, 3).forEach((r, i) => {
      lines.push(`   - ${i + 1}) ${r.name}: ${fmtMoney(r.currAmt)} (${fmtDelta(r)})`);
    });
  } else {
    lines.push('   - None identified.');
  }

  return lines.join('\n');
}

async function generateWithModel({ prompt, model, temperature, maxTokens }) {
  return await geminiConverseText({
    prompt,
    model,
    temperature,
    maxTokens
  });
}

async function getCashflowInsightPrompt({ orgId, timeframe }) {
  const { timeframeLabel, dateRange, metrics, lists, evidenceLines } = await computeInsightInputs({ orgId, timeframe });
  // Debug prompt: show the module prompts in order (Scheme B)
  const top3Collect = (lists?.open_overdue_top_customers || [])
    .filter((x) => String(x?.direction || '').toUpperCase() === 'RECEIVABLE')
    .slice(0, 3)
    .map((x) => `${x.customer_name} (${fmtMoney(x.outstanding_amount)})`);
  const top3Pay = (lists?.upcoming_payables_top_counterparties || [])
    .slice(0, 3)
    .map((x) => `${x.counterparty} (${fmtMoney(x.outstanding_amount)})`);

  const prompt = [
    '=== MODULE 1: AR Overdue ===',
    buildArOverduePrompt({ timeframe: timeframeLabel, dateRange, evidenceLines, top3Collect }),
    '',
    '=== MODULE 2: AP & Next 30 Days ===',
    buildApNext30Prompt({ timeframe: timeframeLabel, dateRange, evidenceLines, top3Pay }),
    '',
    '=== MODULE 3: Overdue Aging (AR only) ===',
    buildArAgingPrompt({ timeframe: timeframeLabel, dateRange, evidenceLines }),
    '',
    '=== MODULE 4: Fixed vs Variable (Paid Payables) ===',
    buildFixedVariablePrompt({ timeframe: timeframeLabel, dateRange, evidenceLines }),
    '',
    '=== MODULE 5: Action Plan + Risk Watchlist ===',
    buildActionAndRiskPrompt({ timeframe: timeframeLabel, dateRange, evidenceLines, top3Collect, top3Pay })
  ].join('\n\n');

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
  const { timeframeLabel, metrics, lists, dateRange, evidenceLines } = await computeInsightInputs({ orgId, timeframe });

  try {
    const flashModel = process.env.GEMINI_TEXT_MODEL || 'gemini-1.5-flash';
    const proModel = process.env.GEMINI_INSIGHT_MODEL || 'gemini-1.5-pro';

    const ym = dateRange.startDate.slice(0, 7);
    const dir = (x) => String(x?.direction || '').toUpperCase();

    // ---------- Action Plan (AI-ranked within deterministic candidate sets) ----------
    const fmtLineAr = (it, idx) => {
      const name = it?.customer_name || 'UNMAPPED_COUNTERPARTY';
      const money = fmtMoney(it?.outstanding_amount);
      const due = it?.due_date ? String(it.due_date) : 'n/a';
      const od = it?.overdue_days != null ? Math.round(Number(it.overdue_days)) : null;
      const odText = od != null ? `${od} days` : 'n/a';
      return `[AR${idx}] ${name} — ${money} (due ${due}, overdue ${odText})`;
    };
    const fmtLineAp = (it, idx) => {
      const name = it?.customer_name || 'UNMAPPED_COUNTERPARTY';
      const money = fmtMoney(it?.outstanding_amount);
      const due = it?.due_date ? String(it.due_date) : 'n/a';
      const du = it?.days_until_due != null ? Math.round(Number(it.days_until_due)) : null;
      const duText = du != null ? `${du} days` : 'n/a';
      return `[AP${idx}] ${name} — ${money} (due ${due}, due in ${duText})`;
    };

    const uniqById = (arr) => {
      const out = [];
      const seen = new Set();
      for (const it of arr || []) {
        const id = it?.id || null;
        const key = id ? String(id) : JSON.stringify(it);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(it);
      }
      return out;
    };

    const ov = metrics?.open_overdue || {};
    const up = metrics?.upcoming_due || {};

    const arCandRaw = uniqById([...(ov?.top_items || []), ...(ov?.top_items_by_overdue_days || []), ...(lists?.open_overdue_top_items || [])])
      .filter((it) => dir(it) === 'RECEIVABLE')
      .filter((it) => it?.due_date)
      .slice(0, 12);

    const apCandRaw = uniqById([...(up?.top_items || []), ...(up?.top_items_by_due_date || []), ...(lists?.upcoming_due_top_items || [])])
      .filter((it) => dir(it) === 'PAYABLE')
      .filter((it) => it?.due_date)
      .slice(0, 12);

    const arCandidates = arCandRaw.map((it, i) => ({ it, line: fmtLineAr(it, i + 1) }));
    const apCandidates = apCandRaw.map((it, i) => ({ it, line: fmtLineAp(it, i + 1) }));

    const cash = metrics?.cash_safety || {};
    const bufferMoney = cash?.buffer != null ? Number(cash.buffer) : null;
    const upByDirAction = up?.by_direction || {};
    const upAPAction = Number(upByDirAction.PAYABLE || upByDirAction.payable || 0);
    const upBuckets = Array.isArray(up?.aging_buckets) ? up.aging_buckets : [];
    const ap15 = upBuckets
      .filter((b) => String(b?.direction || '').toUpperCase() === 'PAYABLE')
      .filter((b) => String(b?.bucket || '') === '0-15')
      .reduce((sum, b) => sum + Number(b?.amount ?? b?.amt ?? 0), 0);

    const top5Action = metrics?.open_overdue?.top5_concentration || {};
    const riskShareAction = Number(metrics?.open_overdue?.risk_bucket_share_61_90_plus || 0);

    // Extra FACTS for deeper, forward-looking risks (still verifiable)
    const ovByDirAction = ov?.by_direction || {};
    const ovARAction = Number(ovByDirAction.RECEIVABLE || ovByDirAction.receivable || 0);
    const ovBuckets = Array.isArray(ov?.aging_buckets) ? ov.aging_buckets : [];
    const arBucketAmt = (bucket) =>
      ovBuckets
        .filter((b) => String(b?.direction || '').toUpperCase() === 'RECEIVABLE')
        .filter((b) => String(b?.bucket || '') === bucket)
        .reduce((s, b) => s + Number(b?.amount ?? b?.amt ?? 0), 0);
    const ar90Amt = arBucketAmt('90+');
    const ar61_90Amt = arBucketAmt('61-90');

    const coverage = (due) => {
      if (bufferMoney == null) return { ratio: null, headroom: null };
      const d = Number(due || 0);
      if (d <= 0) return { ratio: null, headroom: bufferMoney };
      return { ratio: bufferMoney / d, headroom: bufferMoney - d };
    };
    const c15 = coverage(ap15);
    const c30 = coverage(upAPAction);
    const fmtRatio = (x) => (x == null ? 'n/a' : `${Number(x).toFixed(1)}x`);
    const fmtHead = (x) => (x == null ? 'n/a' : fmtMoney(x));

    const fv = metrics?.payables_paid_in_period?.fixed_variable_by_supplier;
    const fixedShare = fv?.totals?.fixed_share != null ? `${(Number(fv.totals.fixed_share) * 100).toFixed(1)}%` : 'n/a';

    const missingDue = Number(metrics?.upcoming_due?.missing_due_date_payables_count || 0);
    const terms = Array.isArray(metrics?.terms?.by_direction) ? metrics.terms.by_direction : [];
    const tRec = terms.find((x) => String(x?.direction || '').toUpperCase() === 'RECEIVABLE') || null;
    const p90Actual = tRec?.term_days_actual_p90 != null ? `${Math.round(Number(tRec.term_days_actual_p90))}d` : 'n/a';
    const p90Var = tRec?.term_variance_p90 != null ? `${Math.round(Number(tRec.term_variance_p90))}d` : 'n/a';
    const late = Array.isArray(metrics?.paid_late_in_period?.by_direction) ? metrics.paid_late_in_period.by_direction : [];
    const lateRec = late.find((x) => String(x?.direction || '').toUpperCase() === 'RECEIVABLE') || null;
    const lateMax = lateRec?.max_days_late != null ? `${Math.round(Number(lateRec.max_days_late))}d` : 'n/a';

    const factsAction = [
      `Cash buffer (base - safe): ${bufferMoney != null ? fmtMoney(bufferMoney) : 'n/a'}.`,
      `Upcoming AP due (next 15 days): ${fmtMoney(ap15)}.`,
      `Upcoming AP due (next 30 days): ${fmtMoney(upAPAction)}.`,
      `AP coverage: 15 days ${fmtRatio(c15.ratio)} (headroom ${fmtHead(c15.headroom)}); 30 days ${fmtRatio(c30.ratio)} (headroom ${fmtHead(c30.headroom)}).`,
      `Open overdue AR total: ${fmtMoney(ovARAction)}.`,
      `AR 90+ amount: ${fmtMoney(ar90Amt)}. AR 61-90 amount: ${fmtMoney(ar61_90Amt)}.`,
      `AR Top-5 concentration share: ${top5Action?.receivable != null ? `${Math.round(Number(top5Action.receivable) * 100)}%` : 'n/a'}.`,
      `AR high-risk aging share (61-90 + 90+): ${(riskShareAction * 100).toFixed(1)}%.`,
      `Data quality: missing due_date on unpaid AP invoices: ${missingDue}.`,
      `Terms (RECEIVABLE): p90 actual=${p90Actual}, p90 variance=${p90Var}.`,
      `Paid-late signal (RECEIVABLE): max days late=${lateMax}.`,
      `Fixed vs Variable (supplier stability): fixed share=${fixedShare}.`
    ];

    const buildActionPlanPrompt = () => {
      const arLines = arCandidates.map((x) => `- ${x.line}`).join('\n') || '- (none)';
      const apLines = apCandidates.map((x) => `- ${x.line}`).join('\n') || '- (none)';

      return [
        'You are a finance analyst writing for a business user.',
        'Write in clear, professional English. Full sentences.',
        '',
        'Task: Produce an "Action Plan" and a "Risk Watchlist".',
        'You must choose which items matter most for (A) short-term cash shortfall (15/30 days) and (B) forecast volatility/uncertainty.',
        '',
        'Hard rules (strict):',
        '- You MUST pick exactly 3 AR lines from the AR CANDIDATES list, and exactly 3 AP lines from the AP CANDIDATES list.',
        '- For each selected line, you MUST copy the candidate line EXACTLY (verbatim) and then add ":" followed by 1–2 short sentences.',
        '- Do NOT invent any new dates, amounts, or percentages. Only use numbers present in FACTS and copied candidate lines.',
        '- Do NOT mention categories.',
        '- Risk Watchlist: 3 bullets, cautious/risk-aware tone, forward-looking (next 30–60 days), no action plan steps.',
        '- Risk Watchlist MUST reference at least 3 different FACT lines (by quoting the exact numbers).',
        '- Do NOT use any FACT that contains "n/a" as a trigger; if a FACT is n/a, pick a different risk.',
        '',
        'Output format (strict):',
        'Action Plan:',
        'To Collect (AR - Top 3金额最大):',
        '- <copy one AR candidate line verbatim>: <why it impacts cash flow + one next step>',
        '- <...>',
        '- <...>',
        'To Pay (AP - Top 3 due in next 30 days):',
        '- <copy one AP candidate line verbatim>: <why it impacts cash flow + one next step>',
        '- <...>',
        '- <...>',
        'Risk Watchlist:',
        '- <Risk>: <Trigger sentence>. <Impact sentence>.',
        '- <...>',
        '- <...>',
        '',
        'FACTS (copy values exactly; do not change formatting):',
        ...factsAction.map((l) => `- ${l}`),
        '',
        'AR CANDIDATES (copy lines exactly; pick 3):',
        arLines,
        '',
        'AP CANDIDATES (copy lines exactly; pick 3):',
        apLines
      ].join('\n');
    };

    const addActionPlanDividers = (text) => {
      const divider = '--------------------------------------------------';
      let s = String(text || '');
      // Insert divider between To Collect and To Pay
      s = s.replace(/\n(To Pay\b)/i, `\n${divider}\n$1`);
      // Insert divider between To Pay and Risk Watchlist
      s = s.replace(/\n(Risk Watchlist\b)/i, `\n${divider}\n$1`);
      return s;
    };

    const safeCall = async (p, model, maxTokens) => {
      try {
        const t = await generateWithModel({ prompt: p, model, temperature: 0.1, maxTokens });
        return normalizeInsightText(t);
      } catch {
        return '';
      }
    };

    const looksComplete = (s) => {
      const t = String(s || '').trim();
      if (!t) return false;
      // Sections are intentionally concise now.
      if (t.length < 80) return false;
      if (/unavailable|n\/a/i.test(t)) return false;
      if (!/[.!?]["')\]]?\s*$/.test(t)) return false;
      return true;
    };

    const stripLeadingSectionTitle = (text, title) => {
      const s = String(text || '').trim();
      if (!s) return s;
      const lines = s.split(/\r?\n/);
      const cleaned = [];
      let started = false;
      for (const line of lines) {
        const t = String(line || '').trim();
        if (!started) {
          if (!t) continue;
          // Drop common mini-preambles inside sections
          if (/^here\s+(is|are)\b/i.test(t) || /^here['’]?s\b/i.test(t)) continue;
          const normalized = t.replace(/[:：]+$/, '').trim().toLowerCase();
          const titleNorm = String(title || '').trim().toLowerCase();
          if (normalized === titleNorm) continue;
          started = true;
        }
        cleaned.push(line);
      }
      return cleaned.join('\n').trim();
    };

    const withFacts = (prompt, factsLines) => {
      const facts = (factsLines || []).filter(Boolean);
      if (!facts.length) return prompt;
      return (
        `${prompt}\n\n` +
        `FACTS (use these numbers only; if anything conflicts, trust FACTS):\n` +
        `${facts.map((l) => `- ${l}`).join('\n')}\n\n` +
        `Hard rules:\n` +
        `- Do not mix AR and AP numbers across sections.\n` +
        `- Use only these aging buckets if you mention buckets: 0-15, 16-30, 31-45, 46-60, 61-90, 90+.\n`
      ).trim();
    };

    const buildArOverdueFallback = () => {
      const ovTotal = metrics?.open_overdue?.total_outstanding_amount || 0;
      const ovByDir = metrics?.open_overdue?.by_direction || {};
      const ovAR = ovByDir.RECEIVABLE || 0;
      const riskShare = Number(metrics?.open_overdue?.risk_bucket_share_61_90_plus || 0);
      const top5 = metrics?.open_overdue?.top5_concentration || {};
      const names = (lists?.open_overdue_top_customers || [])
        .filter((x) => String(x?.direction || '').toUpperCase() === 'RECEIVABLE')
        .slice(0, 3)
        .map((x) => `${x.customer_name} (${fmtMoney(x.outstanding_amount)})`);
      return [
        `Open overdue totals ${fmtMoney(ovTotal)}, with AR at ${fmtMoney(ovAR)}.`,
        `High-risk AR aging (61–90 + 90+) accounts for ${(riskShare * 100).toFixed(1)}% of open overdue AR.`,
        `Receivable concentration (Top-5 share) is ${top5?.receivable != null ? `${Math.round(Number(top5.receivable) * 100)}%` : 'not available from evidence'}.`,
        names.length ? `Largest overdue counterparties include ${names.join(', ')}.` : 'Top overdue counterparties were not available from the evidence.',
        'Priority is to prevent roll-forward into 90+ by escalating follow-ups on the largest balances first.'
      ].join(' ');
    };

    const buildApNext30Fallback = () => {
      const upTotal = metrics?.upcoming_due?.total_outstanding_amount || 0;
      const upByDir = metrics?.upcoming_due?.by_direction || {};
      const upAP = upByDir.PAYABLE || 0;
      const pays = (lists?.upcoming_payables_top_counterparties || []).slice(0, 3).map((x) => `${x.counterparty} (${fmtMoney(x.outstanding_amount)})`);
      const out = [];
      out.push(`Upcoming due in the next 30 days totals ${fmtMoney(upTotal)}, with AP at ${fmtMoney(upAP)}.`);
      if (pays.length) out.push(`Largest payables are to ${pays.join(', ')}.`);
      if (!pays.length) out.push('No top pay counterparties were identified from the available evidence.');
      out.push('Sequence payments against the AR collection plan to avoid liquidity shocks.');
      return out.join(' ');
    };

    const buildAgingFallback = () => {
      const riskShare = Number(metrics?.open_overdue?.risk_bucket_share_61_90_plus || 0);
      const agingBuckets = metrics?.open_overdue?.aging_buckets || [];
      const arBuckets = Array.isArray(agingBuckets)
        ? agingBuckets
            .filter((b) => String(b?.direction || '').toUpperCase() === 'RECEIVABLE')
            .sort((a, b) => Number(b?.amount || b?.amt || 0) - Number(a?.amount || a?.amt || 0))
            .slice(0, 3)
            .map((b) => `${b.bucket}: ${fmtMoney(b.amount ?? b.amt)} (${b.count ?? b.cnt} items)`)
        : [];
      return [
        arBuckets.length ? `Largest AR overdue aging buckets are ${arBuckets.join(', ')}.` : 'AR aging buckets were not available from the evidence.',
        `High-risk AR (61–90 + 90+) represents ${(riskShare * 100).toFixed(1)}% of open overdue AR.`,
        'A heavier mix in older buckets increases cash timing uncertainty and typically requires tighter follow-up cadence and escalation.'
      ].join(' ');
    };

    const buildFixedVariableFallback = () => {
      const paidCats = lists?.payables_paid_category_sums || [];
      const fixedSet = new Set(['RENT_LEASE', 'SALARY_WAGES', 'TAX', 'UTILITIES', 'INSURANCE', 'LOAN_INTEREST', 'SOFTWARE_SUBS']);
      const paidFixed = paidCats.filter((x) => fixedSet.has(String(x?.category || '').toUpperCase())).reduce((s, x) => s + Number(x?.cash_amount || 0), 0);
      const paidVar = paidCats.filter((x) => !fixedSet.has(String(x?.category || '').toUpperCase())).reduce((s, x) => s + Number(x?.cash_amount || 0), 0);
      const paidTot = paidFixed + paidVar;
      if (paidTot <= 0) return 'No payables were paid in this period, so fixed vs variable spend cannot be evaluated from cash payments.';
      return [
        `Paid payables split into Fixed ${fmtMoney(paidFixed)} (${((paidFixed / paidTot) * 100).toFixed(1)}%) and Variable ${fmtMoney(paidVar)} (${((paidVar / paidTot) * 100).toFixed(1)}%).`,
        'A higher fixed share reduces short-term controllability, while variable spend typically offers faster levers for cash preservation and forecasting improvement.'
      ].join(' ');
    };

    const buildDeterministicActionAndRisk = () => {
      // Rule-based fallback: use the same candidate sets and pick top-3 by amount for AR,
      // and top-3 earliest due for AP (ties: larger amount first).
      const arPicked = arCandidates
        .slice()
        .sort((a, b) => Number(b?.it?.outstanding_amount ?? 0) - Number(a?.it?.outstanding_amount ?? 0))
        .slice(0, 3);
      const apPicked = apCandidates
        .slice()
        .sort((a, b) => {
          const da = String(a?.it?.due_date || '');
          const db = String(b?.it?.due_date || '');
          const cmp = da.localeCompare(db);
          if (cmp !== 0) return cmp;
          return Number(b?.it?.outstanding_amount ?? 0) - Number(a?.it?.outstanding_amount ?? 0);
        })
        .slice(0, 3);

      const arLines = arPicked.length
        ? arPicked.map((x) => `- ${x.line.replace(/^\[AR\d+\]\s*/, '')}: Escalate follow-up cadence and confirm a committed payment date.`)
        : ['- None identified in evidence.'];

      const apLines = apPicked.length
        ? apPicked.map((x) => `- ${x.line.replace(/^\[AP\d+\]\s*/, '')}: Confirm approvals and schedule payment to avoid late fees or service disruption.`)
        : ['- None identified in evidence.'];

      const ovTotal = metrics?.open_overdue?.total_outstanding_amount || 0;
      const riskShare = Number(metrics?.open_overdue?.risk_bucket_share_61_90_plus || 0);
      const top5 = metrics?.open_overdue?.top5_concentration || {};
      // Categories are intentionally not surfaced in Insight UI.
      // const upCats = (lists?.upcoming_payables_category_sums || []).slice(0, 1)[0];

      const risks = [];
      // Liquidity/coverage risk
      risks.push(
        `- Liquidity coverage: Trigger is AP due next 15 days ${fmtMoney(ap15)} and next 30 days ${fmtMoney(upAPAction)} versus cash buffer ${bufferMoney != null ? fmtMoney(bufferMoney) : 'n/a'}. Impact is increased short-term cash shortfall risk and tighter payment sequencing over the next 30–60 days.`
      );
      // AR roll-forward/collectability risk
      risks.push(
        `- AR roll-forward risk: Trigger is high-risk AR share ${(riskShareAction * 100).toFixed(1)}% and 90+ amount ${fmtMoney(ar90Amt)}. Impact is lower collectability and higher forecast uncertainty if large balances slip further in the next 30–60 days.`
      );
      // Data quality / timing risk
      risks.push(
        `- Data completeness: Trigger is missing due_date on unpaid AP invoices ${missingDue}. Impact is less reliable near-term cash timing until due dates are mapped, increasing planning uncertainty.`
      );

      return (
        `Action Plan:\n` +
        `To Collect (AR - Top 3):\n${arLines.join('\n')}\n` +
        `To Pay (AP - Top 3 due in next 30 days):\n${apLines.join('\n')}\n\n` +
        `Risk Watchlist:\n${risks.join('\n')}`
      );
    };

    const ovTotal = metrics?.open_overdue?.total_outstanding_amount || 0;
    const ovByDir = metrics?.open_overdue?.by_direction || {};
    const ovAR = ovByDir.RECEIVABLE || 0;
    const ovAP = ovByDir.PAYABLE || 0;
    const upTotal = metrics?.upcoming_due?.total_outstanding_amount || 0;
    const upByDir = metrics?.upcoming_due?.by_direction || {};
    const upAP = upByDir.PAYABLE || 0;
    const riskShare = Number(metrics?.open_overdue?.risk_bucket_share_61_90_plus || 0);
    const top5 = metrics?.open_overdue?.top5_concentration || {};
    // Categories are intentionally not surfaced in Insight UI.
    // const topApCat = (lists?.upcoming_payables_category_sums || [])[0] || null;

    const factsAr = [
      `Open overdue total (all): ${fmtMoney(ovTotal)}.`,
      `Open overdue AR: ${fmtMoney(ovAR)}.`,
      `High-risk AR share (61–90 + 90+): ${(riskShare * 100).toFixed(1)}%.`,
      `Top-5 AR concentration share: ${top5?.receivable != null ? `${Math.round(Number(top5.receivable) * 100)}%` : 'n/a'}.`
    ];

    const factsAp = [
      `Upcoming due next 30 days total (all): ${fmtMoney(upTotal)}.`,
      `Upcoming AP (next 30 days): ${fmtMoney(upAP)}.`
    ];

    const agingBuckets = metrics?.open_overdue?.aging_buckets || [];
    const arBuckets = Array.isArray(agingBuckets)
      ? agingBuckets
          .filter((b) => String(b?.direction || '').toUpperCase() === 'RECEIVABLE')
          .slice()
          .sort((a, b) => Number(b?.amount || b?.amt || 0) - Number(a?.amount || a?.amt || 0))
          .slice(0, 3)
      : [];
    const factsAging = [
      `Open overdue AR total: ${fmtMoney(ovARAction)}.`,
      `High-risk AR share (61–90 + 90+): ${(riskShare * 100).toFixed(1)}%.`,
      arBuckets.length
        ? `Largest AR aging buckets: ${arBuckets.map((b) => `${b.bucket} ${fmtMoney(b.amount ?? b.amt)}`).join(', ')}.`
        : 'AR aging buckets: none identified.'
    ];

    const paidCats = lists?.payables_paid_category_sums || [];
    const fixedSet = new Set(['RENT_LEASE', 'SALARY_WAGES', 'TAX', 'UTILITIES', 'INSURANCE', 'LOAN_INTEREST', 'SOFTWARE_SUBS']);
    const paidFixed = paidCats.filter((x) => fixedSet.has(String(x?.category || '').toUpperCase())).reduce((s, x) => s + Number(x?.cash_amount || 0), 0);
    const paidVar = paidCats.filter((x) => !fixedSet.has(String(x?.category || '').toUpperCase())).reduce((s, x) => s + Number(x?.cash_amount || 0), 0);
    const paidTot = paidFixed + paidVar;
    const factsFv = [
      `Paid payables (cash) fixed: ${fmtMoney(paidFixed)}.`,
      `Paid payables (cash) variable: ${fmtMoney(paidVar)}.`,
      paidTot > 0 ? `Fixed share: ${((paidFixed / paidTot) * 100).toFixed(1)}%. Variable share: ${((paidVar / paidTot) * 100).toFixed(1)}%.` : 'No paid payables recorded in period.'
    ];

    // AR Overdue: deterministic 1/2/3/4 checklist (AR-only, verifiable)
    let arText = buildArOverdueDeterministic({ metrics });

    // AP & Next 30 Days: deterministic 1/2/3/4 checklist (AP-only, verifiable)
    let apText = buildApNext30Deterministic({ metrics });

    // Overdue Aging (AR only): deterministic buckets + AI-generated (constrained) risk reminders
    const agingDet = buildArAgingBucketsDeterministic({ metrics });
    const riskCtx = buildArAgingRiskPrompt({
      bucketOrder: agingDet.bucketOrder,
      arBucketSums: agingDet.arBucketSums,
      ovAR: agingDet.ovAR,
      thresholds: { highRiskSharePct: 20, largestBucketSharePct: 40 }
    });

    const violatesAllowedMoneySet = (text, allowed) => {
      const s = String(text || '');
      const monies = s.match(/\$\d{1,3}(?:,\d{3})*(?:\.\d{2})?/g) || [];
      return monies.some((m) => !allowed.has(m));
    };
    const violatesAllowedPctSet = (text, allowed) => {
      const s = String(text || '');
      const pcts = s.match(/\b\d+(?:\.\d+)?%/g) || [];
      return pcts.some((p) => !allowed.has(p));
    };

    let riskText = await safeCall(riskCtx.prompt, proModel, 260);
    // Validate: no new numbers, and must include both computed shares + thresholds.
    if (
      !riskText ||
      violatesAllowedMoneySet(riskText, riskCtx.allowedMoney) ||
      violatesAllowedPctSet(riskText, riskCtx.allowedPct) ||
      !String(riskText).includes(String(riskCtx.facts.highRiskSharePct)) ||
      !String(riskText).includes(String(riskCtx.facts.largestBucketSharePct)) ||
      !String(riskText).includes(`${riskCtx.facts.P}%`) ||
      !String(riskText).includes(`${riskCtx.facts.Q}%`)
    ) {
      riskText = buildArAgingRiskFallback({ facts: riskCtx.facts });
    }

    let agingText = [agingDet.text, '', '2. Risk reminders:', riskText.trim()].join('\n');
    agingText = stripLeadingSectionTitle(agingText, 'Overdue Aging');

    // Fixed vs Variable: deterministic (supplier stability) to avoid category assumptions
    let fvText = buildFixedVariableDeterministic({ metrics, dateRange });
    fvText = stripLeadingSectionTitle(fvText, 'Fixed vs Variable');

    // Action Plan + Risk Watchlist: Gemini must choose ONLY from deterministic candidate sets.
    const normMoney = (x) => fmtMoney(Number(x || 0));
    const allowedDates = new Set();
    const allowedMoney = new Set();
    const allowedNames = new Set();
    const allowedLinesAr = new Set(arCandidates.map((x) => x.line));
    const allowedLinesAp = new Set(apCandidates.map((x) => x.line));
    for (const it of [...arCandidates.map((x) => x.it), ...apCandidates.map((x) => x.it)]) {
      if (it?.due_date) allowedDates.add(String(it.due_date));
      if (it?.outstanding_amount != null) allowedMoney.add(normMoney(it.outstanding_amount));
      if (it?.customer_name) allowedNames.add(String(it.customer_name));
    }
    // Also allow FACT numbers used in the prompt
    if (bufferMoney != null) allowedMoney.add(normMoney(bufferMoney));
    allowedMoney.add(normMoney(ap15));
    allowedMoney.add(normMoney(upAPAction));

    const allowedPct = new Set();
    if (top5Action?.receivable != null) allowedPct.add(`${Math.round(Number(top5Action.receivable) * 100)}%`);
    allowedPct.add(`${(riskShareAction * 100).toFixed(1)}%`);
    if (bufferMoney != null) {
      if (c15.ratio != null) allowedPct.add(`${Number(c15.ratio).toFixed(1)}x`);
      if (c30.ratio != null) allowedPct.add(`${Number(c30.ratio).toFixed(1)}x`);
    }

    const violatesAllowedDates = (text) => {
      const s = String(text || '');
      const dates = s.match(/\b\d{4}-\d{2}-\d{2}\b/g) || [];
      // If the model outputs any date not present in the DB-driven lists, treat as invalid.
      return dates.some((d) => !allowedDates.has(d));
    };

    const violatesAllowedMoney = (text) => {
      const s = String(text || '');
      const monies = s.match(/\$\d{1,3}(?:,\d{3})*(?:\.\d{2})?/g) || [];
      // We intentionally keep Action Plan numeric-light; any money should come from DB lists.
      return monies.some((m) => !allowedMoney.has(m));
    };

    const violatesAllowedPct = (text) => {
      const s = String(text || '');
      const pcts = s.match(/\b\d+(?:\.\d+)?%/g) || [];
      const ratios = s.match(/\b\d+(?:\.\d+)?x\b/g) || [];
      return [...pcts, ...ratios].some((p) => !allowedPct.has(p));
    };

    const parsePicked = (blockLines, allowedSet) => {
      const picked = [];
      for (const raw of blockLines) {
        const line = String(raw || '').trim();
        if (!line.startsWith('-')) continue;
        const body = line.replace(/^\-\s+/, '');
        const idx = body.indexOf(':');
        if (idx <= 0) return { ok: false, picked: [] };
        const candidate = body.slice(0, idx).trim();
        if (!allowedSet.has(candidate)) return { ok: false, picked: [] };
        picked.push(candidate);
      }
      // de-dup while preserving order
      const seen = new Set();
      const uniq = [];
      for (const p of picked) {
        if (seen.has(p)) continue;
        seen.add(p);
        uniq.push(p);
      }
      return { ok: true, picked: uniq };
    };

    const violatesRequiredEntities = (text, required) => {
      const s = String(text || '');
      return (required || []).some((r) => {
        if (r?.name && !s.includes(r.name)) return true;
        if (r?.money && !s.includes(r.money)) return true;
        if (r?.due && r.due !== 'UNKNOWN_DUE_DATE' && !s.includes(r.due)) return true;
        return false;
      });
    };

    let actionText = await safeCall(buildActionPlanPrompt(), proModel, 1200);

    const stripMarkers = (s) =>
      String(s || '')
        .replace(/-\s*\[AR\d+\]\s*/g, '- ')
        .replace(/-\s*\[AP\d+\]\s*/g, '- ')
        .trim();

    const validatePicks = (fullText) => {
      const s = String(fullText || '');
      if (!/Action Plan\b/i.test(s) || !/To Collect\b/i.test(s) || !/To Pay\b/i.test(s) || !/Risk Watchlist\b/i.test(s)) return false;
      if (violatesAllowedDates(s) || violatesAllowedMoney(s) || violatesAllowedPct(s)) return false;
      if (/\bn\/a\b|\bunavailable\b/i.test(s)) return false;

      const lines = s.split(/\r?\n/);
      const idxCollect = lines.findIndex((l) => /To Collect\b/i.test(l));
      const idxPay = lines.findIndex((l) => /To Pay\b/i.test(l));
      const idxRisk = lines.findIndex((l) => /Risk Watchlist\b/i.test(l));
      if (idxCollect < 0 || idxPay < 0 || idxRisk < 0) return false;

      const collectBlock = lines.slice(idxCollect + 1, idxPay);
      const payBlock = lines.slice(idxPay + 1, idxRisk);

      const c = parsePicked(collectBlock, allowedLinesAr);
      const p = parsePicked(payBlock, allowedLinesAp);
      if (!c.ok || !p.ok) return false;
      if (c.picked.length !== 3 || p.picked.length !== 3) return false;

      // Risk watchlist must have 3 bullets and reference multiple FACTS (at least 2 different money values and 1 percent/ratio)
      const riskLines = lines.slice(idxRisk + 1).filter((l) => /^\s*-\s+/.test(l));
      if (riskLines.length < 3) return false;
      const monies = s.match(/\$\d{1,3}(?:,\d{3})*(?:\.\d{2})?/g) || [];
      const pcts = (s.match(/\b\d+(?:\.\d+)?%/g) || []).concat(s.match(/\b\d+(?:\.\d+)?x\b/g) || []);
      const uniqMonies = Array.from(new Set(monies));
      const uniqPcts = Array.from(new Set(pcts));
      if (uniqMonies.length < 2) return false;
      if (uniqPcts.length < 1) return false;
      return true;
    };

    if (!validatePicks(actionText)) {
      actionText = buildDeterministicActionAndRisk();
    } else {
      actionText = stripMarkers(actionText);
    }

    actionText = addActionPlanDividers(actionText);

    const text = [
      `Cash Flow Performance Insight (${ym}):`,
      '',
      `AR Overdue:\n${String(arText || '').trim()}`,
      '',
      `AP & Next 30 Days:\n${String(apText || '').trim()}`,
      '',
      `Overdue Aging (AR only):\n${String(agingText || '').trim()}`,
      '',
      `Fixed vs Variable (Paid Payables):\n${String(fvText || '').trim()}`,
      '',
      actionText.trim()
    ].join('\n');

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
        // Avoid serving a corrupted/incomplete cached output
        if (isIncompleteInsightText(cached.value?.text)) {
          monthInsightCache.delete(cacheKey);
        } else {
        return cached.value;
        }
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

