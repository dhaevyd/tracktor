import type { TableFeatures } from '@tanstack/table-core';
import { untrack } from 'svelte';

type Bindings = NonNullable<TableFeatures['coreReactivityFeature']>;
type Compare<T> = ((a: T, b: T) => boolean) | undefined;

const notSupported = (): never => {
  throw new Error('Subscriptions are not used here: templates read the table directly.');
};

/**
 * Keeps the table's own state in Svelte signals, so that `table.getCanPreviousPage()` and the like
 * update wherever they are read.
 */
export function svelteReactivity(): Bindings {
  return {
    createOptionsStore: true,
    wrapExternalAtoms: false,
    addSubscription: notSupported,
    untrack,
    batch: (fn) => fn(),
    schedule: (fn) => queueMicrotask(fn),
    createReadonlyAtom: <T>(fn: () => T, options?: { compare?: Compare<T> }) => {
      let last: { value: T } | undefined;
      const value = $derived.by(() => {
        const next = fn();
        if (!last || !options?.compare?.(last.value, next)) last = { value: next };
        return last.value;
      });
      return { get: () => value, subscribe: notSupported };
    },
    createWritableAtom: <T>(initial: T, options?: { compare?: Compare<T> }) => {
      let value = $state.raw(initial);
      return {
        get: () => value,
        set: (update: T | ((previous: T) => T)) => {
          const previous = untrack(() => value);
          const next =
            typeof update === 'function' ? (update as (previous: T) => T)(previous) : update;
          if (!options?.compare?.(previous, next)) value = next;
        },
        subscribe: notSupported
      };
    }
  };
}
