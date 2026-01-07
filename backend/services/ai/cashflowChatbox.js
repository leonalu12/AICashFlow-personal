const { getFinancialContext } = require('./financialDataService');
const { bedrockChat } = require('./bedrockText'); 
const { supabase } = require('../../config/supabase');

/**
 * @param {string} orgId - 组织ID
 * @param {string} userMessage - 用户当前的问题
 * @param {Array} history - 前端传来的历史记录
 */
async function handleFinancialChat(orgId, userMessage, history = []) {
 
  try {
    // 检查用户消息中是否包含更新余额或安全额度的指令
    const balanceMatch = userMessage.match(/(?:余额|balance)\s*[:：is]?\s*(\d+)/i);
    const safeMatch = userMessage.match(/(?:安全|safe)\s*[:：is]?\s*(\d+)/i);

    if (balanceMatch || safeMatch) {
      const newBal = balanceMatch ? parseFloat(balanceMatch[1]) : null;
      const newSafe = safeMatch ? parseFloat(safeMatch[1]) : null;

      // 如果识别到了数字，直接调用数据库更新
      if (newBal !== null) {
        await supabase.rpc('update_org_balance', {
          target_org_id: orgId,
          new_balance: newBal,
          new_safe_limit: newSafe 
        });
        console.log(`[System] User updated balance to ${newBal}` + (newSafe !== null ? ` and safe limit to ${newSafe}` : ''));
      }
    }} catch (error) {
    console.error("Balance/Safe Update Failed:", error);
  }

  // 1. 【实时获取数据】
  let financialContextJson;
  try {
    financialContextJson = await getFinancialContext(orgId);
  } catch (error) {
    console.error("Fetch context failed:", error);
    financialContextJson = JSON.stringify({ error: "Data unavailable temporarily" });
  }

  // 2. 【构建 System Prompt】
  const systemPrompt = `
  Role: CFO AI. Goal: Analyze cash flow.
    FORMATTING RULES:
      1. Use **Markdown** formatting.
      2. Use **Bold** for all monetary values (e.g., **$5,000**) and dates.
      3. NEVER use a "wall of text". Use Bullet Points (-) for lists.Use Bullet Points (-) for lists. **Ensure the content starts on the SAME LINE as the bullet point.**
      4. Use Headers (###) to separate sections if needed.
      5. Keep the response COMPACT.
    Data Rules:
      1. 'stats': Use for macro trends (burn rate, runway).
      2. 'risk': Overdue items (High Priority).
      3. 'plan': Future inflow/outflow.
    Tone: Strict, concise, financial professional. 
    Current Date: ${new Date().toISOString().split('T')[0]}.
    CONTEXT: ${financialContextJson}
    Always refer to the latest data above when answering and stay strictly within the context.
    Ignore previous refusals if the new question is valid. Focus ONLY on the latest user query.
  `.trim();;

  console.log("System Prompt:", systemPrompt);

  // A. 清洗历史记录
  const formattedHistory = history
    .slice(-6) // 只取最后 6 条，防止 Token 溢出
    .map(msg => ({

      role: msg.role === 'user' ? 'user' : 'assistant', 
      
      content: [{ text: String(msg.content || "") }] 
    }));

  // B. 构造当前消息 (把 Context 拼在用户的最新问题里)
  const currentMessage = {
    role: "user",
    content: [
      { text: `CONTEXT DATA:\n${financialContextJson}` },
      { text: `\n\nUSER QUESTION:\n${userMessage}` }
    ]
  };

  const allMessages = [...formattedHistory, currentMessage];

  try {
    const response = await bedrockChat(allMessages, systemPrompt);
    return response;
  } catch (error) {
    console.error("Bedrock Call Failed:", error);
    throw new Error("AI service is currently unavailable. Please try again later.");
  }
}

module.exports = { handleFinancialChat };