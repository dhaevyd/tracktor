<script lang="ts">
  import CircleDotDashed from '@lucide/svelte/icons/circle-dot-dashed';

  import { findPlateCountry, platePalette } from '$lib/domain/license-plate';
  import { cn } from '$lib/utils';

  interface Props {
    id?: string;
    registrationNumber?: string | null;
    country?: string | null;
    size?: 'sm' | 'md' | 'lg';
    class?: string;
  }

  let {
    id,
    registrationNumber = null,
    country = null,
    size = 'md',
    class: className = ''
  }: Props = $props();

  const countryInfo = $derived(findPlateCountry(country));
  const palette = $derived(platePalette(countryInfo));
  const number = $derived((registrationNumber ?? '').trim().toUpperCase());

  const SIZE_CLASS: Record<NonNullable<Props['size']>, string> = {
    sm: 'h-8 text-sm',
    md: 'h-9 text-base',
    lg: 'h-14 text-2xl'
  };

  const BAND_CLASS: Record<NonNullable<Props['size']>, string> = {
    sm: 'w-7',
    md: 'w-8',
    lg: 'w-11'
  };

  const STAR_PATH =
    'M0.00,-2.60 L0.62,-0.85 L2.47,-0.80 L1.00,0.32 L1.53,2.10 L0.00,1.05 L-1.53,2.10 L-1.00,0.32 L-2.47,-0.80 L-0.62,-0.85 Z';
</script>

{#key countryInfo?.code ?? 'generic'}
  <div
    {id}
    data-plate={number || 'empty'}
    class={cn(
      'license-plate relative inline-flex max-w-full items-stretch overflow-hidden rounded-md border font-mono font-bold shadow-sm',
      SIZE_CLASS[size],
      className
    )}
    style:background={palette.background}
    style:border-color={palette.border}
  >
    <span class="plate-sheen pointer-events-none" aria-hidden="true"></span>

    <span
      class={cn(
        'plate-band relative flex shrink-0 flex-col items-center justify-center gap-[2px]',
        BAND_CLASS[size]
      )}
      style:background={palette.bandBackground}
      style:color={palette.bandForeground}
      aria-hidden="true"
    >
      {#if countryInfo && palette.stars}
        <svg viewBox="0 0 40 40" class="size-[46%] shrink-0" aria-hidden="true">
          {#each Array(12) as _, index}
            <g transform="rotate({index * 30} 20 20) translate(20 7.2)">
              <path d={STAR_PATH} fill="#ffcc00" />
            </g>
          {/each}
        </svg>
        <span class="text-[0.5em] leading-none font-bold tracking-tight">{countryInfo.band}</span>
      {:else if countryInfo}
        <span class="text-[0.62em] leading-none font-bold tracking-tight">{countryInfo.band}</span>
      {:else}
        <CircleDotDashed class="size-[55%]" aria-hidden="true" />
      {/if}
    </span>

    <span
      class="plate-number plate-chars flex min-w-0 flex-1 items-center justify-start px-[0.55em] tabular-nums"
      style:color={palette.foreground}
    >
      {number || '-'}
    </span>

    {#if palette.rightBand}
      <span
        class={cn('shrink-0', BAND_CLASS[size])}
        style:background={palette.rightBand}
        aria-hidden="true"
      ></span>
    {/if}
  </div>
{/key}

<style>
  .license-plate {
    letter-spacing: 0.1em;
    animation: plate-settle 460ms cubic-bezier(0.22, 0.9, 0.24, 1) both;
  }

  .plate-sheen {
    position: absolute;
    inset: 0;
    background: linear-gradient(
      105deg,
      transparent 34%,
      rgba(255, 255, 255, 0.5) 47%,
      transparent 60%
    );
    transform: translateX(-130%);
    animation: plate-sheen 760ms ease-out 90ms both;
  }

  @keyframes plate-settle {
    from {
      opacity: 0;
      transform: perspective(620px) rotateX(-44deg) translateY(6px) scale(0.94);
    }
    to {
      opacity: 1;
      transform: perspective(620px) rotateX(0deg) translateY(0) scale(1);
    }
  }

  @keyframes plate-sheen {
    from {
      transform: translateX(-130%);
    }
    to {
      transform: translateX(130%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .license-plate,
    .plate-sheen {
      animation: none;
    }
  }
</style>
