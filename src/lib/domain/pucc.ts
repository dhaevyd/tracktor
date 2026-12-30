import { z } from 'zod';

import { endProblem, isWrittenDate } from './record-dates';

export const PUCC_RECURRENCE_TYPES = {
  none: 'none',
  yearly: 'yearly',
  monthly: 'monthly',
  no_end: 'no_end'
} as const;

// Helper function to get localized PUCC recurrence type label
export function getPuccRecurrenceTypeLabel(type: string, m: any): string {
  switch (type) {
    case 'none':
      return m.pollution_recurrence_type_fixed();
    case 'yearly':
      return m.pollution_recurrence_type_yearly();
    case 'monthly':
      return m.pollution_recurrence_type_monthly();
    case 'no_end':
      return m.pollution_recurrence_type_no_end();
    default:
      return m.pollution_recurrence_type_fixed();
  }
}

export interface PollutionCertificate {
  id: string | null;
  vehicleId: string;
  certificateNumber: string;
  issueDate: Date;
  expiryDate: Date | null;
  recurrenceType: keyof typeof PUCC_RECURRENCE_TYPES;
  recurrenceInterval: number;
  testingCenter: string;
  notes: string | null;
  attachment: string | null;
  isCompleted: boolean;
}

const puccRecurrenceOptions = Object.keys(
  PUCC_RECURRENCE_TYPES
) as (keyof typeof PUCC_RECURRENCE_TYPES)[];

export const pollutionCertificateSchema = z
  .object({
    id: z.string().nullable(),
    vehicleId: z.uuid(),
    certificateNumber: z
      .string()
      .min(2, 'It must be more than 1 character.')
      .max(50, 'It must be less than 50 characters.'),
    issueDate: z.string().refine(isWrittenDate, 'Enter the issue date.'),
    expiryDate: z.string().nullable().optional(),
    recurrenceType: z
      .enum(
        puccRecurrenceOptions as [
          keyof typeof PUCC_RECURRENCE_TYPES,
          ...Array<keyof typeof PUCC_RECURRENCE_TYPES>
        ]
      )
      .default('none'),
    recurrenceInterval: z.number().int().positive().default(1),
    testingCenter: z
      .string()
      .min(2, 'It must be more than 1 character.')
      .max(100, 'It must be less than 100 characters.'),
    notes: z.string().nullable(),
    attachment: z.string().nullable(),
    isCompleted: z.boolean().default(false)
  })
  .superRefine((record, ctx) => {
    const problem = endProblem(record.issueDate, record.expiryDate, record.recurrenceType);
    if (!problem) return;
    ctx.addIssue({
      code: 'custom',
      path: ['expiryDate'],
      message:
        problem === 'missing'
          ? 'Enter the expiry date.'
          : 'The expiry date must be after the issue date.'
    });
  });
export type PollutionCertificateSchema = typeof pollutionCertificateSchema;
