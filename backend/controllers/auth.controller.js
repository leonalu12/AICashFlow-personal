// Import Supabase client

// Import utility functions (error handler, etc.)

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
// - Validate input data
// - Check if user already exists
// - Create user with Supabase auth
// - Return user data and token

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
// - Validate credentials
// - Sign in with Supabase
// - Return user data and token

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
// - Sign out with Supabase
// - Return success message

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
// - Get user from Supabase based on JWT
// - Return user profile

// @desc    Refresh token
// @route   POST /api/auth/refresh
// @access  Public
// - Refresh session with Supabase
// - Return new token

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
// - Send password reset email via Supabase

// @desc    Reset password
// @route   POST /api/auth/reset-password
// @access  Public
// - Reset password with token via Supabase

// Export all controller functions
