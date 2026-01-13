import { supabase } from './supabase';

/**
 * Session timeout callback - will be set by App component
 * This allows us to show a notification and redirect to landing page
 */
let onSessionTimeout: (() => void) | null = null;

export const setSessionTimeoutCallback = (callback: () => void) => {
  onSessionTimeout = callback;
};

/**
 * Enhanced fetch wrapper with automatic token refresh and session timeout handling
 */
export const authenticatedFetch = async (
  url: string,
  options: RequestInit = {}
): Promise<Response> => {
  try {
    // Get current session and check if token needs refresh
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();

    if (sessionError || !session) {
      console.warn('[API] No valid session found');
      if (onSessionTimeout) {
        onSessionTimeout();
      }
      throw new Error('Authentication required');
    }

    // Check if token is about to expire (within 5 minutes)
    const expiresAt = session.expires_at || 0;
    const now = Math.floor(Date.now() / 1000);
    const timeUntilExpiry = expiresAt - now;

    // If token expires in less than 5 minutes, refresh it
    if (timeUntilExpiry < 300) {
      console.log('[API] Token expiring soon, refreshing...');
      const { data: { session: newSession }, error: refreshError } = await supabase.auth.refreshSession();

      if (refreshError || !newSession) {
        console.error('[API] Token refresh failed:', refreshError);
        if (onSessionTimeout) {
          onSessionTimeout();
        }
        throw new Error('Session expired. Please login again.');
      }

      console.log('[API] Token refreshed successfully');
    }

    // Get fresh token after potential refresh
    const { data: { session: currentSession } } = await supabase.auth.getSession();

    if (!currentSession) {
      if (onSessionTimeout) {
        onSessionTimeout();
      }
      throw new Error('Authentication required');
    }

    // Add authentication header
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${currentSession.access_token}`,
      ...options.headers,
    };

    // Make the request
    const response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });

    // Handle 401 Unauthorized
    if (response.status === 401) {
      console.warn('[API] 401 Unauthorized - session expired');
      if (onSessionTimeout) {
        onSessionTimeout();
      }
      throw new Error('Session expired. Please login again.');
    }

    return response;
  } catch (error) {
    // If it's a network error or other error, log and rethrow
    console.error('[API] Request failed:', error);
    throw error;
  }
};

/**
 * Helper function to get API base URL
 */
export const getApiBaseUrl = (): string => {
  return import.meta.env.VITE_API_URL || 'http://localhost:3001';
};

/**
 * Convenience wrapper for GET requests
 */
export const apiGet = async (endpoint: string): Promise<any> => {
  const url = `${getApiBaseUrl()}${endpoint}`;
  const response = await authenticatedFetch(url, { method: 'GET' });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || error.message || `HTTP error! status: ${response.status}`);
  }

  return response.json();
};

/**
 * Convenience wrapper for POST requests
 */
export const apiPost = async (endpoint: string, data: any): Promise<any> => {
  const url = `${getApiBaseUrl()}${endpoint}`;
  const response = await authenticatedFetch(url, {
    method: 'POST',
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || error.message || `HTTP error! status: ${response.status}`);
  }

  return response.json();
};

/**
 * Convenience wrapper for PUT requests
 */
export const apiPut = async (endpoint: string, data: any): Promise<any> => {
  const url = `${getApiBaseUrl()}${endpoint}`;
  const response = await authenticatedFetch(url, {
    method: 'PUT',
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || error.message || `HTTP error! status: ${response.status}`);
  }

  return response.json();
};

/**
 * Convenience wrapper for DELETE requests
 */
export const apiDelete = async (endpoint: string): Promise<any> => {
  const url = `${getApiBaseUrl()}${endpoint}`;
  const response = await authenticatedFetch(url, { method: 'DELETE' });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || error.message || `HTTP error! status: ${response.status}`);
  }

  return response.json();
};
