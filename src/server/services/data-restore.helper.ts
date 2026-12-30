/**
 * Rows to write for a vehicle-owned table during a restore. Older backups do not carry every
 * table, so current rows are kept for vehicles that survive the restore.
 */
export function rowsToRestore<T extends { vehicleId: string }>(
  incoming: T[] | undefined,
  existing: T[],
  vehicleIds: Set<string>
): T[] {
  return incoming ?? existing.filter((row) => vehicleIds.has(row.vehicleId));
}
