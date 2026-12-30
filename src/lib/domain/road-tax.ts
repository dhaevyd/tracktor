import { z } from 'zod';

import { optionalText } from './optional-text';
import { endsAfter } from './record-dates';

/** The record without the rule about its dates, so an older record that breaks it can still be completed. */
export const roadTaxFields = z.object({
  id: z.string().nullable(),
  vehicleId: z.uuid(),
  renewalDate: z.iso.date('Enter the renewal date.'),
  expiryDate: z.iso.date('Enter the expiry date.'),
  amountPaid: z.number().finite().nonnegative(),
  referenceNumber: optionalText,
  paymentMethod: optionalText,
  notes: optionalText,
  attachmentPath: optionalText,
  isCompleted: z.boolean().default(false)
});

export const roadTaxSchema = roadTaxFields.refine(
  (tax) => endsAfter(tax.renewalDate, tax.expiryDate),
  {
    path: ['expiryDate'],
    message: 'The expiry date must be after the renewal date.'
  }
);

export type RoadTax = z.infer<typeof roadTaxSchema>;
export type RoadTaxSchema = typeof roadTaxSchema;
