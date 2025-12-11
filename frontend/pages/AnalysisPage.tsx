
import React, { useState, useMemo } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, ReferenceLine
} from 'recharts';
import { Sparkles, TrendingUp, TrendingDown, DollarSign, Calendar } from 'lucide-react';
import { HomeChatWidget } from '../components/HomeChatWidget';

// Mock Data Generation
const generateData = (type: 'week' | 'month' | 'year', category: 'variable' | 'fixed') => {
  const baseValue = category === 'fixed' ? 5000 : 2000;
  const variance = category === 'fixed' ? 200 : 1500;
  
  if (type === 'week') {
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => ({
      name: day,
      value: baseValue + Math.random() * variance,
      predicted: null
    }));
  }
  
  if (type === 'month') {
    const days = Array.from({length: 30}, (_, i) => i + 1);
    return days.map(day => {
      const isFuture = day > 20; // Simulate future prediction
      return {
        name: day === 1 ? 'Day 1' : `${day}`,
        value: isFuture ? null : baseValue + Math.random() * variance,
        predicted: isFuture ? baseValue + Math.random() * variance : null
      };
    });
  }
  
  if (type === 'year') {
    return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((month, idx) => {
        const isFuture = idx > 9;
        return {
          name: month,
          value: isFuture ? null : baseValue * 4 + Math.random() * variance * 4,
          predicted: isFuture ? baseValue * 4 + Math.random() * variance * 4 : null
        };
    });
  }
  return [];
};

export const AnalysisPage: React.FC = () => {
  const [timeframe, setTimeframe] = useState<'week' | 'month' | 'year'>('month');
  const [isFullScreen, setIsFullScreen] = useState(false);

  // Use useMemo to prevent data regeneration on re-renders unless params change
  const data = useMemo(() => generateData(timeframe, 'variable'), [timeframe]);

  // Get timeframe label
  const getTimeframeLabel = () => {
    switch (timeframe) {
      case 'week': return 'Weekly';
      case 'month': return 'Monthly';
      case 'year': return 'Yearly';
    }
  };

  // Dynamic AI Insight Text
  const getInsightText = () => {
    return "AI Analysis: Cash flow analysis shows a 15% volatility this period. Based on historical data, we predict improved liquidity in the coming weeks. Current net flow of $12,450 indicates healthy financial performance.\n\nDetailed Breakdown:\n• Total inflows are steady at $45,230 with consistent payment collections\n• Outflows of $32,780 are within expected ranges\n• Net positive flow demonstrates good cash management\n• Seasonal trends suggest stable performance ahead\n\nRisk Factors:\n• Monitor upcoming payment due dates to maintain positive flow\n• Watch for seasonal variations in revenue streams\n• Keep reserve buffer for unexpected expenses\n\nActionable Recommendations:\n1. Continue monitoring weekly cash flow patterns\n2. Maintain current expense management strategies\n3. Build additional reserves during high-flow periods\n4. Set up alerts for significant flow changes";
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
          
          {/* Chart Header with Integrated Controls */}
          <div className="p-6 border-b border-slate-100">
             <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Financial Performance</h2>
                  <div className="flex items-center gap-3 mt-1">
                      <span className="text-2xl font-bold text-slate-900">$12,450</span>
                      <span className="flex items-center text-sm font-medium text-green-600 bg-green-50 px-2 py-0.5 rounded-full border border-green-100">
                        <TrendingDown className="w-3 h-3 mr-1" />
                        -2.4% vs last {timeframe}
                      </span>
                  </div>
                </div>

                <div className="flex bg-slate-100 p-1 rounded-lg">
                    {(['week', 'month', 'year'] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setTimeframe(t)}
                        className={`px-4 py-1.5 rounded-md text-sm font-medium capitalize transition-all ${timeframe === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                      >
                        {t}
                      </button>
                    ))}
                </div>
             </div>
          </div>

          {/* AI Insight Section */}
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

          {/* Chart Container - Split into boxes (left) and plot (right) */}
          <div className="flex-[3] flex min-h-[200px]">

            {/* Left side - 3 Metric Boxes (7 units = 23.33%) */}
            <div className="w-[23.33%] flex flex-col gap-2 p-2">
              {/* Total Inflows Box */}
              <div className="flex-1 bg-white rounded-xl flex flex-col items-center justify-center p-3 border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold text-slate-700 mb-2">{getTimeframeLabel()} Total Inflows</div>
                <div className="text-2xl font-bold text-green-600">$45,230</div>
              </div>

              {/* Total Outflows Box */}
              <div className="flex-1 bg-white rounded-xl flex flex-col items-center justify-center p-3 border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold text-slate-700 mb-2">{getTimeframeLabel()} Total Outflows</div>
                <div className="text-2xl font-bold text-red-600">$32,780</div>
              </div>

              {/* Net Flow Box */}
              <div className="flex-1 bg-white rounded-xl flex flex-col items-center justify-center p-3 border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold text-slate-700 mb-2">{getTimeframeLabel()} Net Flow</div>
                <div className="text-2xl font-bold text-blue-600">$12,450</div>
              </div>
            </div>

            {/* Right side - Plot (23 units = 76.67%) */}
            <div className="w-[76.67%] p-6">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorPred" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                  <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} tickFormatter={(val) => `$${val}`} />
                  <Tooltip
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    formatter={(value: number) => [`$${value.toFixed(0)}`, '']}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#3b82f6"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorValue)"
                    name="Historical"
                  />
                  <Area
                    type="monotone"
                    dataKey="predicted"
                    stroke="#8b5cf6"
                    strokeWidth={3}
                    strokeDasharray="5 5"
                    fillOpacity={1}
                    fill="url(#colorPred)"
                    name="AI Prediction"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

          </div>
        </div>

        {/* AI Chat Widget Column */}
        <div className={`flex flex-col transition-all duration-300 
            ${isFullScreen 
                ? 'w-[70%]' 
                : 'w-full lg:w-[320px] shrink-0 h-[600px] lg:h-auto'
            }`}>
           <HomeChatWidget isFullScreen={isFullScreen} onToggleFullScreen={() => setIsFullScreen(!isFullScreen)} />
        </div>

      </div>
    </div>
  );
};
