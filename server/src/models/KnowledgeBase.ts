import mongoose, { Document, Schema, Types } from 'mongoose';

export type KBCategory = 'network' | 'hardware' | 'software' | 'account' | 'other';

export interface IKnowledgeBase extends Document {
  tenantId: Types.ObjectId;
  problem: string;
  rootCause: string;
  resolution: string;
  steps: string[];
  category: KBCategory;
  keywords: string[];
  useCount: number;
  baseConfidence: number;
  embedding?: number[];
  createdAt: Date;
  updatedAt: Date;
}

const KB_CATEGORIES: KBCategory[] = ['network', 'hardware', 'software', 'account', 'other'];

const KnowledgeBaseSchema = new Schema<IKnowledgeBase>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    problem: {
      type: String,
      required: true,
      trim: true,
    },
    rootCause: {
      type: String,
      required: true,
      trim: true,
    },
    resolution: {
      type: String,
      required: true,
      trim: true,
    },
    steps: {
      type: [String],
      default: [],
    },
    category: {
      type: String,
      enum: KB_CATEGORIES,
    },
    keywords: {
      type: [String],
      default: [],
    },
    useCount: {
      type: Number,
      default: 0,
    },
    baseConfidence: {
      type: Number,
      default: 0.8,
      min: 0,
      max: 1,
    },
    embedding: {
      type: [Number],
      default: undefined,
    },
  },
  {
    timestamps: true,
    collection: 'knowledgebase',
  }
);

export const KnowledgeBase = mongoose.model<IKnowledgeBase>('KnowledgeBase', KnowledgeBaseSchema);
