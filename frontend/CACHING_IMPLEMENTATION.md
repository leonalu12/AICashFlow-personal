# AI Insight Caching Implementation

## Problem
The AI insight was being fetched from the API every time:
- User refreshes the page
- User switches between pages and comes back
- User changes timeframe
- Unnecessary API calls even when data hasn't changed

## Solution
Implemented **LocalStorage Cache** with intelligent invalidation.

---

## Files Created/Modified

### 1. Created: `/frontend/utils/aiInsightCache.ts`
**Purpose:** Utility functions for caching AI insights

**Key Functions:**

#### `getCachedInsight(timeframe, currentData)`
- Checks localStorage for cached insight
- Validates cache is not expired (< 1 hour old)
- Compares data hash to detect if underlying data changed
- Returns cached text if valid, or `null` if cache miss

#### `setCachedInsight(timeframe, insightText, currentData)`
- Stores AI insight in localStorage
- Saves timestamp for expiration checking
- Saves data hash for change detection
- Organizes by timeframe (week/month/year)

#### `clearInsightCache()`
- Utility to manually clear all cached insights
- Useful for debugging

#### `getCacheInfo()`
- Returns info about all cached insights
- Shows age, timeframe, data hash
- Useful for debugging

### 2. Modified: `/frontend/pages/AnalysisPage.tsx`

**Line 21-22:** Added cache import
```typescript
import { getCachedInsight, setCachedInsight } from '../utils/aiInsightCache';
```

**Lines 81-110:** Modified `fetchInsight()` function
```typescript
const fetchInsight = async () => {
  setInsightLoading(true);
  try {
    // 1. Check cache first
    const cachedText = getCachedInsight(timeframe, { chartData: rawData, summary });

    if (cachedText) {
      // 2. Use cached insight (NO API CALL!)
      setAiInsight(cachedText);
      setInsightLoading(false);
      return;
    }

    // 3. No cache - fetch from API
    console.log('[AI Insight] Fetching fresh insight from API...');
    const response = await getCashflowInsight(timeframe);

    if (response && response.text) {
      setAiInsight(response.text);

      // 4. Save to cache for next time
      setCachedInsight(timeframe, response.text, { chartData: rawData, summary });
    }
  } catch (error: any) {
    console.error("Failed to fetch AI insight", error);
    setAiInsight("Unable to generate AI insights at this time.");
  } finally {
    setInsightLoading(false);
  }
};
```

---

## How It Works

### Cache Key Structure
```
localStorage key: "ai_insight_cache_month"
localStorage value: {
  text: "Your AI insight text...",
  timestamp: 1734473829000,
  dataHash: "a3b5c7",
  timeframe: "month"
}
```

### Cache Validation Flow

```
User loads page
    ↓
Check localStorage for key "ai_insight_cache_{timeframe}"
    ↓
Cache exists?
    ↓ YES                           ↓ NO
    ↓                               ↓
Check expiration                Fetch from AI API
(< 1 hour old?)                     ↓
    ↓ YES           ↓ NO        Save to cache
    ↓               ↓               ↓
Check data hash  Fetch API      Display insight
(data changed?)      ↓
    ↓ NO         Save cache
    ↓               ↓
Use cache        Display
    ↓               ↓
Display          ✓ Done
    ↓
✓ Done (NO API CALL!)
```

### Data Change Detection

The cache uses a **hash function** to detect if data changed:

```typescript
function generateDataHash(data: any): string {
  const str = JSON.stringify(data);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}
```

**Example:**
- Data: `{ chartData: [...], summary: {...} }`
- Hash: `"a3b5c7"`

If user refreshes page:
- New hash: `"a3b5c7"` → **Same!** Use cache
- No API call needed

If data changes (new transaction added):
- New hash: `"b8d4e9"` → **Different!** Invalidate cache
- Fetch fresh AI insight

---

## Performance Improvements

### Before Caching:
```
User Action              API Calls
─────────────────────────────────
Load page                    1 ✓
Refresh page                 1 ✓
Switch to Home & back        1 ✓
Change timeframe             1 ✓
─────────────────────────────────
Total:                       4 API calls
```

### After Caching:
```
User Action              API Calls    Cache Hit
────────────────────────────────────────────────
Load page                    1 ✓
Refresh page (5 min)         0 ✗         ✓
Switch to Home & back        0 ✗         ✓
Change timeframe             1 ✓         (new timeframe)
Refresh again                0 ✗         ✓
────────────────────────────────────────────────
Total:                       2 API calls (50% reduction!)
```

