import mongoose, { Document, Schema, Types } from 'mongoose';

export type UserRole = 'admin' | 'technician' | 'dispatcher';

export interface IUser extends Document {
  clerkUserId: string;
  tenantId: Types.ObjectId;
  name: string;
  email: string;
  role: UserRole;
  skills: string[];
  currentLoad: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const USER_ROLES: UserRole[] = ['admin', 'technician', 'dispatcher'];

const UserSchema = new Schema<IUser>(
  {
    clerkUserId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'admin',
    },
    skills: {
      type: [String],
      default: [],
    },
    currentLoad: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

export const User = mongoose.model<IUser>('User', UserSchema);
