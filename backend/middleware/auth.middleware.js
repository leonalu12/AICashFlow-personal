// Import Supabase client

// @desc    Protect routes - verify JWT token
// - Extract token from Authorization header (Bearer token)
// - Verify token with Supabase
// - Get user from token
// - Attach user to request object (req.user)
// - Call next() if authenticated
// - Return 401 error if not authenticated

// @desc    Optional auth - attach user if token exists but don't require it
// - Similar to protect but don't throw error if no token
// - Useful for routes that work both authenticated and unauthenticated

// Export middleware functions
