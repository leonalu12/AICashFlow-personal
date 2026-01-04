/**
 * AI Insight Cache Utility
 * Caches AI-generated insights to avoid redundant API calls
 */

interface CachedInsight {
  text: string;
  timestamp: number;
  dataHash: string;
  timeframe: string;
}

const CACHE_KEY_PREFIX = 'ai_insight_cache_';
const CACHE_DURATION_MS = 60 * 60 * 1000; // 1 hour

/**
 * Generate a simple hash from data
 * Used to detect if the underlying data has changed
 */
function generateDataHash(data: any): string {
  const str = JSON.stringify(data);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(36);
}

/**
 * Get cached AI insight if available and not expired
 */
export function getCachedInsight(
  timeframe: string,
  currentData: any
): string | null {
  try {
    const cacheKey = `${CACHE_KEY_PREFIX}${timeframe}`;
    const cached = localStorage.getItem(cacheKey);

    if (!cached) {
      console.log('[Cache] No cached insight found');
      return null;
    }

    const cachedInsight: CachedInsight = JSON.parse(cached);
    const now = Date.now();
    const age = now - cachedInsight.timestamp;

    // Check if cache is expired
    if (age > CACHE_DURATION_MS) {
      console.log('[Cache] Insight expired (age:', Math.round(age / 1000 / 60), 'minutes)');
      localStorage.removeItem(cacheKey);
      return null;
    }

    // Check if data has changed
    const currentHash = generateDataHash(currentData);
    if (cachedInsight.dataHash !== currentHash) {
      console.log('[Cache] Data changed, invalidating cache');
      localStorage.removeItem(cacheKey);
      return null;
    }

    console.log('[Cache] Using cached insight (age:', Math.round(age / 1000 / 60), 'minutes)');
    return cachedInsight.text;
  } catch (error) {
    console.error('[Cache] Error reading cache:', error);
    return null;
  }
}

/**
 * Save AI insight to cache
 */
export function setCachedInsight(
  timeframe: string,
  insightText: string,
  currentData: any
): void {
  try {
    const cacheKey = `${CACHE_KEY_PREFIX}${timeframe}`;
    const dataHash = generateDataHash(currentData);

    const cachedInsight: CachedInsight = {
      text: insightText,
      timestamp: Date.now(),
      dataHash,
      timeframe
    };

    localStorage.setItem(cacheKey, JSON.stringify(cachedInsight));
    console.log('[Cache] Insight cached for timeframe:', timeframe);
  } catch (error) {
    console.error('[Cache] Error saving cache:', error);
  }
}

/**
 * Clear all cached insights (useful for debugging or manual refresh)
 */
export function clearInsightCache(): void {
  try {
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith(CACHE_KEY_PREFIX)) {
        localStorage.removeItem(key);
      }
    });
    console.log('[Cache] All insights cleared');
  } catch (error) {
    console.error('[Cache] Error clearing cache:', error);
  }
}

/**
 * Get cache info for debugging
 */
export function getCacheInfo(): { timeframe: string; age: number; dataHash: string }[] {
  try {
    const keys = Object.keys(localStorage);
    const cacheInfo: { timeframe: string; age: number; dataHash: string }[] = [];

    keys.forEach(key => {
      if (key.startsWith(CACHE_KEY_PREFIX)) {
        const cached = localStorage.getItem(key);
        if (cached) {
          const data: CachedInsight = JSON.parse(cached);
          cacheInfo.push({
            timeframe: data.timeframe,
            age: Math.round((Date.now() - data.timestamp) / 1000 / 60), // minutes
            dataHash: data.dataHash
          });
        }
      }
    });

    return cacheInfo;
  } catch (error) {
    console.error('[Cache] Error getting cache info:', error);
    return [];
  }
}
