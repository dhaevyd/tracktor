<script lang="ts">
  import Paperclip from '@lucide/svelte/icons/paperclip';
  import AttachmentLink from '$appui/AttachmentLink.svelte';
  import * as m from '$lib/paraglide/messages';

  let { fileName }: { fileName?: string | null } = $props();
</script>

{#if fileName}
  <span class="inline-flex items-center gap-1.5 text-sm">
    <Paperclip class="text-muted-foreground size-4 shrink-0" />
    <AttachmentLink {fileName}>{m.insurance_col_view_document()}</AttachmentLink>
  </span>
{/if}
