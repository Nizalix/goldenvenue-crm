import mongoose, { Schema, Document, Model } from "mongoose";

export interface IWebhookLog extends Document {
  source: string;
  eventType?: string;
  rawPayload: Record<string, any>;
  headers: Record<string, any>;
  ipAddress?: string;
  processed: boolean;
  processingError?: string;
  processingAttempts: number;
  leadCreated?: mongoose.Types.ObjectId;
  externalId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const WebhookLogSchema: Schema = new Schema(
  {
    source: {
      type: String,
      required: true,
      index: true,
      enum: ["google-ads", "facebook-ads", "instagram-ads", "other"],
    },
    eventType: {
      type: String,
      trim: true,
    },
    rawPayload: {
      type: Schema.Types.Mixed,
      required: true,
    },
    headers: {
      type: Schema.Types.Mixed,
      required: true,
    },
    ipAddress: {
      type: String,
      trim: true,
    },
    processed: {
      type: Boolean,
      default: false,
      index: true,
    },
    processingError: {
      type: String,
      trim: true,
    },
    processingAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    leadCreated: {
      type: Schema.Types.ObjectId,
      ref: "Lead",
      default: null,
    },
    externalId: {
      type: String,
      trim: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Index for querying unprocessed logs
WebhookLogSchema.index({ processed: 1, createdAt: -1 });
// Index for source and date range queries
WebhookLogSchema.index({ source: 1, createdAt: -1 });

const WebhookLog: Model<IWebhookLog> =
  mongoose.models.WebhookLog || mongoose.model<IWebhookLog>("WebhookLog", WebhookLogSchema);

export default WebhookLog;