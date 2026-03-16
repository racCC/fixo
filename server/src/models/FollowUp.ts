import mongoose, { Document, Schema, Types } from 'mongoose';

export type FollowUpStatus = 'pending' | 'sent' | 'cancelled';

export interface IFollowUp extends Document {
  tenantId: Types.ObjectId;
  ticketId: Types.ObjectId;
  scheduledFor: Date;
  reason: string;
  status: FollowUpStatus;
  createdAt: Date;
}

const FOLLOWUP_STATUSES: FollowUpStatus[] = ['pending', 'sent', 'cancelled'];

const FollowUpSchema = new Schema<IFollowUp>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    ticketId: {
      type: Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
      index: true,
    },
    scheduledFor: {
      type: Date,
      required: true,
    },
    reason: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: FOLLOWUP_STATUSES,
      default: 'pending',
    },
  },
  {
    timestamps: true,
    collection: 'followups',
  }
);

export const FollowUp = mongoose.model<IFollowUp>('FollowUp', FollowUpSchema);
