import mongoose, { Schema, Document, Model } from "mongoose";

export type IntegrationType = "google-ads" | "facebook-ads" | "instagram-ads";

export interface IIntegration extends Document {
  type: IntegrationType;
  isActive: boolean;
  assignedUser: mongoose.Types.ObjectId; // Which user receives leads from this integration
  webhookSecret?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: Date;
  config?: Record<string, any>; // Extra platform-specific config
  createdBy: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const IntegrationSchema: Schema = new Schema(
  {
    type: {
      type: String,
      enum: ["google-ads", "facebook-ads", "instagram-ads"],
      required: true,
      unique: true, // Only one config per integration type
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    assignedUser: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    webhookSecret: {
      type: String,
      default: null,
    },
    accessToken: {
      type: String,
      default: null,
    },
    refreshToken: {
      type: String,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    config: {
      type: Schema.Types.Mixed,
      default: {},
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

IntegrationSchema.index({ type: 1 });
IntegrationSchema.index({ isActive: 1 });

const Integration: Model<IIntegration> =
  mongoose.models.Integration || mongoose.model<IIntegration>("Integration", IntegrationSchema);

export default Integration;