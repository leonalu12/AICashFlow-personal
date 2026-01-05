
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { Sparkles, TrendingUp, BarChart3, Activity } from 'lucide-react';
import dayjs from 'dayjs';
import { HomeChatWidget } from '../components/HomeChatWidget';
import { ActionPlanCarousel } from '../components/ActionPlanCarousel';
import { FinancialCardTooltip } from '../components/FinancialCardTooltip';
import { FinancialCardDetail } from '../components/FinancialCardDetail';
import { parseActionPlan } from '../utils/parseActionPlan';
import { parseInflowBreakdown, parseOutflowBreakdown, parseNetFlowBreakdown } from '../utils/parseInsightBreakdown';
import { Theme } from '../types';

// 引入 Service
import {
  getCashflowStats,
  ChartDataPoint,
  PeriodSummary,
  AnalysisTimeframe,
} from '../services/analysisChartService';
import { getCashflowMonthlyInsight, CashflowInsightResponse } from '../services/cashflowInsightService';
import { sendCashflowChat, ChatMessage } from '../services/chatService';

// 扩展类型：我们需要两个分开的字段来画两段线
interface ProcessedChartDataPoint extends ChartDataPoint {
  netActual: number | null; // 实线部分（过去 + 今天）
  netFuture: number | null; // 虚线部分（今天 + 未来）
}

interface AnalysisPageProps {
  theme?: Theme;
}

