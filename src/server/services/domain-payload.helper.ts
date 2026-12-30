type RecurringPayload = {
  recurrenceType?: string;
  endDate?: string | null;
  expiryDate?: string | null;
};

/** What an edit may change: never which record it is, whose vehicle it is on, or who added it. */
export function editableFields<T extends object>(data: T): T {
  const { id: _, vehicleId: __, createdBy: ___, ...changes } = data as T & Record<string, unknown>;
  return changes as T;
}

export function clearFixedEndDate<T extends RecurringPayload>(payload: T): T {
  if (payload.recurrenceType === 'none') {
    return payload;
  }

  const clearedPayload = { ...payload };

  if ('endDate' in clearedPayload) {
    clearedPayload.endDate = null;
  }

  if ('expiryDate' in clearedPayload) {
    clearedPayload.expiryDate = null;
  }

  return clearedPayload;
}
