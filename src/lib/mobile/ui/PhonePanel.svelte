<script lang="ts">
  import { onMount } from 'svelte';
  import { toast } from 'svelte-sonner';
  import X from '@lucide/svelte/icons/x';
  import { Button } from '$ui/button';
  import { Input } from '$ui/input';
  import { formatDate } from '$lib/helper/format.helper';
  import * as m from '$lib/paraglide/messages';
  import { native } from '../native';
  import {
    askForNotifications,
    notificationsAllowed,
    scheduleNotifications
  } from '../notifications';
  import { phoneSettings } from '../settings';
  import { phoneUi } from '../state.svelte';
  import { backUp, problemText } from './actions';
  import RestoreBox from './RestoreBox.svelte';

  let password = $state('');
  let busy = $state(false);
  let lastBackup = $state(phoneSettings.lastBackup);
  let notify = $state(false);
  let asked = $state(false);
  let lockAvailable = $state(false);
  let locked = $state(phoneSettings.lock);

  onMount(async () => {
    notify = await notificationsAllowed();
    lockAvailable = (await native.lockAvailable()).available;
  });

  async function save() {
    if (busy) return;
    busy = true;
    try {
      if (await backUp(password)) {
        lastBackup = phoneSettings.lastBackup;
        toast.success(m.phone_backup_saved());
      }
    } catch (reason) {
      toast.error(problemText(reason));
    } finally {
      busy = false;
    }
  }

  async function replaced() {
    await scheduleNotifications().catch(console.error);
    // Reload so every screen reads the new records.
    window.location.replace('/');
  }
</script>

<div
  class="bg-background fixed inset-0 z-50 overflow-y-auto pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
  role="dialog"
  aria-label={m.phone_panel_title()}
>
  <div class="mx-auto max-w-sm space-y-6 p-4">
    <div class="flex items-center justify-between">
      <h2 class="text-2xl font-bold">{m.phone_panel_title()}</h2>
      <Button
        variant="ghost"
        size="icon"
        aria-label={m.phone_close()}
        disabled={phoneUi.busy}
        onclick={() => (phoneUi.panel = false)}
      >
        <X />
      </Button>
    </div>

    <section class="space-y-3">
      <h3 class="font-semibold">{m.phone_backup_title()}</h3>
      <p class="text-muted-foreground text-sm">{m.phone_backup_body()}</p>
      <p class="text-sm">
        {lastBackup
          ? m.phone_last_backup({ date: formatDate(new Date(lastBackup)) })
          : m.phone_no_backup()}
      </p>
      <Input type="password" placeholder={m.phone_password_optional()} bind:value={password} />
      <Button class="h-11 w-full" disabled={busy} data-testid="backup" onclick={save}>
        {m.phone_backup_now()}
      </Button>
    </section>

    <section class="space-y-3 border-t pt-4">
      <h3 class="font-semibold">{m.phone_restore_title()}</h3>
      <p class="text-muted-foreground text-sm">{m.phone_restore_body()}</p>
      <RestoreBox kind="restore" done={replaced} />
    </section>

    <section class="space-y-3 border-t pt-4">
      <h3 class="font-semibold">{m.phone_import_title()}</h3>
      <p class="text-muted-foreground text-sm">{m.phone_import_body()}</p>
      <RestoreBox kind="import" done={replaced} />
    </section>

    <section class="space-y-3 border-t pt-4">
      <h3 class="font-semibold">{m.phone_notify_title()}</h3>
      {#if notify}
        <p class="text-sm">{m.phone_notify_on()}</p>
      {:else if asked}
        <p class="text-sm">{m.phone_notify_off()}</p>
      {:else}
        <Button
          variant="outline"
          class="h-11 w-full"
          onclick={async () => {
            notify = await askForNotifications();
            asked = true;
          }}
        >
          {m.phone_allow()}
        </Button>
      {/if}
    </section>

    <section class="space-y-3 border-t pt-4">
      <h3 class="font-semibold">{m.phone_lock_title()}</h3>
      {#if lockAvailable}
        <label class="flex min-h-11 items-center justify-between rounded-lg border px-4">
          <span>{m.phone_use_lock()}</span>
          <input
            type="checkbox"
            class="accent-primary h-5 w-5"
            checked={locked}
            onchange={async (event) => {
              const box = event.currentTarget;
              // Changing the lock either way needs the phone's own lock first.
              const { ok } = await native.unlock({ title: m.app_name() });
              if (ok) {
                locked = box.checked;
                phoneSettings.lock = locked;
                await native.setSecure({ on: locked });
              }
              box.checked = locked;
            }}
          />
        </label>
      {:else}
        <p class="text-muted-foreground text-sm">{m.phone_lock_unavailable()}</p>
      {/if}
    </section>

    <section class="space-y-3 border-t pt-4">
      <h3 class="font-semibold">{m.phone_server_switch()}</h3>
      <p class="text-muted-foreground text-sm">{m.phone_server_switch_body()}</p>
      <Button
        variant="outline"
        class="h-11 w-full"
        disabled={phoneUi.busy}
        onclick={() => {
          phoneSettings.mode = null;
          window.location.replace('/');
        }}
      >
        {m.phone_server_switch()}
      </Button>
      <Button
        variant="ghost"
        class="h-11 w-full"
        disabled={phoneUi.busy}
        onclick={() => {
          phoneSettings.walkthroughDone = false;
          window.location.replace('/');
        }}
      >
        {m.phone_replay()}
      </Button>
    </section>
  </div>
</div>
