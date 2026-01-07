const express = require('express');
const multer = require('multer'); // 必须加
const router = express.Router();

const {
  createSession,
  refreshToken,
  uploadFromMobile,
  getSessionStatus,
} = require('../controllers/mobileUpload.controller');

// 用内存存储，保证 req.file.buffer 可直接给 extractContract 用
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
});

// 创建会话（PC端调用）
router.post('/sessions', createSession);

// 30秒刷新 token（PC端调用）
router.post('/sessions/:sessionId/refresh-token', refreshToken);

// 手机端上传（只允许拍照页面上传）
// 必须加 upload.single('file')，否则 req.file 为 undefined
router.post('/sessions/:sessionId/upload', upload.single('file'), uploadFromMobile);

// PC端查询状态（轮询用）
router.get('/sessions/:sessionId/status', getSessionStatus);

module.exports = router;
