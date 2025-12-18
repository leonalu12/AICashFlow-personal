

/**
 * Mock 认证中间件
 * 用于开发阶段模拟已登录用户的身份和组织
 */
const mockAuthMiddleware = (req, res, next) => {
  // 注入 Mock 数据
  req.auth = {
    userId: "1fb82ab2-11a1-4b09-86f1-4bd3e6a2246d",
    orgId: "4f226adb-871b-42b2-99c1-299db36193e3"
  };

  console.log(`[MockAuth] 身份已注入 - Org: ${req.auth.orgId} | User: ${req.auth.userId}`);

  next();
};

module.exports = mockAuthMiddleware;