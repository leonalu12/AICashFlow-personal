// Import Supabase client

// Import utility functions

// @desc    Get all transactions for current user
// @route   GET /api/transactions
// @access  Private
// - Get user ID from request (set by auth middleware)
// - Query transactions table filtered by user_id
// - Support pagination, filtering, sorting
// - Return transactions array

// @desc    Get single transaction
// @route   GET /api/transactions/:id
// @access  Private
// - Get transaction by ID
// - Verify transaction belongs to current user
// - Return transaction data

// @desc    Create new transaction
// @route   POST /api/transactions
// @access  Private
// - Validate input data (amount, type, category, date, etc.)
// - Create transaction in Supabase
// - Return created transaction

// @desc    Update transaction
// @route   PUT /api/transactions/:id
// @access  Private
// - Get transaction by ID
// - Verify ownership
// - Update transaction data
// - Return updated transaction

// @desc    Delete transaction
// @route   DELETE /api/transactions/:id
// @access  Private
// - Get transaction by ID
// - Verify ownership
// - Delete from database
// - Return success message

// @desc    Get transaction statistics
// @route   GET /api/transactions/stats
// @access  Private
// - Calculate total income
// - Calculate total expenses
// - Calculate net cash flow
// - Group by categories, time periods, etc.
// - Return statistics object

// Export all controller functions
