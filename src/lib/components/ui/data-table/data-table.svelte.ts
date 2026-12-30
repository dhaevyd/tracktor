import {
  type RowData,
  type TableFeatures,
  type TableOptions,
  columnVisibilityFeature,
  constructTable,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures
} from '@tanstack/table-core';
import { untrack } from 'svelte';

import { svelteReactivity } from './svelte-reactivity.svelte.js';

export const appTableFeatures = tableFeatures({
  coreReactivityFeature: svelteReactivity(),
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
  sortFns
});

export type AppTableFeatures = typeof appTableFeatures;

/**
 * Creates a TanStack table whose methods can be read straight from a template: what they return is
 * kept up to date. Pass `data`, `columns` and each piece of `state` as getters.
 */
export function createSvelteTable<TFeatures extends TableFeatures, TData extends RowData>(
  options: TableOptions<TFeatures, TData>
) {
  // Reads every getter, so the effect below runs again when any of them changes.
  const current = () => ({ ...options, state: { ...options.state } });

  const table = constructTable<TFeatures, TData>(current());

  $effect.pre(() => {
    const next = current();
    untrack(() => table.setOptions((previous) => ({ ...previous, ...next })));
  });

  return table;
}
