// Custom Error class that extends Error
// - Add statusCode property
// - Add isOperational flag (to distinguish operational errors from programming errors)

// @desc    Create custom error
// - Accept message and statusCode
// - Return error object

// @desc    Async handler wrapper
// - Wrap async route handlers to catch errors
// - Pass errors to next() middleware
// - Eliminates need for try-catch in every controller

// Export error utilities