export const AnalysisPage: React.FC<AnalysisPageProps> = ({ theme = 'light' }) => {
  // --- State Management ---
  const [timeframe, setTimeframe] = useState<AnalysisTimeframe>('month');
  const [isFullScreen, setIsFullScreen] = useState(false);

  const [rawData, setRawData] = useState<ChartDataPoint[]>([]);
  const [summary, setSummary] = useState<PeriodSummary>({ inflow: 0, outflow: 0, net: 0 });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aiInsight, setAiInsight] = useState<string>('');

  // AI Insight（独立于图表接口，避免互相阻塞）
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);
  const insightStorageKey = useMemo(() => {
    // 按“当月”缓存，避免切换 week/year 时覆盖；下个月会自然生成新 key
    return `aicashflow:cashflowInsight:month:${dayjs().format('YYYY-MM')}`;
  }, []);
  const insightCooldownKey = `${insightStorageKey}:cooldownUntil`;

  const [insight, setInsight] = useState<CashflowInsightResponse | null>(() => {
    try {
      const raw = localStorage.getItem(insightStorageKey);
      return raw ? (JSON.parse(raw) as CashflowInsightResponse) : null;
    } catch {
      return null;
    }
  });

  // Chat Widget State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  // Theme Helpers
  const isDark = theme === 'dark';
  const bgMain = isDark ? 'bg-[#0a0a0a]' : 'bg-[#f0f0f0]';
  const bgPanel = isDark ? 'bg-[#111]' : 'bg-white';
  const borderMain = isDark ? 'border-[#333]' : 'border-black';
  const textPrimary = isDark ? 'text-white' : 'text-black';
  const textSecondary = isDark ? 'text-[#888]' : 'text-slate-600';
  const shadowStyle = isDark ? '' : 'shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]';

  // --- Data Fetching ---
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const response = await getCashflowStats(timeframe);

        if (!response) throw new Error("Empty response");

        // 兼容处理：确保拿到的是数组
        setRawData(Array.isArray(response.chartData) ? response.chartData : []);

        if (response.periodSummary) {
          setSummary(response.periodSummary);
        }

      } catch (error: any) {
        console.error("Failed to fetch analysis data", error);
        setErrorMsg(error.message || "Failed to load data");
        setRawData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [timeframe]);

  const fetchMonthlyInsight = async () => {
    setInsightLoading(true);
    setInsightError(null);
    try {
      try {
        const cooldownUntilRaw = localStorage.getItem(insightCooldownKey);
        const cooldownUntil = cooldownUntilRaw ? Number(cooldownUntilRaw) : 0;
        if (cooldownUntil && Date.now() < cooldownUntil) {
          throw Object.assign(new Error('Rate limited. Please retry shortly.'), { status: 429 });
        }
      } catch {
        // ignore storage parse errors
      }
      const data = await getCashflowMonthlyInsight({ strict: true });
      setInsight(data);
      try {
        localStorage.setItem(insightStorageKey, JSON.stringify(data));
        localStorage.removeItem(insightCooldownKey);
      } catch {
        // ignore storage issues
      }
    } catch (error: any) {
      console.error('Failed to fetch cashflow monthly insight', error);
      // 不清空已有 insight，避免 UI 回退到“假分析”
      const msg = error?.message || 'Failed to load AI insights';
      setInsightError(msg);
      try {
        const status = Number(error?.status || 0);
        if (status === 429) {
          localStorage.setItem(insightCooldownKey, String(Date.now() + 2 * 60 * 1000));
        }
      } catch {
        // ignore
      }
    } finally {
      setInsightLoading(false);
    }
  };

  // 只在页面首次加载时生成“月分析”，切换 week/month/year 不影响 AI Performance Insight
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      // 如果已经有缓存，就不阻塞 UI；后台也可以按需刷新（这里默认不刷新，保持稳定）
      if (!insight) {
        await fetchMonthlyInsight();
      }
    };
    run();
    return () => {
      cancelled = true;
      void cancelled;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Data Processing (修改重点：实线虚线分离) ---
  const chartData = useMemo(() => {
    if (!rawData || !Array.isArray(rawData) || rawData.length === 0) {
      return [];
    }

    const today = dayjs();

    return rawData.map(item => {
      if (!item) return null;

      const itemDate = dayjs(item.date);

      const isPast = itemDate.isBefore(today, 'day');
      const isFuture = itemDate.isAfter(today, 'day');
      const isToday = itemDate.isSame(today, 'day');

      return {
        ...item,
        // 实线：过去 或 今天
        netActual: (isPast || isToday) ? item.net : null,
        // 虚线：未来 或 今天
        netFuture: (isFuture || isToday) ? item.net : null
      } as ProcessedChartDataPoint;
    }).filter(Boolean);
  }, [rawData]);

  // --- Helpers ---
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'NZD',
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  // 根据 timeframe 返回 Weekly/Monthly/Yearly
  const getTimeframeLabel = () => {
    switch (timeframe) {
      case 'week': return 'WEEKLY';
      case 'month': return 'MONTHLY';
      case 'year': return 'YEARLY';
      default: return '';
    }
  };

  // AI Insight：只展示"真实 AI 月分析"；失败时提示重试，但保留上次成功结果（不回退前端假分析）
  const getInsightText = () => {
    if (insightLoading) return 'ANALYZING FINANCIAL DATA...';
    if (insight?.text) return insight.text;

    if (insightError) return 'UNABLE TO GENERATE AI INSIGHTS RIGHT NOW. PLEASE TRY AGAIN.';
    return 'AI INSIGHTS NOT AVAILABLE YET.';
  };

  // Parse action plan from insight text
  const actionItems = useMemo(() => {
    if (!insight?.text) return [];
    return parseActionPlan(insight.text);
  }, [insight?.text]);

  // Hide action plan when mouse is over chart area it covers
  const [isActionPlanVisible, setIsActionPlanVisible] = useState(true);
  const chartAreaRef = useRef<HTMLDivElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);

  // Tooltip state for financial cards
  const [hoveredCard, setHoveredCard] = useState<'inflow' | 'outflow' | 'netflow' | null>(null);
  // Third layer state for detailed view
  const [clickedCard, setClickedCard] = useState<'inflow' | 'outflow' | 'netflow' | null>(null);

  // Parse breakdowns from insight text
  const inflowBreakdown = useMemo(() => {
    if (!insight?.text) return { paymentsReceived: 0, expectedCollections: 0, overdueExpected: 0 };
    return parseInflowBreakdown(insight.text, summary);
  }, [insight?.text, summary]);

  const outflowBreakdown = useMemo(() => {
    if (!insight?.text) return { categories: [] };
    return parseOutflowBreakdown(insight.text);
  }, [insight?.text]);

  const netFlowBreakdown = useMemo(() => {
    if (!insight?.text) return { health: 'Good' as const, trend: 'Stable', cashRunway: 'N/A' };
    return parseNetFlowBreakdown(insight.text, summary.net);
  }, [insight?.text, summary.net]);

  const handleCardMouseLeave = (e: React.MouseEvent) => {
    // Don't reset if moving to a child element (like the detail view)
    const relatedTarget = e.relatedTarget as HTMLElement;
    if (relatedTarget && e.currentTarget.contains(relatedTarget)) {
      return;
    }
    // Don't reset clickedCard - keep third layer visible
    // Only reset hoveredCard if third layer is not active
    if (!clickedCard) {
      setHoveredCard(null);
    }
  };

  const handleCardClick = (e: React.MouseEvent, cardType: 'inflow' | 'outflow' | 'netflow') => {
    e.stopPropagation();
    e.preventDefault();
    // Toggle third layer: if already clicked, close it; otherwise open it
    if (clickedCard === cardType) {
      setClickedCard(null);
      setHoveredCard(null);
    } else {
      // Open third layer
      setClickedCard(cardType);
      setHoveredCard(cardType); // Keep hovered state
    }
  };

  const handleChartMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!chartAreaRef.current || actionItems.length === 0) return;
    
    // Hide action plan when mouse is over chart area
    setIsActionPlanVisible(false);
  };

  const handleChartMouseLeave = () => {
    // Show action plan again when mouse leaves chart area
    setIsActionPlanVisible(true);
  };

  const handleCarouselMouseEnter = () => {
    // Keep action plan visible when mouse enters carousel
    setIsActionPlanVisible(true);
  };

  const handleCarouselMouseLeave = () => {
    // Hide action plan when mouse leaves carousel (if not over chart)
    // This will be handled by chart mouse move if mouse moves to chart
  };
  //Chat Widget: 发送消息处理
  const handleSendMessage = async (text?: string) => {
    // 优先使用传入的 text（来自快捷问题），如果没有则使用 state 里的 input
    const messageToSend = text || input;
    if (!messageToSend.trim() || chatLoading) return;

    const userMsg: ChatMessage = { role: 'user', content: messageToSend };
    const currentHistory = [...messages];

    // 1. 立即更新 UI 显示用户消息
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setChatLoading(true);

    try {
      // 2. 调用后端 chatController 接口
      const data = await sendCashflowChat(messageToSend, currentHistory);
      // 3. 将后端返回的消息添加到对话列表
      setMessages(prev => [...prev, { role: 'assistant', content: data.text }]);
      } catch (err: any) {
    console.error("Chat Error:", err);
    // 报错处理
    setMessages(prev => [...prev, { 
      role: 'assistant', 
      content: "SORRY, I'M HAVING TROUBLE CONNECTING TO THE SERVER. PLEASE TRY AGAIN LATER." 
    }]);
  }finally {
        setChatLoading(false);
  }
};

  return (
    <div className={`transition-all duration-300 ${isFullScreen ? 'fixed inset-0 z-50 flex flex-col' : `h-[calc(100vh-80px)] flex flex-col p-4`} ${bgMain} ${textPrimary}`}>

      <div className={`flex flex-col lg:flex-row flex-1 min-h-0 ${isFullScreen ? 'h-full p-6 gap-0 bg-[#0a0a0a]' : 'gap-4'}`}>

        {/* Main Chart Area */}
        <div className={`flex flex-col overflow-hidden transition-all duration-300
            ${isFullScreen
            ? `w-[30%] border-r-2 ${borderMain} z-10 ${bgPanel}`
            : `flex-1 border-2 ${borderMain} ${shadowStyle} ${bgPanel}`
          }`}>

          {/* Header */}
          <div className={`p-4 border-b-2 ${borderMain}`}>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              {!isFullScreen && (
                <div>
                  <h2 className="text-2xl font-black uppercase tracking-tighter flex items-center gap-2">
                    <Activity className="w-6 h-6" />
                    Financial Performance
                  </h2>
                </div>
              )}

              <div className={`flex border-2 ${borderMain} p-1 gap-1 ${isDark ? 'bg-[#222]' : 'bg-slate-100'} ${isFullScreen ? 'w-full justify-center' : ''}`}>
                {(['week', 'month', 'year'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTimeframe(t)}
                    disabled={loading}
                    className={`
                            px-4 py-1.5 text-sm font-black uppercase transition-all
                            ${timeframe === t
                        ? `${isDark ? 'bg-[#ccff00] text-black' : 'bg-black text-white'} border-2 border-transparent`
                        : `text-[#888] hover:text-current border-2 border-transparent hover:border-current`
                      }
                        `}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Chart Container */}
          <div className="flex-[3.5] flex min-h-0 relative gap-4">

            {loading && (
              <div className="absolute inset-0 bg-black/50 z-20 flex items-center justify-center backdrop-blur-sm">
                <div className="w-8 h-8 border-4 border-[#ccff00] border-t-transparent animate-spin"></div>
              </div>
            )}

            {errorMsg && (
              <div className="absolute inset-0 bg-black z-20 flex items-center justify-center text-[#ff3366] font-black uppercase">
                {errorMsg}
              </div>
            )}

            {/* Left Metrics (修改需求1：动态标签) */}
            <div className={`w-[25%] flex flex-col gap-0 border-r-2 ${borderMain} relative`}>
              {/* Inflows Card */}
              <div 
                className={`flex-1 flex flex-col items-center justify-center p-3 border-b-2 ${borderMain} ${hoveredCard === 'inflow' ? 'bg-black' : (isDark ? 'bg-[#111]' : 'bg-white')} cursor-pointer ${isDark ? '' : 'transition-all'} relative overflow-hidden`}
                onMouseEnter={() => setHoveredCard('inflow')}
                onMouseLeave={handleCardMouseLeave}
                onClick={(e) => handleCardClick(e, 'inflow')}
              >
                {clickedCard === 'inflow' ? (
                  <FinancialCardDetail
                    type="inflow"
                    breakdown={inflowBreakdown}
                    insightText={insight?.text || ''}
                  />
                ) : hoveredCard === 'inflow' ? (
                  <FinancialCardTooltip 
                    type="inflow" 
                    breakdown={inflowBreakdown} 
                    theme={theme} 
                  />
                ) : (
                  <>
                    <div className={`text-sm font-bold ${textSecondary} mb-1 text-center`}>
                      {getTimeframeLabel().charAt(0) + getTimeframeLabel().slice(1).toLowerCase()} Inflows
                    </div>
                    <div className="text-xl md:text-2xl font-black text-[#10b981] text-center break-all">
                      {formatCurrency(summary.inflow)}
                    </div>
                  </>
                )}
              </div>

              {/* Outflows Card */}
              <div 
                className={`flex-1 flex flex-col items-center justify-center p-3 border-b-2 ${borderMain} ${hoveredCard === 'outflow' ? 'bg-black' : (isDark ? 'bg-[#111]' : 'bg-white')} cursor-pointer ${isDark ? '' : 'transition-all'} relative overflow-hidden`}
                onMouseEnter={() => setHoveredCard('outflow')}
                onMouseLeave={handleCardMouseLeave}
                onClick={(e) => handleCardClick(e, 'outflow')}
              >
                {clickedCard === 'outflow' ? (
                  <FinancialCardDetail
                    type="outflow"
                    breakdown={outflowBreakdown}
                    insightText={insight?.text || ''}
                  />
                ) : hoveredCard === 'outflow' ? (
                  <FinancialCardTooltip 
                    type="outflow" 
                    breakdown={outflowBreakdown} 
                    theme={theme}
                    insightText={insight?.text || ''}
                  />
                ) : (
                  <>
                    <div className={`text-sm font-bold ${textSecondary} mb-1 text-center`}>
                      {getTimeframeLabel().charAt(0) + getTimeframeLabel().slice(1).toLowerCase()} Outflows
                    </div>
                    <div className="text-xl md:text-2xl font-black text-[#ff3366] text-center break-all">
                      {formatCurrency(summary.outflow)}
                    </div>
                  </>
                )}
              </div>

              {/* Net Flow Card */}
              <div 
                className={`flex-1 flex flex-col items-center justify-center p-3 ${hoveredCard === 'netflow' ? 'bg-black' : (isDark ? 'bg-[#111]' : 'bg-white')} cursor-pointer ${isDark ? '' : 'transition-all'} relative overflow-hidden`}
                onMouseEnter={() => setHoveredCard('netflow')}
                onMouseLeave={handleCardMouseLeave}
                onClick={(e) => handleCardClick(e, 'netflow')}
              >
                {clickedCard === 'netflow' ? (
                  <FinancialCardDetail
                    type="netflow"
                    breakdown={netFlowBreakdown}
                    insightText={insight?.text || ''}
                  />
                ) : hoveredCard === 'netflow' ? (
                  <FinancialCardTooltip 
                    type="netflow" 
                    breakdown={netFlowBreakdown} 
                    theme={theme} 
                  />
                ) : (
                  <>
                    <div className={`text-sm font-bold ${textSecondary} mb-1 text-center`}>
                      {getTimeframeLabel().charAt(0) + getTimeframeLabel().slice(1).toLowerCase()} Net Flow
                    </div>
                    <div className={`text-xl md:text-2xl font-black text-center break-all ${summary.net >= 0 ? 'text-[#3b82f6]' : 'text-orange-500'}`}>
                      {formatCurrency(summary.net)}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Chart Area */}
            <div 
              ref={chartAreaRef}
              className={`flex-1 p-2 h-full ${bgPanel} min-w-0 relative`}
              onMouseMove={handleChartMouseMove}
              onMouseLeave={handleChartMouseLeave}
            >
              {/* Action Plan Carousel - Draggable in upper right corner, hides when mouse over chart underneath */}
              {actionItems.length > 0 && isActionPlanVisible && (
                <ActionPlanCarousel 
                  actionItems={actionItems} 
                  theme={theme} 
                  autoRotateInterval={4000}
                  carouselRef={carouselRef}
                  onMouseEnter={handleCarouselMouseEnter}
                  onMouseLeave={handleCarouselMouseLeave}
                />
              )}
              
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorNetActual" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorNetFuture" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ccff00" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#ccff00" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#333' : '#e2e8f0'} />

                    {/* 修改需求3：interval={0} 强制显示所有标签 */}
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: isDark ? '#888' : '#64748b', fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold' }}
                      interval={0}
                    />

                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: isDark ? '#888' : '#64748b', fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold' }}
                      tickFormatter={(val) => `$${val}`}
                    />

                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;

                        // Find which data is being shown
                        const dataItem = payload.find(p => p.value !== null);
                        if (!dataItem) return null;

                        const isProjected = dataItem.dataKey === 'netFuture';
                        const label = isProjected ? 'PROJECTED NET' : 'ACTUAL NET';
                        const bgColor = isProjected ? '#000' : '#fff';
                        const textColor = isProjected ? '#ccff00' : '#3b82f6';
                        const borderColor = isProjected ? '#ccff00' : '#3b82f6';
                        const labelColor = isProjected ? '#fff' : '#000';

                        return (
                          <div style={{
                            backgroundColor: bgColor,
                            border: `2px solid ${borderColor}`,
                            boxShadow: '4px 4px 0px 0px rgba(0,0,0,1)',
                            padding: '8px 12px',
                            fontFamily: 'monospace'
                          }}>
                            <div style={{ color: labelColor, fontWeight: 'bold', marginBottom: '4px' }}>
                              {dataItem.payload.label}
                            </div>
                            <div style={{ color: textColor, fontWeight: 'bold' }}>
                              {label} : {formatCurrency(dataItem.value as number)}
                            </div>
                          </div>
                        );
                      }}
                    />

                    {/* 修改需求2：分开画，不重叠 */}
                    {/* 1. 画虚线部分 (Future) */}
                    <Area
                      type="monotone"
                      dataKey="netFuture"
                      stroke="#ccff00"
                      strokeWidth={3}
                      strokeDasharray="5 5" // 虚线
                      fill="url(#colorNetFuture)"
                      animationDuration={1000}
                    />

                    {/* 2. 画实线部分 (Actual) */}
                    <Area
                      type="monotone"
                      dataKey="netActual"
                      stroke="#3b82f6"
                      strokeWidth={3}
                      fill="url(#colorNetActual)"
                      animationDuration={1000}
                    />

                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className={`h-full flex items-center justify-center font-mono text-sm uppercase ${textSecondary}`}>
                  {loading ? "" : "No data available"}
                </div>
              )}
            </div>
          </div>

          {/* AI Insight (Generic Text) */}
          <div className={`p-4 border-t-2 ${borderMain} flex-[1.5] overflow-y-auto ${isDark ? 'bg-[#151515]' : 'bg-slate-50'}`}>
            <div className="flex items-start gap-3">
              <div className={`w-8 h-8 border-2 ${borderMain} flex items-center justify-center shrink-0 ${isDark ? 'bg-[#222] text-[#ccff00]' : 'bg-black text-[#ccff00]'}`}>
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-black uppercase tracking-wider mb-1 text-sm">AI Performance Insight</h4>
                {insight?.meta && (
                  <div className={`font-mono text-[10px] uppercase mb-1 ${textSecondary}`}>
                    {insight.meta.mode === 'bedrock' ? 'MODEL: BEDROCK' : 'MODEL: MOCK'} · {dayjs(insight.meta.generatedAt).format('YYYY-MM-DD HH:mm')}
                  </div>
                )}
                {insightError && (
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`font-mono text-[10px] uppercase ${isDark ? 'text-[#ff3366]' : 'text-red-600'}`}>
                      {insightError}
                    </span>
                    <button
                      onClick={() => fetchMonthlyInsight()}
                      disabled={insightLoading}
                      className={`px-2 py-0.5 text-[10px] font-black uppercase border-2 ${borderMain} ${isDark ? 'bg-[#222] hover:bg-[#333]' : 'bg-white hover:bg-slate-100'} transition-colors`}
                    >
                      Retry
                    </button>
                  </div>
                )}
                <p className={`font-mono text-xs font-bold leading-snug whitespace-pre-line ${textSecondary}`}>
                  {getInsightText()}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Chat Widget */}
        <div className={`flex flex-col transition-all duration-300 ${isFullScreen ? 'w-[70%]' : 'w-full lg:w-[350px] shrink-0'}`}>
          <HomeChatWidget 
          isFullScreen={isFullScreen} onToggleFullScreen={() => setIsFullScreen(!isFullScreen)} theme={theme} 
          messages={messages.map(m => ({ 
            role: m.role === 'assistant' ? 'ai' : 'user', 
            text: m.content 
            }))}
          input={input} setInput={setInput} onSendMessage={handleSendMessage} isLoading={chatLoading} />
        </div>

      </div>
    </div>
  );
};
