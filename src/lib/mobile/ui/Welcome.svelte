<script lang="ts">
  import { App } from '@capacitor/app';
  import { CapacitorHttp } from '@capacitor/core';
  import Server from '@lucide/svelte/icons/server';
  import Smartphone from '@lucide/svelte/icons/smartphone';
  import { Button } from '$ui/button';
  import { Input } from '$ui/input';
  import * as m from '$lib/paraglide/messages';
  import { native } from '../native';
  import { healthUrl, isHealthReply, parseServerAddress } from '../server-address';
  import { phoneSettings } from '../settings';

  let { chooseLocal }: { chooseLocal: () => void } = $props();

  let asking = $state(false);
  let address = $state(phoneSettings.server);
  let busy = $state(false);
  let error = $state('');

  const parsed = $derived(parseServerAddress(address));

  async function connect() {
    if (busy) return;
    error = '';
    const target = parseServerAddress(address);
    if (!target.ok) {
      error = {
        empty: m.phone_err_empty,
        invalid: m.phone_err_invalid,
        'insecure-public': m.phone_err_insecure
      }[target.reason]();
      return;
    }
    busy = true;
    try {
      const reply = await CapacitorHttp.get({
        url: healthUrl(target.url),
        connectTimeout: 8000,
        readTimeout: 8000
      });
      if (!isHealthReply(reply.status, reply.data)) {
        error = m.phone_err_not_glovebox();
        return;
      }
      phoneSettings.server = target.url;
      phoneSettings.mode = 'server';
      let { action } = await native.openServer({ url: target.url });
      // Coming back through the app icon clears the server screen: show it again.
      while (action === 'reopen') ({ action } = await native.openServer({ url: target.url }));
      if (action === 'change') phoneSettings.mode = null;
      if (action === 'exit') await App.exitApp();
      if (action === 'unreachable') error = m.phone_err_unreachable();
    } catch (reason) {
      console.error(reason);
      error = m.phone_err_unreachable();
    } finally {
      busy = false;
    }
  }

  // A saved server is opened straight away; on failure the choices are shown again.
  if (phoneSettings.mode === 'server' && phoneSettings.server) {
    asking = true;
    connect();
  }
</script>

<div class="mx-auto flex w-full max-w-sm flex-col gap-4">
  <img src="/logo.svg" alt="" class="mx-auto h-24 w-24" />
  <h1 class="text-center text-3xl font-bold tracking-tight">{m.app_name()}</h1>

  {#if asking}
    <form
      class="space-y-3"
      onsubmit={(event) => {
        event.preventDefault();
        connect();
      }}
    >
      <label class="block text-sm font-medium" for="server-address">{m.phone_address()}</label>
      <Input
        id="server-address"
        class="h-11"
        bind:value={address}
        inputmode="url"
        autocapitalize="off"
        autocomplete="off"
        spellcheck="false"
        dir="ltr"
        placeholder="192.168.1.10:4333"
      />
      {#if parsed.ok && parsed.insecure}
        <p class="text-sm text-amber-600 dark:text-amber-400">{m.phone_insecure()}</p>
      {/if}
      {#if error}<p role="alert" class="text-destructive text-sm">{error}</p>{/if}
      <Button type="submit" class="h-11 w-full" disabled={busy}>
        {busy ? m.phone_connecting() : m.phone_connect()}
      </Button>
      <Button
        type="button"
        variant="ghost"
        class="h-11 w-full"
        onclick={() => {
          asking = false;
          error = '';
          phoneSettings.mode = null;
        }}
      >
        {m.phone_back()}
      </Button>
    </form>
  {:else}
    <Button
      variant="outline"
      class="h-auto justify-start gap-4 p-4 text-start whitespace-normal"
      onclick={() => (asking = true)}
    >
      <Server class="text-primary h-6 w-6 shrink-0" />
      <span>
        <span class="block text-base font-semibold">{m.phone_connect_title()}</span>
        <span class="text-muted-foreground block text-sm font-normal">{m.phone_server_hint()}</span>
      </span>
    </Button>
    <Button
      class="h-auto justify-start gap-4 p-4 text-start whitespace-normal"
      onclick={chooseLocal}
    >
      <Smartphone class="h-6 w-6 shrink-0" />
      <span>
        <span class="block text-base font-semibold">{m.phone_local_title()}</span>
        <span class="block text-sm font-normal opacity-80">{m.phone_local_hint()}</span>
      </span>
    </Button>
  {/if}
</div>
