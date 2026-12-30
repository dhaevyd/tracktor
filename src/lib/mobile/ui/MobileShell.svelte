<script lang="ts">
  import { App } from '@capacitor/app';
  import { SystemBars, SystemBarsStyle } from '@capacitor/core';
  import { mode } from 'mode-watcher';
  import { onMount, type Snippet } from 'svelte';
  import { toast } from 'svelte-sonner';
  import { Button } from '$ui/button';
  import * as m from '$lib/paraglide/messages';
  import { getLocale, getTextDirection } from '$lib/paraglide/runtime';
  import { onDataChanged, openLocalData } from '../boot';
  import { native } from '../native';
  import { scheduleNotifications, scheduleSoon } from '../notifications';
  import { phoneSettings } from '../settings';
  import { phoneUi } from '../state.svelte';
  import PhonePanel from './PhonePanel.svelte';
  import Walkthrough from './Walkthrough.svelte';
  import Welcome from './Welcome.svelte';

  let { children }: { children: Snippet } = $props();

  type Screen = 'loading' | 'welcome' | 'walkthrough' | 'app' | 'failed';
  let screen = $state<Screen>('loading');
  let locked = $state(false);
  /** How long the app may sit in the background before it asks again. */
  const GRACE_MS = 60_000;
  let hiddenAt = 0;

  async function unlock() {
    if ((await native.unlock({ title: m.app_name() })).ok) locked = false;
  }

  async function startLocal() {
    screen = 'loading';
    // Every way into the records on this phone goes through here, so the lock does too.
    if (phoneSettings.lock) {
      locked = true;
      native.setSecure({ on: true });
      unlock();
    }
    try {
      await openLocalData();
    } catch (error) {
      console.error('Could not open the phone database', error);
      screen = 'failed';
      return;
    }
    phoneSettings.mode = 'local';
    screen = phoneSettings.walkthroughDone ? 'app' : 'walkthrough';
    if (screen === 'app') {
      scheduleNotifications().catch(console.error);
      remindToBackUp();
    }
  }

  function remindToBackUp() {
    const since = phoneSettings.lastBackup;
    if (since && Date.now() - since > 30 * 86_400_000) toast.info(m.phone_backup_due());
  }

  function finishWalkthrough() {
    phoneSettings.walkthroughDone = true;
    scheduleNotifications()
      .catch(console.error)
      .finally(() => window.location.replace('/'));
  }

  function goBack({ canGoBack }: { canGoBack: boolean }) {
    if (locked) return void App.exitApp();
    if (phoneUi.busy) return;
    if (phoneUi.panel) return void (phoneUi.panel = false);
    const open = document.querySelector(
      '[role="dialog"][data-state="open"], [role="menu"][data-state="open"], [role="listbox"]'
    );
    if (open) {
      (document.activeElement ?? document.body).dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      );
    } else if (canGoBack && screen === 'app') window.history.back();
    else App.exitApp();
  }

  // The system bars follow the app's theme, which need not match the phone's.
  $effect(() => {
    const dark = mode.current === 'dark';
    // Capacitor's style call repaints the strips behind the bars, so the colour (the same as the
    // page background) has to follow it.
    SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light })
      .then(() => native.setBarColor({ color: dark ? '#08090c' : '#fafafa' }))
      .catch(console.error);
  });

  onMount(() => {
    onDataChanged(scheduleSoon);
    // The page is built ahead of time, so its language and direction are set here.
    document.documentElement.lang = getLocale();
    document.documentElement.dir = getTextDirection();

    if (phoneSettings.mode === 'local') {
      startLocal();
    } else {
      screen = 'welcome';
    }

    const back = App.addListener('backButton', goBack);
    const visibility = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (phoneSettings.lock && hiddenAt && Date.now() - hiddenAt > GRACE_MS) {
        locked = true;
        unlock();
      }
    };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      back.then((handle) => handle.remove());
      document.removeEventListener('visibilitychange', visibility);
    };
  });

  const cover =
    'bg-background fixed inset-0 overflow-y-auto px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+1.25rem)]';
</script>

{#if screen === 'app'}
  <div class="contents" inert={locked}>
    {@render children()}
    {#if phoneUi.panel}<PhonePanel />{/if}
  </div>
{:else if screen === 'welcome'}
  <div class={[cover, 'brand-pages z-40 flex items-center']}>
    <Welcome chooseLocal={startLocal} />
  </div>
{:else if screen === 'walkthrough'}
  <div class={[cover, 'z-40']}><Walkthrough done={finishWalkthrough} /></div>
{:else if screen === 'failed'}
  <div class={[cover, 'z-40 flex flex-col items-center justify-center gap-4 text-center']}>
    <p>{m.phone_start_failed()}</p>
    <Button onclick={startLocal}>{m.phone_retry()}</Button>
  </div>
{/if}

{#if locked}
  <div
    class={[cover, 'pointer-events-auto z-[100] flex flex-col items-center justify-center gap-6']}
  >
    <img src="/logo.svg" alt="" class="h-24 w-24" />
    <p class="text-lg font-semibold">{m.phone_locked()}</p>
    <Button class="h-12 w-48" onclick={unlock}>{m.phone_unlock()}</Button>
  </div>
{/if}
