<!-- What the certificate tabs share: loading, errors, and what is current or past. Looks are theirs. -->
<script lang="ts" generics="T">
  import type { Snippet } from 'svelte';

  import FeatureRecordCardSkeleton from '$appui/FeatureRecordCardSkeleton.svelte';
  import ResourceState from '$appui/ResourceState.svelte';
  import {
    certificateStatus,
    splitCertificates,
    usedShare,
    type Certificate,
    type CertificateStatus
  } from '$lib/domain/certificates';
  import * as m from '$lib/paraglide/messages';
  import { authStore } from '$stores/auth.svelte';
  import { configStore } from '$stores/config.svelte';

  interface Props {
    /** Names the rows for tests and custom styling, such as "road-tax". */
    name: string;
    records: Certificate<T>[];
    loading: boolean;
    error?: string;
    /** A record that still matters. The number is how much of its term is used, in percent. */
    card: Snippet<[Certificate<T>, CertificateStatus, number]>;
    pastTitle?: string;
    past: Snippet<[Certificate<T>[]]>;
  }

  let {
    name,
    records,
    loading,
    error,
    card,
    pastTitle = m.certificate_past(),
    past
  }: Props = $props();

  const now = new Date();
  const zone = $derived(configStore.configs.timezone);
  const lists = $derived(splitCertificates(records, now, zone));
  const addHint = $derived(authStore.canWrite ? ` ${m.certificate_add_hint()}` : '');
</script>

{#if loading}
  <FeatureRecordCardSkeleton containerId="{name}-list-skeleton" />
{:else if error}
  <ResourceState state="error" message={error} />
{:else if records.length === 0}
  <ResourceState state="empty" message={m.certificate_empty() + addHint} />
{:else}
  <div class="mt-3 space-y-6">
    {#each lists.open as record (record.id)}
      {@const used = record.end ? usedShare(record.start, record.end, now, zone) : 0}
      {@render card(record, certificateStatus(record, now, zone), used)}
    {:else}
      <ResourceState state="empty" message={m.certificate_none_current() + addHint} />
    {/each}

    {#if lists.past.length > 0}
      <section aria-labelledby="{name}-past">
        <h3 id="{name}-past" class="text-muted-foreground mb-2 text-sm font-semibold">
          {pastTitle}
        </h3>
        {@render past(lists.past)}
      </section>
    {/if}
  </div>
{/if}
