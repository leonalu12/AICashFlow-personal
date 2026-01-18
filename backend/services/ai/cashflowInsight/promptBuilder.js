/**
 * Build Cashflow AI Insight prompt (token optimized)
 * - Feed only aggregated metrics + trimmed lists
 * - Output: paragraphs first, then Action Plan bullets
 */
function buildCashflowInsightPrompt({ timeframe, dateRange, metrics, lists, evidenceLines = [] }) {
  const { startDate, endDate, today } = dateRange;

  return `
You are a senior financial analyst.
Goal: produce a short, hard-hitting operating memo (CFO style) grounded in evidence.
Focus areas: overdue collections (AR) and expense control (AP / payables).

Output requirements (strict):
- Output in English.
- Plain text only (no JSON, no markdown code fences).
- Do NOT include any preamble like "Okay, here's...".
- Write 8–12 sentences total, split into exactly 3 short paragraphs:
  1) Summary (2–4 sentences)
  2) Drivers & Structure (3–5 sentences)
  3) Risks (2–3 sentences)
- You MUST reuse the exact numbers from the EVIDENCE lines. Do not introduce new numbers.
- You MUST NOT invent causes (e.g., "pricing issues" / "customer service") unless directly supported by the evidence.
- Then write:
  Action Plan:
  To Collect (AR - Top 3):
  - <bullet 1: name a counterparty + overdue amount + target date>
  - <bullet 2>
  - <bullet 3>
  To Pay (AP - Top 3 due in next 30 days):
  - <bullet 1: name a counterparty + amount + due window>
  - <bullet 2>
  - <bullet 3>
- Finally write:
  Risk Watchlist:
  - <risk 1 with a threshold/trigger>
  - <risk 2>
  - <risk 3>
- If cash_safety.base_cash_balance or cash_safety.min_safe_balance is null, treat it as unknown (do not assume 0).
- Do NOT leave any sentence unfinished. If you cannot comply, output exactly: "ERROR: INCOMPLETE_OUTPUT".

Timeframe: ${timeframe}
Date range: ${startDate} to ${endDate}
Today: ${today}

EVIDENCE (source of truth; cite these numbers):
${(evidenceLines || []).map((l) => `- ${String(l)}`).join('\n')}

SUPPORTING LISTS (for naming counterparties/items; do not dump all data):
${JSON.stringify(lists)}
`.trim();
}

module.exports = {
  buildCashflowInsightPrompt
};

