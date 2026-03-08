export type Category = 'network' | 'hardware' | 'software' | 'account';
export type Urgency = 'low' | 'medium' | 'critical';
export type TicketAction = 'resolve' | 'escalate';
export type TicketStatus = 'resolved' | 'escalated';

export interface Ticket {
  _id: string;
  title: string;
  description: string;
  category: Category;
  urgency: Urgency;
  status: TicketStatus;
  action: TicketAction;
  confidence: number;
  summary: string;
  reply: string;
  reasoning: string;
  resolution?: string;
  escalationReason?: string;
  matchedKbIssue?: string;
  createdAt: string;
}

export interface DemoTicket {
  label: string;
  title: string;
  description: string;
}
