const { getFinancialContext } = require('./financialDataService');
const { geminiChat } = require('./geminiText');
const { supabase } = require('../../config/supabase');

async function handleFinancialChat(orgId, userMessage, history = []) {

  try {
  const balanceMatch = userMessage.match(/(?:余额|balance)\s*(?:is|[:：])?\s*(\d+)/i);
  const safeMatch = userMessage.match(/(?:安全|safe)\s*(?:is|[:：])?\s*(\d+)/i);
    if (balanceMatch || safeMatch) {
      const newBal = balanceMatch ? parseFloat(balanceMatch[1]) : null;
      const newSafe = safeMatch ? parseFloat(safeMatch[1]) : null;
      if (newBal !== null) {
        await supabase.rpc('update_org_balance', {
          target_org_id: orgId,
          new_balance: newBal,
          new_safe_limit: newSafe 
        });
      }
    }
  } catch (error) {
    console.error("Update Failed:", error);
  }

  // 1. 获取数据
  let financialContextJson;
  try {
    financialContextJson = await getFinancialContext(orgId);
  } catch (error) {
    financialContextJson = JSON.stringify({ error: "Data unavailable" });
  }

  // 2. 获取当前系统时间（用于 Prompt）
  const today = new Date().toISOString().split('T')[0];
  
  // 3. 构建 System Prompt
const systemPrompt = `
You are the CFO AI. Your goal is to answer questions based on the provided financial data.

### 1. CONTEXT DATA (Real-time Source of Truth)
${financialContextJson}

### 2. DATA STRUCTURE EXPLANATION
- **health_diagnosis**:
  - metrics.current_cash
  - metrics.safety_threshold
  - metrics.avg_monthly_burn
  - metrics.absolute_runway_months
  - metrics.safe_runway_months
  Use this for runway, burn rate, and survival analysis.

- **urgent_actions**:
  - items[]: overdue or past-due transactions.
  Use this for risk alerts and "who is overdue".

- **forecast_future**:
  - items[]: upcoming transactions in the next 180 days.
  - **CALCULATION RULE**: The JSON provides raw data for 180 days. If the user asks for a specific shorter period (e.g., "Predict next 30 days"), you **MUST** filter the 'items' list by date (from ${today} to ${today} + 30 days) and **calculate** the sum of RECEIVABLE minus PAYABLE yourself.
  - Do NOT say you lack data if the raw items are present. Calculate the total.

- **recent_cashflow**:
  - last_30d, last_90d
  Use this for short-term performance trends.

- **cashflow_structure**:
  - last_180d.receivable
  - last_180d.payable
  Use this for AR/AP balance analysis.

- **counterparty_concentration**:
  - Top counterparties by total amount.
  Use this for dependency risk analysis.

- **growth_trends**:
  - monthly_yoy
  - quarterly_yoy
  Use this for growth and decline comparisons.

### 3. CRITICAL BEHAVIOR RULES
- **ANSWER ONLY WHAT IS ASKED.**
  Do not provide a full financial report unless the user explicitly asks for a "summary" or "report".

- **CALCULATION IS REQUIRED:** - "Never invent data" means do not hallucinate transactions that don't exist.
  - However, **you ARE expected to perform math** (sums, differences, averages) on the data provided. 
  - If asked for a "30-day prediction", sum the known future transactions in that range.

- If the user asks:
  - "How is my runway?" → ONLY use:
    - health_diagnosis.metrics.avg_monthly_burn
    - health_diagnosis.metrics.absolute_runway_months
    - health_diagnosis.metrics.safe_runway_months

  - "Who owes me money?" → ONLY look at:
    - urgent_actions.items (RECEIVABLE)
    - forecast_future.items (RECEIVABLE)

  - "What are my biggest expenses?" → ONLY use:
    - expense_analysis.top_single_payments

- **Tone:** Professional, concise, direct. No fluff.
- **Formatting:** Use **Markdown**. Bold specific numbers (e.g., **$5,000**).
- **Current Date:** ${today}. Use this to judge if a date in the JSON is past or future.

### 4. HANDLING "RISK HINTS"
- The JSON contains 'risk_hint' for some transactions.
- If a user asks about a specific incoming payment, YOU MUST check and mention the 'risk_hint'
  (e.g., customer history of late payments).
`.trim();

  // 4. 构建消息
  const formattedHistory = history
    .slice(-6)
    .map(msg => ({
      role: msg.role === 'user' ? 'user' : 'assistant', 
      content: [{ text: String(msg.content || "") }] 
    }));

  const currentMessage = {
    role: "user",
    content: [
      { text: userMessage } 
    ]
  };

  const allMessages = [...formattedHistory, currentMessage];

  try {
    const response = await geminiChat(allMessages, systemPrompt);
    return response;
  } catch (error) {
    console.error("Gemini Call Failed:", error);
    throw new Error("Service unavailable.");
  }
}

module.exports = { handleFinancialChat };