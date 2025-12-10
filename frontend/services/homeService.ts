const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export interface NotificationData {
  pendingPayments: any[];
  overduePayments: any[];
  cashBalance: number;
  minSafeBalance: number;
  totalPending: number;
  totalOverdue: number;
  pendingCount: number;
  overdueCount: number;
}

export interface CalendarData {
  [date: string]: any[];
}

export interface DateDetailsResponse {
  date: string;
  payments: any[];
  count: number;
}

// Get notifications and financial summary
export const getNotifications = async (organizationId: string): Promise<NotificationData> => {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/home/notifications?organization_id=${organizationId}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include', // Include cookies if using session auth
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
    return result.data;
  } catch (error) {
    console.error('Error fetching notifications:', error);
    throw error;
  }
};

// Get calendar data
export const getCalendar = async (
  organizationId: string,
  startDate?: string,
  endDate?: string
): Promise<CalendarData> => {
  try {
    let url = `${API_BASE_URL}/api/home/calendar?organization_id=${organizationId}`;
    if (startDate) url += `&start_date=${startDate}`;
    if (endDate) url += `&end_date=${endDate}`;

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
    return result.data;
  } catch (error) {
    console.error('Error fetching calendar:', error);
    throw error;
  }
};

// Get payment details for a specific date
export const getDateDetails = async (
  organizationId: string,
  date: string
): Promise<DateDetailsResponse> => {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/home/calendar/${date}?organization_id=${organizationId}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
    return result.data;
  } catch (error) {
    console.error('Error fetching date details:', error);
    throw error;
  }
};
