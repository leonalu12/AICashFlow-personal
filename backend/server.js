// 1. 引入环境变量 (必须放在最前面)
require('dotenv').config();

// 2. 引入依赖包
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');

// 引入 Supabase 配置 
const { supabase } = require('./config/supabase.js'); 

// 在这里引入 contract 路由
const contractRoutes = require('./routes/contract.routes'); 
// 在这里引入 cashflow 路由
const cashflowRoutes = require('./routes/analytics/cashflow');

// 3. 初始化 Express 应用
const app = express();
const PORT = process.env.PORT || 5000;

// 4. 配置中间件 (Middleware)
app.use(helmet());      // 安全头
app.use(compression()); // 压缩响应
app.use(morgan('dev')); // 打印日志
app.use(cors());        // 允许跨域
app.use(express.json());// 解析 JSON 请求体

// 在这里测试 Supabase 连接
app.get('/test-db', async (req, res) => {
   const { data, error } = await supabase.from('users').select('*').limit(1);
   if (error) res.status(500).json({ error: error.message });
   else res.json({ data });
});

// API Routes
app.use('/api/contract', contractRoutes);
app.use('/api/analytics/cashflow', cashflowRoutes);

// 6. 启动服务器 (这一步最重要，让程序不退出)
app.listen(PORT, () => {
  console.log(`\n################################################`);
  console.log(`✅ 服务器已启动! 运行在: http://localhost:${PORT}`);
  console.log(`################################################\n`);
});




// Import routes

// Initialize express app

// Middleware setup
// - helmet for security headers
// - cors for cross-origin requests
// - express.json() for parsing JSON bodies
// - express.urlencoded() for parsing URL-encoded bodies
// - morgan for logging
// - compression for response compression

// API Routes
// - Mount your route handlers here (e.g., /api/auth, /api/transactions, etc.)

// Health check route
// - GET / or /health

// Error handling middleware
// - 404 handler for unknown routes
// - Global error handler

// Start server
// - Define PORT from environment variable or default
// - Listen on PORT
// - Log server startup message
