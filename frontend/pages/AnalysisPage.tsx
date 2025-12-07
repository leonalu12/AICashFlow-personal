
import React, { useState, useMemo } from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, ReferenceLine 
} from 'recharts';
import { Sparkles, TrendingUp, TrendingDown, DollarSign, Calendar, Activity, Lock } from 'lucide-react';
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
  const [category, setCategory] = useState<'variable' | 'fixed'>('variable');
  const [timeframe, setTimeframe] = useState<'week' | 'month' | 'year'>('month');
  const [isFullScreen, setIsFullScreen] = useState(false);

  // Use useMemo to prevent data regeneration on re-renders unless params change
  const data = useMemo(() => generateData(timeframe, category), [timeframe, category]);

  // Dynamic AI Insight Text
  const getInsightText = () => {
    if (category === 'variable') {
      return "AI Analysis: Variable expenses have shown a 15% volatility this period. Based on historical data, we predict a spike in 'Supplies' costs next week due to seasonal trends. Recommendation: Pre-order stock to lock in current prices.\n\nDetailed Breakdown:\n• Supply chain costs are expected to increase by 12% due to increased demand during Q4 season\n• Labor costs show irregular patterns with peaks during weekends, suggesting potential scheduling optimization opportunities\n• Marketing spend has been fluctuating with campaign launches - consider budget smoothing strategies\n• Utilities consumption is higher than industry benchmarks by 8%, recommend energy audit\n\nRisk Factors:\n• Currency exchange rate volatility may impact import costs\n• Supplier contract renewal coming up in 2 weeks - negotiate early to secure favorable rates\n• Seasonal demand spike predicted in 3-4 weeks based on 3-year historical trends\n\nActionable Recommendations:\n1. Lock in current supplier prices through forward contracts\n2. Review weekend staffing levels to optimize labor costs\n3. Implement energy-saving measures to reduce utility expenses\n4. Set up alerts for when variable expenses exceed $3,200 threshold";
    }
    return "AI Analysis: Fixed expenses remain stable at $5,000 baseline. However, an annual insurance renewal is predicted for next month which will increase the baseline by 10%. The current cash flow forecast accounts for this adjustment.\n\nUpcoming Fixed Expense Changes:\n• Insurance renewal (Month +1): +$500/month\n• Office lease escalation (Month +3): +$200/month\n• Software subscription renewals (Month +2): +$150/month\n\nCost Optimization Opportunities:\n• Review insurance coverage - potential to save 5-8% by bundling policies\n• Negotiate multi-year lease agreement for price stability\n• Consolidate software tools to reduce redundant subscriptions\n• Consider switching to annual payment plans for 10-15% discount\n\nLong-term Projections:\n• Fixed costs expected to grow 12% annually\n• Current runway with existing reserves: 18 months\n• Recommend building 6-month buffer for fixed expenses";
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

             {/* Category Tabs */}
             <div className="flex space-x-2 bg-slate-50 p-1.5 rounded-xl w-fit border border-slate-100">
                <button
                  onClick={() => setCategory('variable')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center ${category === 'variable' ? 'bg-white text-blue-600 shadow-sm ring-1 ring-slate-100' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'}`}
                >
                   <Activity className="w-4 h-4 mr-2" />
                   Variable Expenses
                </button>
                <button
                  onClick={() => setCategory('fixed')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center ${category === 'fixed' ? 'bg-white text-blue-600 shadow-sm ring-1 ring-slate-100' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'}`}
                >
                   <Lock className="w-4 h-4 mr-2" />
                   Fixed Expenses
                </button>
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

          {/* Chart Container */}
          <div className="flex-[3] p-6 min-h-[200px]">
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
