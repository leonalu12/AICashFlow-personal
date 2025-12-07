// Validation middleware using express-validator or custom validation

// @desc    Validate transaction input
// - Check required fields: amount, type (income/expense), date
// - Validate amount is a positive number
// - Validate type is either 'income' or 'expense'
// - Validate date format
// - Validate category_id exists (optional)
// - Return validation errors if any

// @desc    Validate category input
// - Check required fields: name, type
// - Validate name is not empty
// - Validate type is valid
// - Validate color format (if provided)
// - Return validation errors if any

// @desc    Validate registration input
// - Check required fields: email, password, name
// - Validate email format
// - Validate password strength (min length, etc.)
// - Return validation errors if any

// @desc    Validate login input
// - Check required fields: email, password
// - Validate email format
// - Return validation errors if any

// Export validation middleware functions
