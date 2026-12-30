import { z } from 'zod';

import { optionalText } from './optional-text';
import { endsAfter, latestToday } from './record-dates';

export const NCT_RESULTS = {
  pass: 'pass',
  fail: 'fail',
  conditional: 'conditional',
  not_recorded: 'not_recorded'
} as const;

export const NCT_RENEWAL_STATUSES = ['active', 'pending', 'booked', 'completed'] as const;
export type NctRenewalStatus = (typeof NCT_RENEWAL_STATUSES)[number];

/** When and where the next test is. Only the date has to be known. */
export const nctBookingSchema = z.object({
  bookedDate: z.iso.date('Enter the date of the test.'),
  bookedTime: z.iso
    .time({ precision: -1, error: 'Enter the time as hours and minutes.' })
    .nullable(),
  bookedCentre: z.string().trim().min(1).max(80, 'Use at most 80 characters.').nullable()
});

export type NctBooking = z.infer<typeof nctBookingSchema>;

export const NO_BOOKING = { bookedDate: null, bookedTime: null, bookedCentre: null };

const nctFields = z.object({
  id: z.string().nullable(),
  vehicleId: z.uuid(),
  testDate: z.iso.date('Enter the test date.'),
  expiryDate: z.iso.date('Enter the expiry date.'),
  result: z.enum(NCT_RESULTS).default('not_recorded'),
  testCentre: optionalText,
  certificateNumber: optionalText,
  odometer: z.number().finite().nonnegative().nullable().optional().default(null),
  cost: z.number().finite().nonnegative().nullable().optional().default(null),
  notes: optionalText,
  attachmentPath: optionalText,
  renewalStatus: z.enum(NCT_RENEWAL_STATUSES).default('active'),
  bookedDate: nctBookingSchema.shape.bookedDate.nullable().default(null),
  bookedTime: nctBookingSchema.shape.bookedTime.default(null),
  bookedCentre: nctBookingSchema.shape.bookedCentre.default(null)
});

/** The record without the rules about its dates, so an older record that breaks them can still be booked. */
export const nctRecordSchema = nctFields.refine(
  (nct) => nct.renewalStatus !== 'booked' || nct.bookedDate !== null,
  { path: ['bookedDate'], message: 'Enter the date of the test.' }
);

export const nctSchema = nctRecordSchema
  .refine((nct) => nct.testDate <= latestToday(), {
    path: ['testDate'],
    message: 'The test date cannot be in the future. Book the test instead.'
  })
  // A fail certifies nothing: its expiry date is only a copy of the test date.
  .refine((nct) => nct.result === 'fail' || endsAfter(nct.testDate, nct.expiryDate), {
    path: ['expiryDate'],
    message: 'The expiry date must be after the test date.'
  });

export type Nct = z.infer<typeof nctSchema>;
export type NctSchema = typeof nctSchema;

/**
 * The record that counts now. A failed test does not replace the certificate it was meant to
 * renew, so a fail only counts when there is nothing else.
 */
export function latestNct<T extends Pick<Nct, 'testDate' | 'result'>>(records: T[]): T | undefined {
  const newest = records.toSorted((a, b) => b.testDate.localeCompare(a.testDate));
  return newest.find((record) => record.result !== 'fail') ?? newest[0];
}
