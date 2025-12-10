const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export interface CustomerCreateData {
  customer_name: string;
  identity_number: string;
  contact_email: string;
  contact_person?: string;
  organization_id?: string;
}

// Get all customers
export const getCustomers = async (organizationId?: string): Promise<any[]> => {
  try {
    let url = `${API_BASE_URL}/api/customers`;
    if (organizationId) {
      url += `?organization_id=${organizationId}`;
    }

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
    return result;
  } catch (error) {
    console.error('Error fetching customers:', error);
    throw error;
  }
};

// Create a new customer
export const createCustomer = async (customerData: CustomerCreateData): Promise<any> => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/customers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(customerData),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
    return result;
  } catch (error) {
    console.error('Error creating customer:', error);
    throw error;
  }
};
