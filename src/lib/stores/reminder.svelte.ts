import type { Reminder } from '$lib/domain';
import { apiClient } from '$lib/helper/api.helper';
import type { ApiResponse } from '$lib/response';
import { untrack } from 'svelte';
import { vehicleStore } from './vehicle.svelte';

class ReminderStore {
  reminders = $state<Reminder[]>();
  processing = $state(false);
  error = $state<string>();
  loadedFor = $state<string>();

  refreshReminders = async () => {
    const vehicleId = vehicleStore.selectedId;
    if (!vehicleId) return;
    if (untrack(() => this.loadedFor) !== vehicleId) {
      this.reminders = undefined;
      this.loadedFor = undefined;
      this.error = undefined;
    }
    this.processing = true;
    try {
      const { data } = await apiClient.get<ApiResponse>(`/vehicles/${vehicleId}/reminders`);
      if (vehicleStore.selectedId !== vehicleId) return;
      const reminders =
        (data.data as Reminder[] | undefined)?.map((reminder) => ({
          ...reminder,
          dueDate: new Date(reminder.dueDate)
        })) || [];
      reminders.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
      this.reminders = reminders;
      this.loadedFor = vehicleId;
      this.error = undefined;
    } catch {
      if (vehicleStore.selectedId === vehicleId) this.error = 'Failed to fetch reminders';
    } finally {
      this.processing = false;
    }
  };
}

export const reminderStore = new ReminderStore();
