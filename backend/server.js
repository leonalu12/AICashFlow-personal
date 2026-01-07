// Import required dependencies
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');



// Import Supabase configuration
const { supabase } = require('./config/supabase.js');

const mockAuthMiddleware = require('./middleware/auth.middleware.js'); // 引入中间件

// Import routes
const homeRoutes = require('./routes/home.routes');
const contractRoutes = require('./routes/contract.routes');
const cashflowRoutes = require('./routes/analytics/cashflow');
const customersRoutes = require('./routes/customers.routes');
const projectsRoutes = require('./routes/projects.routes');
const extractRoutes = require('./routes/extract.routes'); const mobileUploadRoutes = require('./routes/mobileUpload.routes');


// Import error middleware
const { notFound, errorHandler } = require('./middleware/error.middleware');

// Initialize express app
const app = express();

// Middleware setup
app.use(helmet()); // Security headers
app.use(cors({
    origin: ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3002'],
    credentials: true
})); // Cross-origin requests
app.use(express.json()); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies
app.use(morgan('dev')); // Request logging
app.use(compression()); // Response compression

// 全局注册 Mock 中间件，必须放在你的业务路由之前
app.use(mockAuthMiddleware);

// Health check route
app.get('/', (req, res) => {
    res.json({
        status: 'success',
        message: 'CashFlow AI API is running',
        version: '1.0.0',
        timestamp: new Date().toISOString()
    });
});

app.get('/health', (req, res) => {
    res.json({
        status: 'success',
        message: 'Server is healthy',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

// Test Supabase connection
app.get('/test-db', async (req, res) => {
    const { data, error } = await supabase.from('users').select('*').limit(1);
    if (error) res.status(500).json({ error: error.message });
    else res.json({ data });
});

// API Routes
app.use('/api/home', homeRoutes);
// app.use('/api/auth', authRoutes); // TODO: Implement auth routes
app.use('/api/contract', contractRoutes);
app.use('/api/analytics/cashflow', cashflowRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api/extract', extractRoutes);
app.use('/api/mobile-upload', mobileUploadRoutes);

// 404 handler for unknown routes
app.use(notFound);

// Global error handler (must be last)
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 3001;
const server = app.listen(PORT, () => {
    console.log(`
    CashFlow AI Server Started!
    Environment: ${process.env.NODE_ENV || 'development'}
    Port: ${PORT}
    URL: http://localhost:${PORT}
  `);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
    console.error('Unhandled Promise Rejection:', err);
    server.close(() => process.exit(1));
});

module.exports = app;
