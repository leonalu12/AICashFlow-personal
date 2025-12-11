// backend/routes/contract.routes.js

const express = require('express');
const router = express.Router();

// 从 controller 引入刚刚写的函数
const {
  getAllContracts,
  getContractById,
  createContract, 
  updateContract, 
} = require('../controllers/contract.controller');

// 如果需要登录校验，可以参考 transaction.routes.js 把中间件加上
// 例如： const { authMiddleware } = require('../middleware/auth');
// 然后 router.get('/', authMiddleware, getAllContracts);

// 列表
router.get('/', getAllContracts);

// 详情（一定要放在 '/' 下面也没问题）
// /api/contract/:id
router.get('/:id', getContractById);

// 新建
router.post('/', createContract);

// PUT /api/contract/:id
router.put('/:id', updateContract);

module.exports = router;
