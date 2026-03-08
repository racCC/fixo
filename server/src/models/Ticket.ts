import mongoose, { Document, Schema } from 'mongoose';

export interface ITicket extends Document {
  title: string;
  description: string;
  category: 'network' | 'hardware' | 'software' | 'account';
  urgency: 'low' | 'medium' | 'critical';
  status: 'resolved' | 'escalated';
  action: 'resolve' | 'escalate';
  confidence: number;
  summary: string;
  reply: string;
  reasoning: string;
  resolution?: string;
  escalationReason?: string;
  matchedKbIssue?: string;
  createdAt: Date;
}

const TicketSchema = new Schema<ITicket>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['network', 'hardware', 'software', 'account'],
      required: true,
    },
    urgency: {
      type: String,
      enum: ['low', 'medium', 'critical'],
      required: true,
    },
    status: {
      type: String,
      enum: ['resolved', 'escalated'],
      required: true,
    },
    action: {
      type: String,
      enum: ['resolve', 'escalate'],
      required: true,
    },
    confidence: { type: Number, required: true, min: 0, max: 1 },
    summary: { type: String, required: true },
    reply: { type: String, required: true },
    reasoning: { type: String, required: true },
    resolution: { type: String },
    escalationReason: { type: String },
    matchedKbIssue: { type: String },
  },
  {
    timestamps: true,
  }
);

export const Ticket = mongoose.model<ITicket>('Ticket', TicketSchema);
