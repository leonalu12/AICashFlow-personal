const { BedrockRuntimeClient, ConverseCommand } = require('@aws-sdk/client-bedrock-runtime');
require('dotenv').config();

let _client;
let _clientRegion;

function getBedrockClient() {
  // Insight 模型固定走 Sydney（ap-southeast-2），避免影响合同提取的 region
  const region = process.env.BEDROCK_INSIGHT_REGION || 'ap-southeast-2';
  if (_client && _clientRegion === region) return _client;
  _clientRegion = region;
  _client = new BedrockRuntimeClient({ region });
  return _client;
}

/**
 * 使用 Bedrock Converse API 发送纯文本 prompt，返回纯文本结果
 * @param {object} params
 * @param {string} params.prompt
 * @param {string=} params.modelId
 * @param {number=} params.temperature
 * @param {number=} params.maxTokens
 * @returns {Promise<string>}
 */
async function bedrockConverseText({
  prompt,
  // Insight 专用模型：默认 Claude 3 Sonnet（不要复用合同提取的模型变量）
  modelId = process.env.BEDROCK_INSIGHT_MODEL_ID || 'anthropic.claude-3-sonnet-20240229-v1:0',
  temperature = 0.2,
  maxTokens = 900
}) {
  if (!modelId) {
    throw new Error('Missing BEDROCK_INSIGHT_MODEL_ID in environment variables.');
  }
  if (!prompt) {
    throw new Error('Missing prompt.');
  }

  const command = new ConverseCommand({
    modelId,
    messages: [
      {
        role: 'user',
        content: [{ text: prompt }]
      }
    ],
    inferenceConfig: { temperature, maxTokens }
  });

  const client = getBedrockClient();
  const response = await client.send(command);
  const text = response?.output?.message?.content?.[0]?.text || '';
  return String(text).trim();
}

/**
 * 【新功能】支持上下文和多轮对话的 AI 聊天接口
 * @param {object} params
 * @param {Array} params.messages - 聊天记录 [{ role: 'user', content: [...] }, ...]
 * @param {string} params.systemText - 系统提示词（包含财务数据）
 * @param {string=} params.modelId
 */
async function bedrockChat({
  messages,
  systemText,
  modelId = process.env.BEDROCK_INSIGHT_MODEL_ID || 'anthropic.claude-3-sonnet-20240229-v1:0',
  temperature = 0.5, // 聊天稍微灵活一点
  maxTokens = 2000   // 给 AI 更多空间解释
}) {
  const client = getBedrockClient();

  // 构造 System Prompt 对象
  // Bedrock Converse API 要求 system 是一个数组 [{ text: '...' }]
  const system = systemText ? [{ text: systemText }] : [];

  const command = new ConverseCommand({
    modelId,
    messages, // 传入整个对话历史
    system,   // 传入“大脑设定”和“数据”
    inferenceConfig: { temperature, maxTokens }
  });

  try {
    const response = await client.send(command);
    return response?.output?.message?.content?.[0]?.text || '';
  } catch (err) {
    console.error('Bedrock Chat Error:', err);
    throw err; // 抛出错误让上层处理
  }
}

module.exports = {
  bedrockConverseText, // 保留你原来的函数
  bedrockChat          // 导出新函数
};