const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export type AnalysisTimeframe = 'week' | 'month' | 'year';

export interface CashflowInsightResponse {
  text: string;
  meta: {
    orgId: string;
    timeframe: AnalysisTimeframe;
    generatedAt: string;
    mode: 'mock' | 'bedrock';
  };
}

export const getCashflowInsight = async (
  timeframe: AnalysisTimeframe
): Promise<CashflowInsightResponse> => {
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
  if (result?.data) return result.data;
  return result;
};

