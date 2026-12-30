import { NO_BOOKING, type Nct } from '$lib/domain/nct';
import { latestToday } from '$lib/domain/record-dates';
import * as m from '$lib/paraglide/messages';
import { configStore } from '$stores/config.svelte';
import { sheetStore } from '$stores/sheet.svelte';

import NctBookingForm from './NctBookingForm.svelte';
import NctForm from './NctForm.svelte';

export const openBooking = (nct: Nct): void =>
  sheetStore.openSheet(
    NctBookingForm,
    nct.bookedDate ? m.inspection_change_booking() : m.inspection_book(),
    '',
    nct
  );

/** A new record, started from what the booking already says. */
export const openResult = (nct: Nct): void => {
  const record: Nct = {
    ...NO_BOOKING,
    id: null,
    vehicleId: nct.vehicleId,
    // The test may have been moved forward, so a date still to come is not the day it happened.
    testDate: nct.bookedDate && nct.bookedDate <= latestToday() ? nct.bookedDate : '',
    expiryDate: '',
    result: 'not_recorded',
    testCentre: nct.bookedCentre,
    certificateNumber: null,
    odometer: null,
    cost: null,
    notes: null,
    attachmentPath: null,
    renewalStatus: 'active'
  };
  sheetStore.openSheet(
    NctForm,
    m.inspection_record_result_title({ name: configStore.configs.inspectionName }),
    '',
    record
  );
};
