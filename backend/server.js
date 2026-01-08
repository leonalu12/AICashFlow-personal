// Import required dependencies
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const multer = require('multer');



// Import Supabase configuration
const { supabase } = require('./config/supabase.js');

const authMiddleware = require('./middleware/auth.middleware.js'); // Real auth middleware

// Import routes
const homeRoutes = require('./routes/home.routes');
const contractRoutes = require('./routes/contract.routes');
const cashflowRoutes = require('./routes/analytics/cashflow');
const customersRoutes = require('./routes/customers.routes');
const projectsRoutes = require('./routes/projects.routes');
const extractRoutes = require('./routes/extract.routes'); const mobileUploadRoutes = require('./routes/mobileUpload.routes');

// Import mobile upload controller for unprotected route
const { uploadFromMobile } = require('./controllers/mobileUpload.controller');


// Import error middleware
const { notFound, errorHandler } = require('./middleware/error.middleware');

// Initialize express app
const app = express();

// Rate limiting configuration (more lenient in development)
const isDevelopment = process.env.NODE_ENV !== 'production';

const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: isDevelopment ? 10000 : 100, // Development: 10000 requests, Production: 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

// Stricter rate limiter for file uploads and resource-intensive endpoints
const strictLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: isDevelopment ? 1000 : 10, // Development: 1000 requests, Production: 10 requests per windowMs
    message: 'Too many file upload requests, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
});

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

// Apply general rate limiting to all routes
app.use(generalLimiter);

// Public routes (no authentication required)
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

// Test Supabase connection (public for testing)
app.get('/test-db', async (req, res) => {
    const { data, error } = await supabase.from('users').select('*').limit(1);
    if (error) res.status(500).json({ error: error.message });
    else res.json({ data });
});

// Unprotected mobile upload route (no auth required)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
});
app.post('/api/mobile-upload/sessions/:sessionId/upload', upload.single('file'), uploadFromMobile);

// Apply authentication middleware to all API routes
app.use(authMiddleware);

// Protected API Routes (require authentication)
app.use('/api/home', homeRoutes);
// app.use('/api/auth', authRoutes); // TODO: Implement auth routes
app.use('/api/contract', contractRoutes);
app.use('/api/analytics/cashflow', cashflowRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api/mobile-upload', mobileUploadRoutes);
// File upload endpoint has stricter rate limiting
app.use('/api/extract', strictLimiter, extractRoutes);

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
