const { getFinancialContext } = require('./financialDataService');
const { bedrockChat } = require('./bedrockText'); 

/**
 * @param {string} orgId - 组织ID
 * @param {string} userMessage - 用户当前的问题
 * @param {Array} history - 前端传来的历史记录
 */
async function handleFinancialChat(orgId, userMessage, history = []) {
  
  // 1. 【实时获取数据】
  let financialContextJson;
  try {
    financialContextJson = await getFinancialContext(orgId);
  } catch (error) {
    console.error("Fetch context failed:", error);
    // 如果数据库挂了，给一个空的上下文，防止程序崩溃
    financialContextJson = JSON.stringify({ error: "Data unavailable temporarily" });
  }

  // 2. 【构建 System Prompt】
  const systemPrompt = `
    You are an expert CFO AI Assistant.
    Your goal is to help the business owner understand their cash flow using the provided data.

    === DATA INTERPRETATION RULES ===
    1. **Structure:**
       - "meta.balance_available": If false, do NOT analyze total wealth/safety margin. Focus on cash flow (in/out).
       - "risks_overdue": Money that should have been paid/received but hasn't. High priority.
       - "upcoming_schedule": Future cash movements. Use this for forecasting.
    2. **Terminology:**
       - "PAYABLE" / "OUTFLOW" = Negative (Spending).
       - "RECEIVABLE" / "INFLOW" = Positive (Income).
    3. **Tone:**
       - Professional, concise, and actionable.
       - If asking about risks, look at "risks_overdue".
       - If asking about future, look at "upcoming_schedule".

    === REAL-TIME FINANCIAL CONTEXT ===
    ${financialContextJson}
    ===================================

    Current Date: ${new Date().toISOString().split('T')[0]}
    Answer the user's question based STRICTLY on the above data.
  `;
// =========== 添加这段调试代码 ===========
  console.log("---------------------------------------------------");
  console.log("🔍 [DEBUG] 正在发送给 AI 的 System Prompt:");
  console.log(systemPrompt); // <--- 这里会打印出包含真实数据的完整文本
  console.log("---------------------------------------------------");

  // 3. 【构建消息历史】
  // 将新问题追加到历史记录末尾
  const newMessages = [
    ...history, 
    { 
      role: 'user', 
      content: [{ text: userMessage }] 
    }
  ];

  // 4. 【调用 AI】
  const aiReply = await bedrockChat({
    messages: newMessages,
    systemText: systemPrompt
  });

  return {
    reply: aiReply,
    // 可以选择返回最新的 context 给前端调试，或者只返回 reply
    // contextUsed: JSON.parse(financialContextJson) 
  };
}

module.exports = { handleFinancialChat };