// Import Supabase client

// Import utility functions

// @desc    Get all categories
// @route   GET /api/categories
// @access  Private
// - Get user ID from request
// - Fetch both user-created and default categories
// - Return categories array

// @desc    Get single category
// @route   GET /api/categories/:id
// @access  Private
// - Get category by ID
// - Verify access (owned by user or is default category)
// - Return category data

// @desc    Create new category
// @route   POST /api/categories
// @access  Private
// - Validate input (name, type, icon, color, etc.)
// - Create category in database
// - Return created category

// @desc    Update category
// @route   PUT /api/categories/:id
// @access  Private
// - Get category by ID
// - Verify ownership (can't update default categories)
// - Update category data
// - Return updated category

// @desc    Delete category
// @route   DELETE /api/categories/:id
// @access  Private
// - Get category by ID
// - Verify ownership (can't delete default categories)
// - Check if category is being used by any transactions
// - Delete or handle reassignment
// - Return success message

// Export all controller functions
