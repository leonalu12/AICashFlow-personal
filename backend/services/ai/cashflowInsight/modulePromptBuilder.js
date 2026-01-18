function bulletLines(lines) {
  return (lines || []).map((l) => `- ${String(l)}`).join('\n');
}

function buildModulePromptBase({ timeframe, dateRange, evidenceLines }) {
  const { startDate, endDate, today } = dateRange;
  return `
You are a finance analyst writing for a business user.
Write in clear, professional English. Complete sentences.
Be specific. Do not invent causes. Only use the evidence provided.

Timeframe: ${timeframe}
Date range: ${startDate} to ${endDate}
Today: ${today}

EVIDENCE (source of truth):
${bulletLines(evidenceLines)}
`.trim();
}

function buildNarrativeSummaryPrompt({ timeframe, dateRange, evidenceLines }) {
  return `
${buildModulePromptBase({ timeframe, dateRange, evidenceLines })}

Task: Write a concise narrative summary for a financial report.
- 2 to 3 short paragraphs.
- Explain what matters most, using numbers from EVIDENCE.
- Use a calm, professional tone. Avoid jargon where possible.
- Do NOT include any lists or headings.
`.trim();
}

function buildArOverduePrompt({ timeframe, dateRange, evidenceLines, top3Collect }) {
  return `
${buildModulePromptBase({ timeframe, dateRange, evidenceLines })}

Task: Write the "AR Overdue" section.
- Return ONLY the body text (no headings, no bullets, do NOT repeat the section title).
- 4 to 6 sentences, one short paragraph, professional and clear (not chatty).
- Keep it concise (target 70–110 words).
- Must mention: open overdue total, AR portion, high-risk aging share (61–90 + 90+), and concentration (Top-5 share if available).
- Mention the top 1–3 counterparties (names + amounts) and give one concrete next step (can be 1 sentence covering all).
- Do not invent reasons. If data is missing, say "data mapping may be incomplete".

Top-3 to collect (AR):
${bulletLines(top3Collect)}
`.trim();
}

function buildApNext30Prompt({ timeframe, dateRange, evidenceLines, top3Pay }) {
  return `
${buildModulePromptBase({ timeframe, dateRange, evidenceLines })}

Task: Write the "AP & Next 30 Days" section.
- Return ONLY the body text (no headings, no bullets, do NOT repeat the section title).
- 4 to 6 sentences, one short paragraph, professional and clear.
- Keep it concise (target 70–110 words).
- Must mention: upcoming AP total (if available), top categories (or state none), and top 1–3 pay counterparties (or state none).
- If AP exists but categories/counterparties are missing, say "data mapping may be incomplete" rather than guessing.

Top-3 to pay (AP, due in next 30 days):
${bulletLines(top3Pay)}
`.trim();
}

function buildArAgingPrompt({ timeframe, dateRange, evidenceLines }) {
  return `
${buildModulePromptBase({ timeframe, dateRange, evidenceLines })}

Task: Write the "Overdue Aging" section (AR only).
- Return ONLY the body text (no headings, no bullets, do NOT repeat the section title).
- 4 to 6 sentences, one short paragraph, professional and clear.
- Keep it concise (target 60–95 words).
- Focus only on AR (receivables) open overdue aging.
- Mention the top aging buckets (largest first) and the high-risk share (61–90 + 90+).
- Explain why the bucket mix matters for cash timing (no invented causes; use only evidence).
`.trim();
}

function buildFixedVariablePrompt({ timeframe, dateRange, evidenceLines }) {
  return `
${buildModulePromptBase({ timeframe, dateRange, evidenceLines })}

Task: Write the "Fixed vs Variable (Paid Payables)" section.
- Return ONLY the body text (no headings, no bullets, do NOT repeat the section title).
- 4 to 6 sentences, one short paragraph, professional and clear.
- Keep it concise (target 60–95 words).
- Use the fixed vs variable split from evidence and interpret what it implies about controllability and forecasting.
- Mention top paid categories if available; if not available, state that clearly in one sentence (no filler).
`.trim();
}

function buildActionAndRiskPrompt({ timeframe, dateRange, evidenceLines, top3Collect, top3Pay }) {
  return `
${buildModulePromptBase({ timeframe, dateRange, evidenceLines })}

Task: Write the "Action Plan" and "Risk Watchlist".

Output format (strict):
Action Plan:
To Collect (AR - Top 3):
- <Counterparty> ($X, due YYYY-MM-DD): <1–2 short sentences describing the next steps in a professional tone>
- <...>
- <...>
To Pay (AP - Top 3 due in next 30 days):
- <Counterparty> ($X, due YYYY-MM-DD): <1–2 short sentences describing the next steps in a professional tone>
- <...>
- <...>
Risk Watchlist:
- <Risk>: <Trigger sentence>. <Impact sentence>.
- <...>
- <...>

Style:
- Same tone as the analysis above: professional, clear, and concise. Full sentences.
- Do not add extra headings or preambles. Do not add extra bullets beyond the required counts.
- Avoid stiff template words like "Amount:", "Due:", "Next step:".
- Do not invent any dates or amounts; copy them exactly from DATA TO USE.

DATA TO USE (copy values exactly; do not change formatting):
Top-3 to collect (AR):
${bulletLines(top3Collect)}

Top-3 to pay (AP):
${bulletLines(top3Pay)}
`.trim();
}

module.exports = {
  buildNarrativeSummaryPrompt,
  buildArOverduePrompt,
  buildApNext30Prompt,
  buildArAgingPrompt,
  buildFixedVariablePrompt,
  buildActionAndRiskPrompt
};

