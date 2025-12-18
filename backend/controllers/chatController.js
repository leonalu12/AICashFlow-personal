const { handleFinancialChat } = require('../services/ai/cashflowChatbox');

// POST /api/cashflow/chat
async function chatController(req, res) {
  try {
    const { orgId } = req.auth;
    const { message, history } = req.body;
    
    // 简单的参数校验
    if (!message) return res.status(400).json({ error: 'Message is required' });

    // 执行核心逻辑
    const result = await handleFinancialChat(orgId, message, history);

    // 返回结果
    res.json({
      text: result.reply,
      role: 'assistant'
    });

  } catch (error) {
    console.error('Chat API Error:', error);
    res.status(500).json({ error: 'Ai is not able to respond right now, please try again later.' });
  }
}

module.exports = { chatController };