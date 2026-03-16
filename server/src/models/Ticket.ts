import mongoose, { Document, Schema, Types } from 'mongoose';

export type TicketStatus = 'open' | 'in-progress' | 'resolved' | 'escalated' | 'queued';
export type TicketUrgency = 'low' | 'medium' | 'critical';
export type TicketCategory = 'network' | 'hardware' | 'software' | 'account' | 'other';
export type TicketSource = 'web' | 'api' | 'email';
export type AgentName = 'triage' | 'dispatch' | 'resolution' | 'documentation' | 'qa';

export interface IAgentChainEntry {
  agent: AgentName;
  output: unknown;
  executedAt: Date;
}

export interface IQaScore {
  responseTime: number;
  resolutionQuality: number;
  communicationClarity: number;
  overall: number;
  notes?: string;
}

export interface ITicket extends Document {
  tenantId: Types.ObjectId;
  title: string;
  description: string;
  status: TicketStatus;
  urgency: TicketUrgency;
  category: TicketCategory;
  assignedTo?: Types.ObjectId;
  source: TicketSource;
  agentChain: IAgentChainEntry[];
  qaScore?: IQaScore;
  resolution?: string;
  escalationReason?: string;
  confidence: number;
  reply: string;
  reasoning: string;
  matchedKbIssue?: string;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const TICKET_STATUSES: TicketStatus[] = ['open', 'in-progress', 'resolved', 'escalated', 'queued'];
const TICKET_URGENCIES: TicketUrgency[] = ['low', 'medium', 'critical'];
const TICKET_CATEGORIES: TicketCategory[] = ['network', 'hardware', 'software', 'account', 'other'];
const TICKET_SOURCES: TicketSource[] = ['web', 'api', 'email'];
const AGENT_NAMES: AgentName[] = ['triage', 'dispatch', 'resolution', 'documentation', 'qa'];

const AgentChainEntrySchema = new Schema<IAgentChainEntry>(
  {
    agent: {
      type: String,
      enum: AGENT_NAMES,
      required: true,
    },
    output: {
      type: Schema.Types.Mixed,
    },
    executedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const QaScoreSchema = new Schema<IQaScore>(
  {
    responseTime: { type: Number, min: 1, max: 10 },
    resolutionQuality: { type: Number, min: 1, max: 10 },
    communicationClarity: { type: Number, min: 1, max: 10 },
    overall: { type: Number, min: 1, max: 10 },
    notes: { type: String },
  },
  { _id: false }
);

const TicketSchema = new Schema<ITicket>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: TICKET_STATUSES,
      default: 'open',
    },
    urgency: {
      type: String,
      enum: TICKET_URGENCIES,
    },
    category: {
      type: String,
      enum: TICKET_CATEGORIES,
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    source: {
      type: String,
      enum: TICKET_SOURCES,
      default: 'web',
    },
    agentChain: {
      type: [AgentChainEntrySchema],
      default: [],
    },
    qaScore: {
      type: QaScoreSchema,
    },
    resolution: { type: String },
    escalationReason: { type: String },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
    },
    reply: { type: String },
    reasoning: { type: String },
    matchedKbIssue: { type: String },
    resolvedAt: { type: Date },
  },
  {
    timestamps: true,
    collection: 'tickets',
  }
);

export const Ticket = mongoose.model<ITicket>('Ticket', TicketSchema);
