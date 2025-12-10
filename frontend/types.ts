
export enum RiskLevel {
  HIGH = 'High',
  MEDIUM = 'Medium',
  LOW = 'Low',
}

export enum ContractStatus {
  PENDING = 'Pending',
  PAID = 'Paid',
  OVERDUE = 'Overdue',
  PARTIAL = 'Partial',
  DISPUTE = 'Dispute',
}

export interface Customer {
  id: string;
  customer_name: string; // Customer Name (required)
  identity_number: string; // Registration/Tax ID (required, unique)
  contact_person?: string; // Contact Person Name (optional)
  contact_email: string; // Primary Contact Email (required)
  organization_id?: string;
  created_at?: string;
  overdue_times?: number;
  overdue_ratio?: number;

  // Legacy/computed fields for compatibility
  name?: string; // Alias for contact_person
  company?: string; // Alias for customer_name
  legalName?: string; // Alias for customer_name
  taxId?: string; // Alias for identity_number
  email?: string; // Alias for contact_email
  phone?: string;
  riskScore?: number;
  riskLevel?: RiskLevel;
  totalContracts?: number;
  outstandingAmount?: number;
  avgPaymentDelay?: number;
  lastPaymentDate?: string;
  trend?: 'improving' | 'worsening' | 'stable';
}

export interface Contract {
  id: string;
  customerId: string;
  projectId?: string; // Link to Project
  clientName: string;
  contractNumber: string;
  amount: number;
  dueDate: string;
  issueDate: string;
  status: ContractStatus;
  paidDate?: string;
  items?: string[]; // Description of items
  archived?: boolean;
  type: 'payable' | 'receivable'; // New field to distinguish money in vs out
  payments?: { amount: number; dueDate: string; paidDate?: string }[]; // Multiple payments with due and paid dates
}

export interface Project {
  id: string;
  name: string; // Keeps as primary display name (Short Name)
  shortName: string;
  companyName: string; // Full Name
  entityType: 'Company' | 'Individual';
  taxId: string;
  logo: string; // url or color
  totalRevenue: number;
  activeContracts: number;
  outstandingAmount: number;
  healthScore: number; // 0-100
  contracts?: Contract[]; // Related contracts (fetched via project_id foreign key)
  organization_id?: string; // Organization ID
}

export interface CashFlowMetric {
  month: string;
  expected: number;
  actual: number;
}

export interface ExpenseMetric {
  name: string;
  value: number;
  color: string;
}

export interface ReminderLog {
  id: string;
  customerId: string;
  date: string;
  type: 'Pre-due' | 'Overdue' | 'Final Notice';
  status: 'Sent' | 'Opened' | 'Failed';
}
