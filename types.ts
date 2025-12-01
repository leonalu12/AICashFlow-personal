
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
  name: string; // Contact Person Name
  company: string; // Display Name / Common Name
  legalName: string; // Official Legal Name
  tradingName?: string; // Optional Trading Name
  taxId: string; // Registration/Tax ID (Primary Key)
  address?: string;
  email: string; // Primary Contact Email
  phone: string;
  riskScore: number; // 0-100
  riskLevel: RiskLevel;
  totalContracts: number;
  outstandingAmount: number;
  avgPaymentDelay: number; // days
  lastPaymentDate: string;
  trend: 'improving' | 'worsening' | 'stable';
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
