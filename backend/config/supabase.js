// Import createClient from @supabase/supabase-js

// Get Supabase URL and keys from environment variables

// Create and export Supabase client instance
// - Use anon key for client-side operations
// - Consider creating separate admin client with service role key for server-side operations

// Export both clients if needed

// backend/src/config/supabase.js

const { createClient } = require('@supabase/supabase-js');

// Get Supabase URL and keys from environment variables
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Validate that required environment variables are set
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables. Please check your .env file.');
}

// Create Supabase client with anon key (respects Row Level Security)
// Use this for user-specific operations
const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Create admin client with service role key (bypasses Row Level Security)
// Use this ONLY for server-side operations that need admin access
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Export both clients
module.exports = {
  supabase,       // Regular client - respects RLS
  supabaseAdmin   // Admin client - full access (use carefully!)
};
