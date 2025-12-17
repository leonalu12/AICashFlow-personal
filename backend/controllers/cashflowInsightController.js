const { getCashflowInsight, getCashflowInsightPrompt } = require('../services/ai/cashflowInsight.service');

const getCashflowInsightHandler = async (req, res, next) => {
  try {
    const { orgId } = req.auth;
    const { period } = req.query;
    // 后端只走真实 Bedrock（不降级 mock）。
    // 为避免影响潜在的其他调用方，这里仍支持 week/month/year；产品侧（月度 strict + localStorage）不受影响。
    const timeframe = period || 'month';

    if (!['week', 'month', 'year'].includes(timeframe)) {
      return res.status(400).json({
        error: 'Invalid period parameter. Use week, month, or year.'
      });
    }

    try {
      const result = await getCashflowInsight({ orgId, timeframe });
      return res.status(200).json({
        success: true,
        data: result
      });
    } catch (err) {
      // 明确化模型错误，方便前端“保留上次结果 + 提示重试”
      const status =
        err?.statusCode ||
        (err?.code === 'BEDROCK_RATE_LIMIT' ? 429 : (err?.code === 'BEDROCK_FAILED' ? 503 : 500));
      return res.status(status).json({
        success: false,
        error: err?.message ? String(err.message) : String(err),
        code: err?.code || 'INSIGHT_FAILED'
      });
    }
  } catch (error) {
    next(error);
  }
};

const getCashflowInsightPromptHandler = async (req, res, next) => {
  try {
    // 只在开发/显式开启时暴露（避免生产泄漏业务明细）
    const allow = process.env.NODE_ENV !== 'production' || process.env.ENABLE_INSIGHT_PROMPT_DEBUG === 'true';
    if (!allow) {
      return res.status(404).json({ success: false, error: 'Not found' });
    }

    const { orgId } = req.auth;
    const { period } = req.query;
    const timeframe = period || 'month';

    if (!['week', 'month', 'year'].includes(timeframe)) {
      return res.status(400).json({
        error: 'Invalid period parameter. Use week, month, or year.'
      });
    }

    const result = await getCashflowInsightPrompt({ orgId, timeframe });
    return res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCashflowInsightHandler,
  getCashflowInsightPromptHandler
};

