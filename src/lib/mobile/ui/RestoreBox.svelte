<script lang="ts">
  import { Button } from '$ui/button';
  import { Input } from '$ui/input';
  import * as m from '$lib/paraglide/messages';
  import { phoneUi } from '../state.svelte';
  import { importFrom, problemText, restoreFrom } from './actions';

  let { kind, done }: { kind: 'restore' | 'import'; done: () => void } = $props();

  let file = $state<File>();
  let password = $state('');
  let error = $state('');
  let busy = $state(false);

  async function run() {
    if (!file || busy) return;
    busy = true;
    phoneUi.busy = true;
    error = '';
    try {
      await (kind === 'restore' ? restoreFrom : importFrom)(file, password);
      done();
    } catch (reason) {
      error = problemText(reason);
    } finally {
      busy = false;
      phoneUi.busy = false;
    }
  }
</script>

<div class="space-y-3">
  <label class="border-input flex min-h-11 items-center gap-3 rounded-md border px-3 text-sm">
    <span class="text-primary shrink-0 font-medium">{m.phone_choose_file()}</span>
    <span class="text-muted-foreground truncate">{file?.name ?? ''}</span>
    <input
      type="file"
      class="sr-only"
      data-testid={`${kind}-file`}
      onchange={(event) => {
        file = event.currentTarget.files?.[0];
        error = '';
      }}
    />
  </label>
  {#if file}
    <Input type="password" placeholder={m.phone_password_optional()} bind:value={password} />
    <p class="text-destructive text-sm">{m.phone_restore_confirm()}</p>
    <Button variant="destructive" class="h-11 w-full" disabled={busy} onclick={run}>
      {m.phone_replace()}
    </Button>
  {/if}
  {#if error}<p role="alert" class="text-destructive text-sm">{error}</p>{/if}
</div>
