import React, { useState, useEffect, useMemo } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { Sparkles, TrendingUp } from 'lucide-react';
import dayjs from 'dayjs';
import { HomeChatWidget } from '../components/HomeChatWidget';

// 引入 Service
import { 
  getCashflowStats, 
  ChartDataPoint, 
  PeriodSummary, 
  AnalysisTimeframe 
} from '../services/analysisChartService';

import { getCashflowInsight } from '../services/cashflowInsightService';

// 扩展类型：我们需要两个分开的字段来画两段线
interface ProcessedChartDataPoint extends ChartDataPoint {
  netActual: number | null; // 实线部分（过去 + 今天）
  netFuture: number | null; // 虚线部分（今天 + 未来）
}

export const AnalysisPage: React.FC = () => {
  // --- State Management ---
  const [timeframe, setTimeframe] = useState<AnalysisTimeframe>('month');
  const [isFullScreen, setIsFullScreen] = useState(false);
  
  const [rawData, setRawData] = useState<ChartDataPoint[]>([]);
  const [summary, setSummary] = useState<PeriodSummary>({ inflow: 0, outflow: 0, net: 0 });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [insightText, setInsightText] = useState<string>('');
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);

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

  // --- AI Insight Fetching (Backend + Bedrock) ---
  useEffect(() => {
    const fetchInsight = async () => {
      setInsightLoading(true);
      setInsightError(null);
      try {
        const result = await getCashflowInsight(timeframe);
        setInsightText(result?.text || '');
      } catch (error: any) {
        console.error("Failed to fetch cashflow insight", error);
        setInsightError(error?.message || 'Failed to load AI insight');
        setInsightText('');
      } finally {
        setInsightLoading(false);
      }
    };
    fetchInsight();
  }, [timeframe]);

  // --- Data Processing (修改重点：实线虚线分离) ---
  const chartData = useMemo(() => {
    if (!rawData || !Array.isArray(rawData) || rawData.length === 0) {
        return [];
    }

    const today = dayjs();
    
    return rawData.map(item => {
      if (!item) return null;
      
      const itemDate = dayjs(item.date);
      
      // 逻辑：
      // 1. 过去的时间：只有 Actual 有值
      // 2. 未来的时间：只有 Future 有值
      // 3. 今天：Actual 和 Future 都有值 (为了让两条线在"今天"这个点连接起来)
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

  // 修改需求1：根据 timeframe 返回 Weekly/Monthly/Yearly
  const getTimeframeLabel = () => {
    switch (timeframe) {
      case 'week': return 'Weekly';
      case 'month': return 'Monthly';
      case 'year': return 'Yearly';
      default: return '';
    }
  };

  // 修改需求4：AI Insight 文案通用化，与标签无关
  const getInsightText = () => {
    if (insightLoading) return "Analyzing financial data...";
    if (insightError) return "Unable to generate insights due to data error.";
    if (insightText) return insightText;
    
    // 不再使用 "Current Monthly analysis" 这种特定词汇，改用通用描述
    const trend = summary.net >= 0 ? "positive" : "negative";
    return `AI Performance Analysis: 
    
    The latest financial data indicates a ${trend} cash flow trend.
    • Total Inflows: ${formatCurrency(summary.inflow)}
    • Total Outflows: ${formatCurrency(summary.outflow)}
    • Net Cash Position: ${formatCurrency(summary.net)}
    
    Recommendation: Continue to monitor the gap between inflows and outflows to ensure liquidity.`;
  };

  return (
    <div className={`transition-all duration-300 ${isFullScreen ? 'fixed inset-0 z-50 bg-slate-50 flex flex-col' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 h-[calc(100vh-64px)] flex flex-col'}`}>
      
      <div className={`flex flex-col lg:flex-row flex-1 min-h-0 ${isFullScreen ? 'h-full p-6 gap-0' : 'gap-6'}`}>

        {/* Main Chart Area */}
        <div className={`bg-white flex flex-col overflow-hidden transition-all duration-300
            ${isFullScreen
                ? 'w-[30%] rounded-l-2xl border border-r border-slate-200 shadow-2xl z-10'
                : 'flex-1 rounded-xl shadow-sm border border-slate-200'
            }`}>
          
          {/* Header */}
          <div className="p-6 border-b border-slate-100">
             <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Financial Performance</h2>
                  {/* <div className="flex items-center gap-3 mt-1">
                      <span className={`text-2xl font-bold ${summary.net >= 0 ? 'text-slate-900' : 'text-red-600'}`}>
                        {loading ? '...' : formatCurrency(summary.net)}
                      </span>
                      {!loading && !errorMsg && (
                        <span className={`flex items-center text-sm font-medium px-2 py-0.5 rounded-full border ${summary.net >= 0 ? 'text-green-600 bg-green-50 border-green-100' : 'text-red-600 bg-red-50 border-red-100'}`}>
                          <TrendingUp className={`w-3 h-3 mr-1 ${summary.net < 0 ? 'rotate-180' : ''}`} />
                          Net Flow
                        </span>
                      )}
                  </div> */}
                </div>

                <div className="flex bg-slate-100 p-1 rounded-lg">
                    {(['week', 'month', 'year'] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setTimeframe(t)}
                        disabled={loading}
                        className={`px-4 py-1.5 rounded-md text-sm font-medium capitalize transition-all ${timeframe === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                      >
                        {t}
                      </button>
                    ))}
                </div>
             </div>
          </div>

          {/* AI Insight (Generic Text) */}
          <div className="bg-slate-50 p-6 border-b border-slate-100 flex-[2] overflow-y-auto">
             <div className="flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-600 flex items-center justify-center shrink-0">
                   <Sparkles className="w-4 h-4 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                   <h4 className="font-semibold text-slate-900 mb-2">AI Performance Insight</h4>
                   <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-line">
                     {getInsightText()}
                   </p>
                </div>
             </div>
          </div>

          {/* Chart Container */}
          <div className="flex-[3] flex min-h-[300px] relative"> 
            
            {loading && (
              <div className="absolute inset-0 bg-white/80 z-20 flex items-center justify-center backdrop-blur-sm">
                <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              </div>
            )}
            
            {errorMsg && (
               <div className="absolute inset-0 bg-white z-20 flex items-center justify-center text-red-500 text-sm">
                 {errorMsg}
               </div>
            )}

            {/* Left Metrics (修改需求1：动态标签) */}
            <div className="w-[25%] flex flex-col gap-2 p-2 border-r border-slate-100 bg-slate-50/50">
              <div className="flex-1 bg-white rounded-xl flex flex-col items-center justify-center p-3 border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold text-slate-500 mb-1 text-center">
                   {getTimeframeLabel()} Total Inflows
                </div>
                <div className="text-lg font-bold text-emerald-600 text-center break-all">
                   {formatCurrency(summary.inflow)}
                </div>
              </div>
              <div className="flex-1 bg-white rounded-xl flex flex-col items-center justify-center p-3 border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold text-slate-500 mb-1 text-center">
                   {getTimeframeLabel()} Total Outflows
                </div>
                <div className="text-lg font-bold text-rose-600 text-center break-all">
                   {formatCurrency(summary.outflow)}
                </div>
              </div>
              <div className="flex-1 bg-white rounded-xl flex flex-col items-center justify-center p-3 border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold text-slate-500 mb-1 text-center">
                   {getTimeframeLabel()} Net Flow
                </div>
                <div className={`text-lg font-bold text-center break-all ${summary.net >= 0 ? 'text-blue-600' : 'text-amber-600'}`}>
                  {formatCurrency(summary.net)}
                </div>
              </div>
            </div>

            {/* Right Chart Area */}
            <div className="w-[75%] p-4 h-full"> 
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorNetActual" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorNetFuture" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.1}/>
                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    
                    {/* 修改需求3：interval={0} 强制显示所有标签 */}
                    <XAxis 
                        dataKey="label" 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{fill: '#64748b', fontSize: 10}} // 字体稍微调小一点防止拥挤
                        interval={0} 
                    />
                    
                    <YAxis 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{fill: '#64748b', fontSize: 11}} 
                        tickFormatter={(val) => `$${val}`} 
                    />
                    
                    <Tooltip 
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                        formatter={(value: any, name: any) => [formatCurrency(value), name === 'netActual' ? 'Actual Net Flow' : 'Projected Net Flow']}
                    />
                    
                    {/* 修改需求2：分开画，不重叠 */}
                    {/* 1. 画虚线部分 (Future) */}
                    <Area 
                        type="monotone" 
                        dataKey="netFuture" 
                        stroke="#8b5cf6" 
                        strokeWidth={2} 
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
                <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                  {loading ? "" : "No data available"}
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Chat Widget */}
        <div className={`flex flex-col transition-all duration-300 ${isFullScreen ? 'w-[70%]' : 'w-full lg:w-[320px] shrink-0 h-[600px] lg:h-auto'}`}>
           <HomeChatWidget isFullScreen={isFullScreen} onToggleFullScreen={() => setIsFullScreen(!isFullScreen)} />
        </div>

      </div>
    </div>
  );
};