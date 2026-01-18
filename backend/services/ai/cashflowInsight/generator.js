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
  const fmtMoney = (n) => `$${Math.round(Number(n || 0)).toLocaleString('en-US')}`;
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

    const fmtMoney = (n) => `$${Math.round(Number(n || 0)).toLocaleString('en-US')}`;
    const ym = dateRange.startDate.slice(0, 7);
    const dir = (x) => String(x?.direction || '').toUpperCase();

    // For Action Plan accuracy: build Top-3 counterparties by aggregated amounts, but attach a representative invoice due_date from DB items.
    const repDueDate = (items, name, wantedDir) => {
      const matches = (items || [])
        .filter((it) => dir(it) === wantedDir)
        .filter((it) => String(it?.customer_name || it?.counterparty || '').trim() === String(name || '').trim())
        .filter((it) => it?.due_date);
      if (!matches.length) return null;
      // Oldest/earliest due date is usually the best "due_date anchor".
      return matches.map((m) => String(m.due_date)).sort()[0];
    };
    const repOverdueDaysMax = (items, name) => {
      const matches = (items || [])
        .filter((it) => String(it?.customer_name || it?.counterparty || '').trim() === String(name || '').trim())
        .map((it) => (it?.overdue_days != null ? Number(it.overdue_days) : null))
        .filter((x) => Number.isFinite(x));
      if (!matches.length) return null;
      return Math.max(...matches);
    };
    const repDaysUntilMin = (items, name) => {
      const matches = (items || [])
        .filter((it) => String(it?.customer_name || it?.counterparty || '').trim() === String(name || '').trim())
        .map((it) => (it?.days_until_due != null ? Number(it.days_until_due) : null))
        .filter((x) => Number.isFinite(x));
      if (!matches.length) return null;
      return Math.min(...matches);
    };

    const collectSeeds = (lists?.open_overdue_top_customers || [])
      .filter((x) => dir(x) === 'RECEIVABLE')
      .slice(0, 3)
      .map((x) => {
        const name = x.customer_name;
        const money = fmtMoney(x.outstanding_amount);
        const due = repDueDate(lists?.open_overdue_top_items, name, 'RECEIVABLE') || 'UNKNOWN_DUE_DATE';
        const overdueDays = repOverdueDaysMax(lists?.open_overdue_top_items, name);
        return { name, money, due, overdueDays };
      });

    const paySeeds = (lists?.upcoming_payables_top_counterparties || [])
      .slice(0, 3)
      .map((x) => {
        const name = x.counterparty;
        const money = fmtMoney(x.outstanding_amount);
        const due = repDueDate(lists?.upcoming_due_top_items, name, 'PAYABLE') || 'UNKNOWN_DUE_DATE';
        const dueInDays = repDaysUntilMin(lists?.upcoming_due_top_items, name);
        return { name, money, due, dueInDays };
      });

    // Strings passed to Gemini (must be copied verbatim)
    const top3Collect = collectSeeds.map((x) => `${x.name} (${x.money}, due ${x.due})`);
    const top3Pay = paySeeds.map((x) => `${x.name} (${x.money}, due ${x.due})`);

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
        `High-risk AR aging (61–90 + 90+) accounts for ${(riskShare * 100).toFixed(1)}% of open overdue.`,
        `Receivable concentration (Top-5 share) is ${top5?.receivable != null ? `${Math.round(Number(top5.receivable) * 100)}%` : 'not available from evidence'}.`,
        names.length ? `Largest overdue counterparties include ${names.join(', ')}.` : 'Top overdue counterparties were not available from the evidence.',
        'Priority is to prevent roll-forward into 90+ by escalating follow-ups on the largest balances first.'
      ].join(' ');
    };

    const buildApNext30Fallback = () => {
      const upTotal = metrics?.upcoming_due?.total_outstanding_amount || 0;
      const upByDir = metrics?.upcoming_due?.by_direction || {};
      const upAP = upByDir.PAYABLE || 0;
      const cats = (lists?.upcoming_payables_category_sums || []).slice(0, 3).map((x) => `${x.category} ${fmtMoney(x.outstanding_amount)}`);
      const pays = (lists?.upcoming_payables_top_counterparties || []).slice(0, 3).map((x) => `${x.counterparty} (${fmtMoney(x.outstanding_amount)})`);
      const out = [];
      out.push(`Upcoming due in the next 30 days totals ${fmtMoney(upTotal)}, with AP at ${fmtMoney(upAP)}.`);
      if (upAP > 0 && cats.length) out.push(`Top upcoming AP categories are ${cats.join(', ')}.`);
      if (upAP > 0 && !cats.length) out.push('Upcoming AP exists, but category mapping may be incomplete in the current data feed.');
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
        `High-risk AR (61–90 + 90+) represents ${(riskShare * 100).toFixed(1)}% of open overdue.`,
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
      const topCats = paidCats
        .slice()
        .sort((a, b) => Number(b?.cash_amount || 0) - Number(a?.cash_amount || 0))
        .slice(0, 3)
        .map((x) => `${x.category} ${fmtMoney(x.cash_amount)}`);
      return [
        `Paid payables split into Fixed ${fmtMoney(paidFixed)} (${((paidFixed / paidTot) * 100).toFixed(1)}%) and Variable ${fmtMoney(paidVar)} (${((paidVar / paidTot) * 100).toFixed(1)}%).`,
        topCats.length ? `Top paid categories include ${topCats.join(', ')}.` : 'Top paid categories were not available from the evidence.',
        'A higher fixed share reduces short-term controllability, while variable spend typically offers faster levers for cash preservation and forecasting improvement.'
      ].join(' ');
    };

    const buildDeterministicActionAndRisk = () => {
      const arLines = collectSeeds.length
        ? collectSeeds.map((it) => {
            const overdueDays = it?.overdueDays != null ? Number(it.overdueDays) : null;
            let next = 'Send a reminder and confirm a committed payment date.';
            if (overdueDays != null && overdueDays >= 31) next = 'Escalate to the decision-maker, agree a payment plan, and set a firm deadline.';
            else if (overdueDays != null && overdueDays >= 16) next = 'Call to confirm invoice receipt, clear blockers, and request a committed payment date.';
            return `- ${it.name} (${it.money}, due ${it.due}${overdueDays != null ? `, overdue ${Math.round(overdueDays)}d` : ''}): ${next}`;
          })
        : ['- None identified in evidence.'];

      const apLines = paySeeds.length
        ? paySeeds.map((it) => {
            const daysUntil = it?.dueInDays != null ? Number(it.dueInDays) : null;
            let next = 'Confirm invoice details and schedule payment.';
            if (daysUntil != null && daysUntil <= 7) next = 'Schedule payment now to avoid late fees or service disruption.';
            else if (daysUntil != null && daysUntil <= 15) next = 'Prepare payment and confirm approval routing.';
            return `- ${it.name} (${it.money}, due ${it.due}${daysUntil != null ? `, due in ${Math.round(daysUntil)}d` : ''}): ${next}`;
          })
        : ['- None identified in evidence.'];

      const ovTotal = metrics?.open_overdue?.total_outstanding_amount || 0;
      const riskShare = Number(metrics?.open_overdue?.risk_bucket_share_61_90_plus || 0);
      const top5 = metrics?.open_overdue?.top5_concentration || {};
      const upCats = (lists?.upcoming_payables_category_sums || []).slice(0, 1)[0];

      const risks = [
        `- AR concentration risk: Trigger is Top-5 share receivable ${top5?.receivable != null ? `${Math.round(Number(top5.receivable) * 100)}%` : 'n/a'}. Impact is that one delayed payer can materially shift cash timing.`,
        `- High-risk AR aging: Trigger is 61–90 + 90+ share ${(riskShare * 100).toFixed(1)}%. Impact is lower collectability and higher cash timing uncertainty.`,
        upCats?.category
          ? `- Upcoming AP category pressure: Trigger is ${upCats.category} ${fmtMoney(upCats.outstanding_amount)} due within 30 days. Impact is near-term cash outflow concentration.`
          : `- Data completeness: Trigger is missing invoice_date/policy mapping for terms. Impact is less reliable timing/forecasting until mappings are fixed.`
      ];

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
    const topApCat = (lists?.upcoming_payables_category_sums || [])[0] || null;

    const factsAr = [
      `Open overdue total (all): ${fmtMoney(ovTotal)}.`,
      `Open overdue AR: ${fmtMoney(ovAR)}.`,
      `High-risk AR share (61–90 + 90+): ${(riskShare * 100).toFixed(1)}%.`,
      `Top-5 AR concentration share: ${top5?.receivable != null ? `${Math.round(Number(top5.receivable) * 100)}%` : 'n/a'}.`,
      collectSeeds.length ? `Top AR overdue counterparties: ${collectSeeds.map((x) => `${x.name} ${x.money}`).join(', ')}.` : null
    ];

    const factsAp = [
      `Upcoming due next 30 days total (all): ${fmtMoney(upTotal)}.`,
      `Upcoming AP (next 30 days): ${fmtMoney(upAP)}.`,
      topApCat?.category ? `Top upcoming AP category: ${topApCat.category} ${fmtMoney(topApCat.outstanding_amount)}.` : 'Top upcoming AP category: none identified.',
      paySeeds.length ? `Top upcoming AP counterparties: ${paySeeds.map((x) => `${x.name} ${x.money}`).join(', ')}.` : 'Top upcoming AP counterparties: none identified.'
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
      `Open overdue AR total: ${fmtMoney(ovAR)}.`,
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

    let arText = await safeCall(withFacts(buildArOverduePrompt({ timeframe: timeframeLabel, dateRange, evidenceLines, top3Collect }), factsAr), proModel, 750);
    if (!looksComplete(arText)) arText = buildArOverdueFallback();
    arText = stripLeadingSectionTitle(arText, 'AR Overdue');

    let apText = await safeCall(withFacts(buildApNext30Prompt({ timeframe: timeframeLabel, dateRange, evidenceLines, top3Pay }), factsAp), proModel, 750);
    if (!looksComplete(apText)) apText = buildApNext30Fallback();
    apText = stripLeadingSectionTitle(apText, 'AP & Next 30 Days');

    let agingText = await safeCall(withFacts(buildArAgingPrompt({ timeframe: timeframeLabel, dateRange, evidenceLines }), factsAging), proModel, 700);
    if (!looksComplete(agingText)) agingText = buildAgingFallback();
    agingText = stripLeadingSectionTitle(agingText, 'Overdue Aging');

    let fvText = await safeCall(withFacts(buildFixedVariablePrompt({ timeframe: timeframeLabel, dateRange, evidenceLines }), factsFv), proModel, 700);
    if (!looksComplete(fvText)) fvText = buildFixedVariableFallback();
    fvText = stripLeadingSectionTitle(fvText, 'Fixed vs Variable');

    // Action Plan + Risk Watchlist: prefer Gemini for better wording, but strictly validate dates (must match DB due_date).
    const normMoney = (x) => fmtMoney(Number(x || 0));
    const allowedDates = new Set();
    const allowedMoney = new Set();
    const allowedNames = new Set();
    for (const it of lists?.open_overdue_top_items || []) {
      if (it?.due_date) allowedDates.add(String(it.due_date));
      if (it?.outstanding_amount != null) allowedMoney.add(normMoney(it.outstanding_amount));
      if (it?.customer_name) allowedNames.add(String(it.customer_name));
    }
    for (const it of lists?.upcoming_due_top_items || []) {
      if (it?.due_date) allowedDates.add(String(it.due_date));
      if (it?.outstanding_amount != null) allowedMoney.add(normMoney(it.outstanding_amount));
      if (it?.customer_name) allowedNames.add(String(it.customer_name));
    }
    // Also allow aggregated Top-N amounts (counterparty sums), since Action Plan uses those figures.
    for (const it of lists?.open_overdue_top_customers || []) {
      if (it?.outstanding_amount != null) allowedMoney.add(normMoney(it.outstanding_amount));
      if (it?.customer_name) allowedNames.add(String(it.customer_name));
    }
    for (const it of lists?.upcoming_payables_top_counterparties || []) {
      if (it?.outstanding_amount != null) allowedMoney.add(normMoney(it.outstanding_amount));
      if (it?.counterparty) allowedNames.add(String(it.counterparty));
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

    const violatesRequiredEntities = (text, required) => {
      const s = String(text || '');
      return (required || []).some((r) => {
        if (r?.name && !s.includes(r.name)) return true;
        if (r?.money && !s.includes(r.money)) return true;
        if (r?.due && r.due !== 'UNKNOWN_DUE_DATE' && !s.includes(r.due)) return true;
        return false;
      });
    };

    let actionText = await safeCall(
      buildActionAndRiskPrompt({ timeframe: timeframeLabel, dateRange, evidenceLines, top3Collect, top3Pay }),
      proModel,
      1100
    );

    // Fall back if structure is wrong or any date is not from due_date.
    const requiredAr = (collectSeeds || []).slice(0, 3).map((x) => ({ name: x.name, money: x.money, due: x.due }));
    const requiredAp = (paySeeds || []).slice(0, 3).map((x) => ({ name: x.name, money: x.money, due: x.due }));

    if (
      !/Action Plan\b/i.test(actionText) ||
      !/To Collect\b/i.test(actionText) ||
      !/To Pay\b/i.test(actionText) ||
      !/Risk Watchlist\b/i.test(actionText) ||
      violatesAllowedDates(actionText) ||
      violatesAllowedMoney(actionText) ||
      violatesRequiredEntities(actionText, requiredAr) ||
      violatesRequiredEntities(actionText, requiredAp)
    ) {
      actionText = buildDeterministicActionAndRisk();
    }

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

