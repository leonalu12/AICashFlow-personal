/**
 * 生成 Cashflow AI Insight 的 Prompt
 * 注意：我们只喂聚合后的指标 + 少量 Top 明细，避免把整库塞进模型。
 */
function buildCashflowInsightPrompt({ timeframe, dateRange, metrics, lists }) {
  const { startDate, endDate, today } = dateRange;

  return `
You are a senior financial analyst assistant.
You will produce a concise cash flow performance insight based on the provided data from contracts and invoices/payment terms.

Data definitions (very important):
- invoice_date: invoice received date
- due_date: payment due date (deadline)
- paid_date: actual payment date
- direction=RECEIVABLE means money-in (accounts receivable); direction=PAYABLE means money-out (accounts payable)
- status can be NULL/PARTIAL/PENDING/PAID/OVERDUE
- "open overdue" means not fully paid and today > due_date
- "paid late" means paid_date > due_date
- upcoming_due represents not fully paid items due within the next 30 days from today (see the definition string in metrics).

Rules:
- Output in English.
- Use plain text only (no JSON, no markdown code fences).
- Be specific, reference numbers from the input.
- If data is insufficient, state assumptions clearly.
- If cash_safety.base_cash_balance or cash_safety.min_safe_balance is null, treat it as unknown and do not assume it is 0.
- You MUST output 6-10 bullet points (prefix each line with "* ").
- You MUST include an "Action Plan:" section with exactly 4 bullet points (prefix each with "- ").
- Do NOT leave any sentence unfinished. If you are running out of space, shorten bullets but still complete all required bullets and the Action Plan section.
- If you cannot comply, output a single line: "ERROR: INCOMPLETE_OUTPUT".

Timeframe: ${timeframe}
Date range: ${startDate} to ${endDate}
Today: ${today}

Aggregated metrics:
${JSON.stringify(metrics, null, 2)}

Key lists (trimmed):
${JSON.stringify(lists, null, 2)}
`.trim();
}

module.exports = {
  buildCashflowInsightPrompt
};

