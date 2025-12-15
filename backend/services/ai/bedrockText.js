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

module.exports = {
  bedrockConverseText
};

