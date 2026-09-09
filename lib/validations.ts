import { z } from "zod";
import { UserRole, LeadStatus, LeadSource, BusinessType } from "@/lib/constants";
import { VOUCHER_STATUSES } from "@/models/Voucher";

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const voucherAddonSchema = z.object({
  name: z.string().min(1),
  price: z.string().optional(),
  note: z.string().optional(),
});

export const voucherSchema = z.object({
  guestName: z.string().min(1, "Guest name is required"),
  propertyName: z.string().min(1, "Property name is required"),
  contactNumber: z.string().optional(),
  // Invoice numbers are allocated by the server, never accepted from clients.
  note: z.string().max(5000).optional(),
  customTerms: z.string().max(10000).optional(),
  bookingDate: z.string().optional(),
  totalPrice: z.string().optional(),
  maxPeople: z.string().optional(),
  checkIn: z.string().optional(),
  checkOut: z.string().optional(),
  advance: z.string().optional(),
  remaining: z.string().optional(),
  security: z.string().optional(),
  addons: z.array(voucherAddonSchema).default([]),
  extraGuestCharge: z.string().optional(),
  mattressCharge: z.string().optional(),
  lateCheckoutCharge: z.string().optional(),
  cleaningCharge: z.string().optional(),
  poolTime: z.string().optional(),
  managerName: z.string().optional(),
  managerContact: z.string().optional(),
  staffName: z.string().optional(),
  status: z.enum(VOUCHER_STATUSES).optional(),
});

export const createUserSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.nativeEnum(UserRole),
  reportingTo: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid manager ID format")
    .optional()
    .nullable(),
});

export const updateUserSchema = z.object({
  name: z.string().min(1, "Name is required").optional(),
  email: z.string().email("Invalid email address").optional(),
  role: z.nativeEnum(UserRole).optional(),
  isActive: z.boolean().optional(),
  reportingTo: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid manager ID format")
    .optional()
    .nullable(),
});

export const createLeadSchema = z.preprocess(
  (data: any) => {
    if (data && typeof data === "object") {
      const processed: any = { ...data };
      // Convert empty string or invalid ObjectId format to undefined for assignedUser
      if (data.assignedUser) {
        const objectIdRegex = /^[0-9a-fA-F]{24}$/;
        if (data.assignedUser === "" || !objectIdRegex.test(data.assignedUser)) {
          processed.assignedUser = undefined;
        }
      }
      // Convert empty string to undefined for email
      if (data.email === "") {
        processed.email = undefined;
      }
      // Convert empty string to undefined for phone
      if (data.phone === "") {
        processed.phone = undefined;
      }
      // Delete empty number fields to prevent coercion to 0
      if (data.numberOfPeople === "") {
        delete processed.numberOfPeople;
      }
      if (data.budget === "") {
        delete processed.budget;
      }
      return processed;
    }
    return data;
  },
  z.object({
    name: z.string().min(1, "Name is required"),
    email: z
      .string()
      .email("Invalid email address")
      .optional(),
    phone: z.string().optional(),
    address: z.string().min(1, "Address is required"),
    source: z.nativeEnum(LeadSource).optional(),
    businessType: z.nativeEnum(BusinessType).optional(),
    status: z.nativeEnum(LeadStatus).optional(),
    assignedUser: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID format")
      .optional(),
    eventDate: z.string().optional(),
    numberOfPeople: z.coerce.number().int().min(1).optional().or(z.literal("")),
    occasion: z.string().optional(),
    budget: z.coerce.number().min(0).optional().or(z.literal(""))
  })
);

export const updateLeadSchema = z.preprocess(
  (data: any) => {
    if (data && typeof data === "object") {
      const processed: any = { ...data };
      // Convert empty string to undefined for email
      if (data.email === "") {
        processed.email = undefined;
      }
      // Convert empty string to undefined for phone
      if (data.phone === "") {
        processed.phone = undefined;
      }
      // Delete empty number fields to prevent coercion to 0
      if (data.numberOfPeople === "") {
        delete processed.numberOfPeople;
      }
      if (data.budget === "") {
        delete processed.budget;
      }
      return processed;
    }
    return data;
  },
  z.object({
    name: z.string().min(1, "Name is required").optional(),
    email: z.string().email("Invalid email address").optional(),
    phone: z.string().optional(),
    address: z.string().min(1, "Address is required").optional(),
    source: z.nativeEnum(LeadSource).optional(),
    businessType: z.nativeEnum(BusinessType).optional(),
    status: z.nativeEnum(LeadStatus).optional(),
    assignedUser: z
      .string()
      .min(1, "Assigned user is required")
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID format")
      .optional(),
    eventDate: z.string().optional(),
    numberOfPeople: z.coerce.number().int().min(1).optional().or(z.literal("")),
    occasion: z.string().optional(),
    budget: z.coerce.number().min(0).optional().or(z.literal(""))
  })
);

export const addCommentSchema = z.object({
  text: z.string().min(1, "Comment text is required"),
});

export const addFollowUpSchema = z.object({
  date: z.string().min(1, "Date is required"),
  time: z.string().min(1, "Time is required"),
  comment: z.string().min(1, "Comment is required"),
  isRecurring: z.boolean().optional(),
  recurringInterval: z.enum(["daily", "weekly", "monthly"]).optional(),
  recurringEndDate: z.string().optional(),
});

export const createCustomerSchema = z.preprocess(
  (data: any) => {
    if (data && typeof data === "object") {
      const processed: any = { ...data };
      // Convert empty string to undefined for email
      if (data.email === "") {
        processed.email = undefined;
      }
      // Convert empty string to undefined for phone
      if (data.phone === "") {
        processed.phone = undefined;
      }
      return processed;
    }
    return data;
  },
  z.object({
    name: z.string().min(1, "Name is required"),
    email: z.string().email("Invalid email address").optional(),
    phone: z.string().optional(),
    address: z.string().min(1, "Address is required"),
    businessType: z.string().optional(),
    assignedUser: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID format")
      .optional(),
  })
);

export const updateCustomerSchema = z.object({
  name: z.string().min(1, "Name is required").optional(),
  email: z.string().email("Invalid email address").optional(),
  phone: z.string().optional(),
  address: z.string().min(1, "Address is required").optional(),
  businessType: z.string().optional(),
  assignedUser: z
    .string()
    .min(1, "Assigned user is required")
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID format")
    .optional(),
});

export const addNoteSchema = z.object({
  text: z.string().min(1, "Note text is required"),
});

export const addDocumentSchema = z.object({
  name: z.string().min(1, "Document name is required"),
  url: z.string().url("Valid document URL is required"),
});

export const addCommunicationSchema = z.object({
  type: z.string().min(1, "Communication type is required"),
  notes: z.string().min(1, "Communication notes are required"),
  date: z.string().min(1, "Communication date is required"),
});



export const createLeadFromWebhookSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address").optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  source: z.nativeEnum(LeadSource),
  status: z.nativeEnum(LeadStatus).optional(),
  assignedUser: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID").optional(),
  externalId: z.string().optional(),
  rawData: z.record(z.string(), z.any()).optional(),
});