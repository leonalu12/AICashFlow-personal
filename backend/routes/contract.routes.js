// backend/routes/contract.routes.js

const express = require('express');
const router = express.Router();

// 从 controller 引入刚刚写的函数
const { getAllContracts } = require('../controllers/contract.controller');

// 如果需要登录校验，可以参考 transaction.routes.js 把中间件加上
// 例如： const { authMiddleware } = require('../middleware/auth');
// 然后 router.get('/', authMiddleware, getAllContracts);

// 现在先来最简单版本：GET /api/contract
router.get('/', getAllContracts);

module.exports = router;
