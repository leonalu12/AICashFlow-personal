const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export type AnalysisTimeframe = 'week' | 'month' | 'year';

export interface ChartDataPoint {
  date: string;
  label: string; // e.g., "Mon", "Jan", "1"
  inflow: number;
  outflow: number;
  net: number;
}

export interface PeriodSummary {
  inflow: number;
  outflow: number;
  net: number;
}

export interface CashflowStatsResponse {
  chartData: ChartDataPoint[];
  periodSummary: PeriodSummary;
}

export interface CashflowInsightResponse {
  text: string;
  meta: {
    orgId: string;
    timeframe: string;
    generatedAt: string;
    mode: 'bedrock' | 'mock';
    bedrock_error?: string;
  };
}

// Service Methods
export const getCashflowStats = async (
  timeframe: AnalysisTimeframe
): Promise<CashflowStatsResponse> => {
  try {
    let url = `${API_BASE_URL}/api/analytics/cashflow`;
    
    const params = new URLSearchParams();
    
    // 后端接收的是 "period"
    params.append('period', timeframe); 

    // 最终 URL 形如: .../api/analytics/cashflow?period=week
    url += `?${params.toString()}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      // 发送 Cookie/Session 让后端中间件识别身份
      credentials: 'include', 
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const result = await response.json();
    // 后端返回的是 { success: true, data: { chartData: ..., periodSummary: ... } }
    if (result.data) {
        return result.data; 
    }
    // 如果后端没有按标准格式返回，尝试直接返回 result (兼容性处理)
    return result;
  } catch (error) {
    console.error('Error fetching cashflow stats:', error);
    throw error;
  }
};

export const getCashflowInsight = async (
  timeframe: AnalysisTimeframe
): Promise<CashflowInsightResponse> => {
  try {
    let url = `${API_BASE_URL}/api/analytics/cashflow/insight`;

    const params = new URLSearchParams();
    params.append('period', timeframe);
    url += `?${params.toString()}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
    if (result.data) {
      return result.data;
    }
    return result;
  } catch (error) {
    console.error('Error fetching cashflow insight:', error);
    throw error;
  }
};