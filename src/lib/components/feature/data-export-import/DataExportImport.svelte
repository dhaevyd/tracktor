<script lang="ts">
  import { Button } from '$ui/button';
  import { Input } from '$ui/input';
  import { Label } from '$ui/label';
  import { Textarea } from '$ui/textarea';
  import * as Tabs from '$ui/tabs';
  import { Checkbox } from '$ui/checkbox';
  import Download from '@lucide/svelte/icons/download';
  import Upload from '@lucide/svelte/icons/upload';
  import Lock from '@lucide/svelte/icons/lock';
  import Unlock from '@lucide/svelte/icons/unlock';
  import { toast } from 'svelte-sonner';
  import * as m from '$lib/paraglide/messages';
  import { withBase } from '$lib/utils';
  import * as Dialog from '$ui/dialog';
  import { formatDate } from '$lib/helper/format.helper';
  import type { DataSummary } from '$server/services/data-transfer.service';

  type Preview = { takenAt: string | null; backup: DataSummary; current: DataSummary };

  let exportPassword = $state('');
  let importPassword = $state('');
  let pasted = $state('');
  let file = $state<File>();
  let preview = $state<Preview | null>(null);
  let problem = $state('');
  let useEncryption = $state(false);
  let isExporting = $state(false);
  let isImporting = $state(false);

  const hasBackup = $derived(!!file || !!pasted.trim());
  const differences = $derived(
    preview
      ? ([
          [m.backup_vehicles(), 'vehicles'],
          [m.backup_records(), 'records'],
          [m.backup_files(), 'files'],
          [m.backup_accounts(), 'accounts']
        ] as const)
      : []
  );

  async function exportData() {
    if (isExporting) return;

    isExporting = true;
    try {
      const response = await fetch(withBase('/api/data/export'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          encrypt: useEncryption,
          password: useEncryption ? exportPassword : undefined
        })
      });

      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        throw new Error(failure?.message || m.tools_export_error());
      }

      const result = await response.json();

      // Create download
      const blob = new Blob([JSON.stringify(result.data)], {
        type: 'application/json'
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `glovebox-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success(m.tools_export_success());
    } catch (error) {
      console.error('Export error:', error);
      toast.error(error instanceof Error ? error.message : m.tools_export_error());
    } finally {
      isExporting = false;
    }
  }

  async function send(options: { preview?: true }) {
    let data: unknown;
    try {
      data = JSON.parse(file ? await file.text() : pasted);
    } catch {
      throw new Error(m.backup_not_a_backup());
    }
    const response = await fetch(withBase('/api/data/import'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, password: importPassword || undefined, ...options })
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.message || m.tools_import_error());
    return result;
  }

  /** Reads the backup and shows what it would replace. Nothing changes until that is confirmed. */
  async function checkBackup() {
    if (isImporting || !hasBackup) return;
    isImporting = true;
    problem = '';
    try {
      preview = (await send({ preview: true })).data;
    } catch (error) {
      problem = error instanceof Error ? error.message : m.tools_import_error();
    } finally {
      isImporting = false;
    }
  }

  async function restore() {
    if (isImporting) return;
    isImporting = true;
    problem = '';
    try {
      await send({});
      toast.success(m.tools_import_success());
      // Everything on screen came from the old data, and the account may be gone too.
      window.location.assign(withBase('/dashboard'));
    } catch (error) {
      problem = error instanceof Error ? error.message : m.tools_import_error();
      preview = null;
      isImporting = false;
    }
  }
</script>

<div id="data-export-import-container" class="data-export-import space-y-6">
  <Tabs.Root id="data-export-import-tabs" value="export" class="w-full">
    <Tabs.List class="grid w-full grid-cols-2">
      <Tabs.Trigger value="export">{m.tools_export_data()}</Tabs.Trigger>
      <Tabs.Trigger value="import">{m.tools_import_data()}</Tabs.Trigger>
    </Tabs.List>

    <Tabs.Content id="data-export-tab" value="export" class="space-y-4">
      <div class="space-y-4">
        <div class="flex items-center space-x-2">
          <Checkbox id="data-export-encryption-checkbox" bind:checked={useEncryption} />
          <Label for="data-export-encryption-checkbox" class="flex items-center gap-2">
            {#if useEncryption}
              <Lock class="h-4 w-4" />
            {:else}
              <Unlock class="h-4 w-4" />
            {/if}
            {m.tools_export_encrypt_label()}
          </Label>
        </div>

        {#if useEncryption}
          <div class="space-y-2">
            <Label for="export-password">{m.tools_export_password_label()}</Label>
            <Input
              id="export-password"
              type="password"
              bind:value={exportPassword}
              placeholder={m.tools_export_password_placeholder()}
            />
            <p class="text-muted-foreground text-sm">
              {m.tools_export_password_hint()}
            </p>
          </div>
        {/if}

        <Button
          id="data-export-button"
          onclick={exportData}
          disabled={isExporting || (useEncryption && !exportPassword)}
          class="w-full"
        >
          <Download class="mr-2 h-4 w-4" />
          {isExporting ? m.tools_export_status_exporting() : m.tools_export_button()}
        </Button>

        <div class="bg-muted space-y-2 rounded-lg p-4 text-sm">
          <h3 class="font-medium">{m.backup_contents_title()}</h3>
          <ul class="text-muted-foreground list-disc space-y-1 ps-4">
            <li>{m.backup_contents_records()}</li>
            <li>{m.backup_contents_accounts()}</li>
            <li>{m.backup_contents_readable()}</li>
          </ul>
        </div>
      </div>
    </Tabs.Content>

    <Tabs.Content id="data-import-tab" value="import" class="space-y-4">
      <div class="space-y-4">
        <div class="space-y-2">
          <Label for="import-file">{m.tools_import_upload_label()}</Label>
          <Input
            id="import-file"
            type="file"
            accept=".json"
            onchange={(event) => {
              file = event.currentTarget.files?.[0];
              problem = '';
            }}
            aria-describedby={problem ? 'import-problem' : undefined}
          />
        </div>

        {#if !file}
          <div class="space-y-2">
            <Label for="import-data">{m.tools_import_paste_label()}</Label>
            <Textarea
              id="import-data"
              bind:value={pasted}
              placeholder={m.tools_import_paste_placeholder()}
              rows={4}
            />
          </div>
        {/if}

        <div class="space-y-2">
          <Label for="import-password">{m.tools_import_password_label()}</Label>
          <Input
            id="import-password"
            type="password"
            bind:value={importPassword}
            placeholder={m.tools_import_password_placeholder()}
          />
        </div>

        {#if problem}
          <p id="import-problem" role="alert" class="text-destructive text-sm">{problem}</p>
        {/if}

        <Button
          id="data-import-button"
          onclick={checkBackup}
          disabled={isImporting || !hasBackup}
          class="w-full"
        >
          <Upload class="mr-2 h-4 w-4" />
          {isImporting && !preview ? m.backup_checking() : m.backup_check()}
        </Button>
        <p class="text-muted-foreground text-sm">{m.backup_check_hint()}</p>
      </div>
    </Tabs.Content>
  </Tabs.Root>
</div>

<Dialog.Root
  bind:open={() => !!preview, (open) => (open || isImporting ? undefined : (preview = null))}
>
  <Dialog.Content
    id="restore-confirmation"
    role="alertdialog"
    showCloseButton={false}
    interactOutsideBehavior="ignore"
    class="sm:max-w-md"
  >
    {#if preview}
      <Dialog.Header>
        <Dialog.Title>{m.backup_replace_title()}</Dialog.Title>
        <Dialog.Description>
          {preview.takenAt
            ? m.backup_replace_body({ date: formatDate(preview.takenAt) })
            : m.backup_replace_body_undated()}
        </Dialog.Description>
      </Dialog.Header>
      <table class="w-full text-sm">
        <thead class="text-muted-foreground text-xs">
          <tr>
            <td></td>
            <th scope="col" class="pb-2 text-end font-medium">{m.backup_here_now()}</th>
            <th scope="col" class="pb-2 text-end font-medium">{m.backup_in_file()}</th>
          </tr>
        </thead>
        <tbody class="divide-border divide-y tabular-nums">
          {#each differences as [label, key] (key)}
            <tr>
              <th scope="row" class="py-2 text-start font-normal">{label}</th>
              <td class="text-muted-foreground py-2 text-end">{preview.current[key]}</td>
              <td class="py-2 text-end font-medium">{preview.backup[key]}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      <ul class="text-muted-foreground list-disc space-y-1 ps-4 text-sm">
        <li>{m.backup_settings_stay()}</li>
        {#if preview.backup.files === 0}<li>{m.backup_without_files()}</li>{/if}
        {#if preview.backup.accounts > 0}<li>{m.backup_accounts_replaced()}</li>{/if}
      </ul>
      <Dialog.Footer>
        <Button variant="outline" disabled={isImporting} onclick={() => (preview = null)}>
          {m.common_cancel()}
        </Button>
        <Button
          id="restore-confirm-button"
          variant="destructive"
          disabled={isImporting}
          onclick={restore}
        >
          {isImporting ? m.backup_replacing() : m.backup_replace()}
        </Button>
      </Dialog.Footer>
    {/if}
  </Dialog.Content>
</Dialog.Root>
