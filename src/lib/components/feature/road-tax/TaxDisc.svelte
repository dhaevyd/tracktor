<!-- The round disc from the windscreen. Its ring empties as the paid time runs out. -->
<script lang="ts">
  import { toneText } from '$feature/overview/compliance-rows';
  import type { CertificateStatus } from '$lib/domain/certificates';
  import type { Tone } from '$lib/domain/dashboard';
  import * as m from '$lib/paraglide/messages';

  let { status, used }: { status: CertificateStatus; used: number } = $props();

  const ring: Record<Tone, string> = {
    ok: 'stroke-emerald-500',
    warn: 'stroke-amber-500',
    danger: 'stroke-rose-500',
    neutral: 'stroke-muted-foreground/40'
  };
  // Nothing is left to show once it ran out: a full red ring reads better than an empty one.
  const left = $derived(status.tone === 'danger' ? 100 : 100 - used);
  const one = $derived(status.days === 1);
  const unit = $derived.by(() => {
    if (status.kind === 'overdue')
      return one ? m.certificate_unit_day_over() : m.certificate_unit_over();
    if (status.kind === 'upcoming')
      return one ? m.certificate_unit_day_to_start() : m.certificate_unit_to_start();
    return one ? m.certificate_unit_day_left() : m.certificate_unit_left();
  });
</script>

<div class="relative size-36 shrink-0">
  <svg viewBox="0 0 120 120" class="size-full -rotate-90" aria-hidden="true">
    <circle
      cx="60"
      cy="60"
      r="58"
      fill="none"
      class="stroke-border"
      stroke-width="2"
      stroke-dasharray="2 4"
    />
    <circle cx="60" cy="60" r="48" fill="none" class="stroke-muted" stroke-width="8" />
    <circle
      cx="60"
      cy="60"
      r="48"
      fill="none"
      class={ring[status.tone]}
      stroke-width="8"
      pathLength="100"
      stroke-dasharray="{left} 100"
    />
  </svg>
  <p class="absolute inset-0 flex flex-col items-center justify-center text-center">
    <span class={['text-2xl leading-tight font-semibold tabular-nums', toneText[status.tone]]}>
      {status.days}
    </span>
    <span class="text-muted-foreground text-xs">{unit}</span>
  </p>
</div>
