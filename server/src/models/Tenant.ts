import mongoose, { Document, Schema } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

export interface ITenant extends Document {
  clerkUserId: string;
  name: string;
  apiKey: string;
  settings: {
    openaiApiKey?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const TenantSchema = new Schema<ITenant>(
  {
    clerkUserId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    apiKey: {
      type: String,
      unique: true,
      default: () => uuidv4(),
    },
    settings: {
      openaiApiKey: { type: String },
    },
  },
  {
    timestamps: true,
    collection: 'tenants',
  }
);

export const Tenant = mongoose.model<ITenant>('Tenant', TenantSchema);
