

/**
 * Mock 认证中间件
 * 用于开发阶段模拟已登录用户的身份和组织
 */
const mockAuthMiddleware = (req, res, next) => {
  // 注入 Mock 数据
  req.auth = {
    userId: "1fb82ab2-11a1-4b09-86f1-4bd3e6a2246d",
    orgId: "33922f31-6875-47cb-a1c6-dc30cd2a60e0"
  };

  console.log(`[MockAuth] 身份已注入 - Org: ${req.auth.orgId} | User: ${req.auth.userId}`);

  next();
};

module.exports = mockAuthMiddleware;