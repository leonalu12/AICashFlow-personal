const { getCashflowInsight, getCashflowInsightPrompt } = require('../services/ai/cashflowInsight.service');

const getCashflowInsightHandler = async (req, res, next) => {
  try {
    // AI 结果我们在服务层已有缓存（month cache），这里禁止浏览器/代理用 ETag 导致 304（304 会让前端拿不到 body）
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    res.removeHeader('ETag');

    const { orgId } = req.auth;
    const { period, force } = req.query;
    // 后端只走真实 Gemini（不降级 mock）。
    // 为避免影响潜在的其他调用方，这里仍支持 week/month/year；产品侧（月度 strict + localStorage）不受影响。
    const timeframe = period || 'month';

    if (!['week', 'month', 'year'].includes(timeframe)) {
      return res.status(400).json({
        error: 'Invalid period parameter. Use week, month, or year.'
      });
    }

    try {
      const result = await getCashflowInsight({ orgId, timeframe, force: String(force) === 'true' });
      return res.status(200).json({
        success: true,
        data: result
      });
    } catch (err) {
      // 明确化模型错误，方便前端“保留上次结果 + 提示重试”
      const status =
        err?.statusCode ||
        (err?.code === 'GEMINI_RATE_LIMIT' ? 429 : (err?.code === 'GEMINI_FAILED' ? 503 : 500));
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
    // 同上：避免 prompt 调试接口被缓存成 304
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    res.removeHeader('ETag');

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

