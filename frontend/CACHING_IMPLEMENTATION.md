# AI Performance Insight（Cashflow Insight）缓存实现（统一 14 天）

## 目标
减少「AI PERFORMANCE INSIGHT」相关接口的重复调用，同时避免 Bedrock 429 频控导致体验不稳定。

## 当前策略（前后端一致）
- **缓存 TTL：14 天**
- **429 冷却：2 分钟**（仅用于抑制短时间重复触发）

## 相关文件
- **前端缓存工具**：`frontend/utils/cashflowInsightLocalCache.ts`
- **分析页（展示/重试）**：`frontend/pages/AnalysisPage.tsx`
- **首页预热（warm）**：`frontend/pages/HomePage.tsx`
- **后端服务端缓存**：`backend/services/ai/cashflowInsight.service.js`

## 前端缓存结构
### Key（按月）
`aicashflow:cashflowInsight:month:YYYY-MM`

### Value（新格式）
```json
{
  "data": { "text": "...", "meta": { "generatedAt": "...", "mode": "bedrock", "timeframe": "month", "orgId": "..." } },
  "cachedAt": 1734473829000,
  "expiresAt": 1735683429000
}
```

### 兼容旧格式
如果 localStorage 里存的是旧格式（直接存 `{text, meta}`），读取时会使用 `meta.generatedAt` 推算过期时间（14 天），过期则自动清理。

### 429 冷却 Key
`aicashflow:cashflowInsight:month:YYYY-MM:cooldownUntil`

## 后端缓存
后端仅对 `timeframe=month` 使用内存 Map 做缓存与并发去重（inflight），并将 `expiresAt` 统一设置为 **当前时间 + 14 天**。

> 注：这是一种“成本/复杂度”较低的缓存方式；如果未来需要跨进程/多实例一致，可替换为 Redis 并沿用同一个 14 天 TTL。


