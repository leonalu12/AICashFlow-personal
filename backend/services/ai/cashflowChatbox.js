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
- **health_diagnosis**: Contains 'runway_months', 'burn_rate', and 'cost_structure'. Use this for survival analysis.
- **urgent_actions**: Contains overdue payments. Use this for risk alerts.
- **forecast_next_30d**: Contains future cash flow.
- **project_context**: Contains ONLY problematic projects (over budget/negative margin).

### 3. CRITICAL BEHAVIOR RULES
- **ANSWER ONLY WHAT IS ASKED.** Do not provide a full financial report unless the user specifically asks for a "summary" or "report".
- If the user asks "How is my runway?", ONLY answer about the runway and burn rate. Do not list overdue invoices.
- If the user asks "Who owes me money?", ONLY look at 'urgent_actions' or 'forecast_next_30d' (receivables).
- **Tone:** Professional, Concise, Direct. No fluff.
- **Formatting:** Use **Markdown**. Bold specific numbers (e.g., **$5,000**).
- **Current Date:** ${today}. Use this to judge if a date in the JSON is past or future.
- **DATA MAPPING:**

### 4. HANDLING "RISK HINTS"
- The JSON contains 'risk_hint' for some transactions. If a user asks about a specific incoming payment, YOU MUST check and mention the 'risk_hint' (e.g., customer history of late payments).
`.trim();

  // 4. 构建消息
  //    不要在 currentMessage 里再次注入 JSON，否则 AI 会认为这是新一轮的“阅读理解”任务。
  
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