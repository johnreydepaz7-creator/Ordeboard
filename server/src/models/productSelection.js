import mongoose from 'mongoose';
import { z } from 'zod';

export const productSelectionFields = z.object({
  productId: z.string().trim().min(1).max(80),
  category: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(120),
  size: z.string().trim().min(1).max(60).optional(),
  shape: z.string().trim().min(1).max(60).optional(),
  flavor: z.string().trim().min(1).max(60).optional(),
  finish: z.string().trim().min(1).max(60).optional(),
  dedication: z.string().trim().max(120).optional(),
}).strict();

export const productSelectionSchema = new mongoose.Schema({
  productId: { type: String, required: true, maxlength: 80 },
  category: { type: String, required: true, maxlength: 60 },
  name: { type: String, required: true, maxlength: 120 },
  size: { type: String, maxlength: 60 },
  shape: { type: String, maxlength: 60 },
  flavor: { type: String, maxlength: 60 },
  finish: { type: String, maxlength: 60 },
  dedication: { type: String, maxlength: 120 },
}, { _id: false });