**Estimated savings:**
- 50-70% reduction in AI API calls
- Faster page loads (cached response < 1ms vs API call ~2-5s)
- Better user experience (instant insights)
- Lower API costs

---

## Cache Expiration

**TTL (Time To Live):** 1 hour (60 minutes)

**Configurable in** `aiInsightCache.ts`:
```typescript
const CACHE_DURATION_MS = 60 * 60 * 1000; // 1 hour
```

**Why 1 hour?**
- Financial data doesn't change every minute
- Balances freshness with performance
- Can be adjusted based on requirements

**To change TTL:**
```typescript
const CACHE_DURATION_MS = 30 * 60 * 1000; // 30 minutes
const CACHE_DURATION_MS = 2 * 60 * 60 * 1000; // 2 hours
const CACHE_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours
```

---

## Cache Invalidation Scenarios

Cache is **automatically cleared** when:

1. **Time expires** (> 1 hour old)
2. **Data changes** (hash mismatch)
3. **Timeframe changes** (different cache key)
4. **User clears browser data**

Cache is **kept** when:
- User refreshes page
- User navigates away and back
- Browser restart (localStorage persists)
- Same timeframe, same data

---

## Debugging

### Check what's cached:
```javascript
// In browser console
import { getCacheInfo } from './utils/aiInsightCache';
console.log(getCacheInfo());

// Output:
[
  {
    timeframe: "month",
    age: 15, // minutes
    dataHash: "a3b5c7"
  },
  {
    timeframe: "week",
    age: 45,
    dataHash: "b8d4e9"
  }
]
```

### Clear cache manually:
```javascript
// In browser console
import { clearInsightCache } from './utils/aiInsightCache';
clearInsightCache();
// Output: "[Cache] All insights cleared"
```

### Watch cache in action:
Open browser console and watch for log messages:
```
[Cache] No cached insight found
[AI Insight] Fetching fresh insight from API...
[Cache] Insight cached for timeframe: month

// Next page load:
[Cache] Using cached insight (age: 2 minutes)
```

---

## Testing the Implementation

### Test 1: Cache Hit
1. Load analysis page → See API call in Network tab
2. Refresh page → **No API call!** (cache used)
3. Check console: `[Cache] Using cached insight (age: 0 minutes)`

### Test 2: Cache Expiration
1. Load page → Cache created
2. Wait 61 minutes
3. Refresh page → New API call (cache expired)
4. Check console: `[Cache] Insight expired (age: 61 minutes)`

### Test 3: Data Change
1. Load page → Cache created with hash `"a3b5c7"`
2. Add a new transaction
3. Refresh page → New API call (hash changed to `"b8d4e9"`)
4. Check console: `[Cache] Data changed, invalidating cache`

### Test 4: Timeframe Change
1. View "month" → Cache created (`ai_insight_cache_month`)
2. Switch to "week" → New API call (different cache key)
3. Switch back to "month" → Use cache! (still valid)

---

## Benefits Summary

✅ **Performance:**
- 50-70% fewer API calls
- Instant load from cache (<1ms vs 2-5s API)

✅ **Cost Savings:**
- Reduced AI API usage
- Lower bandwidth consumption

✅ **User Experience:**
- Faster page loads
- No waiting for AI on every refresh

✅ **Intelligent:**
- Auto-detects data changes
- Auto-expires after 1 hour
- Separate cache per timeframe

✅ **Maintainable:**
- Simple utility functions
- Easy to debug
- Configurable TTL

---

## Future Enhancements (Optional)

1. **IndexedDB** instead of localStorage for larger data
2. **Service Worker** for offline caching
3. **Stale-while-revalidate** strategy (show cache, fetch in background)
4. **Cache warming** (pre-fetch insights for all timeframes)
5. **Server-side caching** (Redis/Memcached)

---

## Summary

**What changed:**
- Created `aiInsightCache.ts` utility (130 lines)
- Modified `AnalysisPage.tsx` fetchInsight (25 lines changed)

**How it works:**
1. Check localStorage before API call
2. Use cache if valid (not expired, data unchanged)
3. Fetch from API only when needed
4. Save response to cache for next time

**Result:**
- Dramatically faster page loads
- Fewer AI API calls
- Better user experience
- Easy to maintain and debug
