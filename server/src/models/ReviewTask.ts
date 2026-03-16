import mongoose, { Document, Schema, Types } from 'mongoose';

export type ReviewReason = 'low_confidence' | 'critical_keyword' | 'needs_clarification' | 'urgent_complaint';
export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface IReviewTask extends Document {
  tenantId: Types.ObjectId;
  ticketId: Types.ObjectId;
  reason: ReviewReason;
  status: ReviewStatus;
  draftResponse: string;
  confidence: number;
  reviewedAt?: Date;
  reviewedBy?: string;
  createdAt: Date;
}

const REVIEW_REASONS: ReviewReason[] = ['low_confidence', 'critical_keyword', 'needs_clarification', 'urgent_complaint'];
const REVIEW_STATUSES: ReviewStatus[] = ['pending', 'approved', 'rejected'];

const ReviewTaskSchema = new Schema<IReviewTask>(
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
    reason: {
      type: String,
      enum: REVIEW_REASONS,
      required: true,
    },
    status: {
      type: String,
      enum: REVIEW_STATUSES,
      default: 'pending',
    },
    draftResponse: {
      type: String,
      required: true,
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
    },
    reviewedAt: { type: Date },
    reviewedBy: { type: String },
  },
  {
    timestamps: true,
    collection: 'reviewtasks',
  }
);

export const ReviewTask = mongoose.model<IReviewTask>('ReviewTask', ReviewTaskSchema);
