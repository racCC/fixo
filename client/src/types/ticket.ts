export type Category = 'network' | 'hardware' | 'software' | 'account' | 'other';
export type Urgency = 'low' | 'medium' | 'critical';
export type TicketStatus = 'open' | 'in-progress' | 'resolved' | 'escalated' | 'queued';
export type TicketSource = 'web' | 'api' | 'email';
export type UserRole = 'admin' | 'technician' | 'dispatcher';

export interface AgentChainEntry {
  agent: string;
  output: Record<string, unknown>;
  executedAt: string;
}

export interface QAScore {
  responseTime: number;
  resolutionQuality: number;
  communicationClarity: number;
  overall: number;
  notes: string;
}

export interface Ticket {
  _id: string;
  tenantId: string;
  title: string;
  description: string;
  status: TicketStatus;
  urgency: Urgency;
  category: Category;
  assignedTo?: { _id: string; name: string; email: string } | string;
  source: TicketSource;
  agentChain: AgentChainEntry[];
  qaScore?: QAScore;
  resolution?: string;
  escalationReason?: string;
  confidence: number;
  reply: string;
  reasoning: string;
  matchedKbIssue?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface Technician {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  skills: string[];
  currentLoad: number;
  isActive: boolean;
}

export interface KnowledgeBaseEntry {
  _id: string;
  problem: string;
  rootCause: string;
  resolution: string;
  steps: string[];
  category: Category;
  keywords: string[];
  useCount: number;
  createdAt: string;
}

export interface AnalyticsData {
  ticketsToday: number;
  resolvedToday: number;
  resolvedPercent: number;
  avgResolutionTime: number;
  openEscalations: number;
  ticketsByCategory: { _id: string; count: number }[];
  resolutionOverTime: { date: string; resolved: number; total: number }[];
  avgConfidence: number;
  escalationRate: number;
  topRecurringIssues: { problem: string; useCount: number }[];
  pendingReviews: number;
}

export interface ReviewTaskItem {
  _id: string;
  tenantId: string;
  ticketId: {
    _id: string;
    title: string;
    description: string;
    status: string;
    urgency: string;
  };
  reason: 'low_confidence' | 'critical_keyword' | 'needs_clarification' | 'urgent_complaint';
  status: 'pending' | 'approved' | 'rejected';
  draftResponse: string;
  confidence: number;
  reviewedAt?: string;
  reviewedBy?: string;
  createdAt: string;
}

export interface Settings {
  name: string;
  settings?: { openaiApiKey?: string };
  apiKey: string;
}
