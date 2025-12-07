// @desc    Handle 404 errors - route not found
// - Create error with 404 status
// - Pass to next error handler

// @desc    Global error handler
// - Log error to console
// - Determine status code (use error.statusCode or default to 500)
// - Format error response
// - Include stack trace in development mode only
// - Send JSON error response with message and status

// Export middleware functions
