<script lang="ts">
  import { area, curveMonotoneX, line } from 'd3-shape';

  import { niceStep, summariseSeries } from '$lib/domain/dashboard';
  import type { MonthlyFuelActivity } from '$lib/domain/fuel-overview';
  import { formatCalendarDay, formatCurrency, formatDistance } from '$lib/helper/format.helper';
  import * as m from '$lib/paraglide/messages';

  let {
    activity,
    previous,
    fuelUnit,
    loading = false
  }: {
    activity: MonthlyFuelActivity[];
    /** The same number of months before `activity`, or empty when history does not reach back. */
    previous: MonthlyFuelActivity[];
    fuelUnit: string;
    loading?: boolean;
  } = $props();

  const metrics = $derived([
    { key: 'spend', label: m.dashboard_spend(), color: 'var(--viz-spend)', sum: true },
    { key: 'distance', label: m.dashboard_distance(), color: 'var(--viz-distance)', sum: true },
    {
      key: 'averageFuelPrice',
      label: m.dashboard_price_per_unit({ unit: fuelUnit }),
      color: 'var(--viz-price)',
      sum: false
    }
  ] as const);

  let selected = $state(0);
  let hover = $state<number | null>(null);
  // The tapped or clicked month stays selected; kept as a date so it survives a period change
  let pinned = $state<number | null>(null);
  let width = $state(700);
  let table = $state(false);

  const metric = $derived(metrics[selected]!);
  const format = (value: number) =>
    metric.key === 'distance' ? formatDistance(Math.round(value)) : formatCurrency(value);
  const tick = (value: number) =>
    metric.key === 'averageFuelPrice' ? format(value) : format(value).replace(/[.,]00(?!\d)/, '');

  const current = $derived(activity.map((month) => month[metric.key]));
  const before = $derived(previous.map((month) => month[metric.key]));
  const headline = $derived(summariseSeries(current, metric.sum));
  const prior = $derived(summariseSeries(before, metric.sum));
  const delta = $derived(headline !== null && prior ? ((headline - prior) / prior) * 100 : null);
  const deltaTone = $derived(
    delta === null || delta === 0 || metric.key === 'distance'
      ? 'bg-muted text-muted-foreground'
      : delta > 0
        ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
        : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
  );

  const right = 0;
  const top = 18;
  const bottom = 28;
  const height = $derived(width < 500 ? 260 : 562);
  const base = $derived(height - bottom);
  const step = $derived(
    niceStep(
      Math.max(0, ...[...current, ...before].filter((value): value is number => value !== null)),
      4
    )
  );
  const max = $derived(step * 4);
  const ticks = $derived([0, 1, 2, 3, 4].map((n) => ({ value: step * n, text: tick(step * n) })));
  // Only as wide as the longest axis label (about 6.5px a character at 11px)
  const left = $derived(Math.ceil(Math.max(...ticks.map((item) => item.text.length)) * 6.5) + 10);
  const latest = $derived(activity.length - 1);
  const pinnedIndex = $derived(activity.findIndex((month) => month.date.getTime() === pinned));
  const chosen = $derived(hover ?? (pinnedIndex >= 0 ? pinnedIndex : null));
  const active = $derived(Math.min(chosen ?? latest, latest));
  const span = $derived(Math.max(width - left - right - 20, 1));
  const x = (index: number) => left + 10 + (latest > 0 ? index / latest : 0.5) * span;
  const y = (value: number) => base - (value / max) * (base - top);

  type Point = [number, number | null];
  const points = (values: (number | null)[]): Point[] => values.map((value, i) => [i, value]);
  const path = (values: (number | null)[]) =>
    line<Point>()
      .defined((point) => point[1] !== null)
      .x((point) => x(point[0]))
      .y((point) => y(point[1]!))
      .curve(curveMonotoneX)(points(values)) ?? '';
  const fill = $derived(
    area<Point>()
      .defined((point) => point[1] !== null)
      .x((point) => x(point[0]))
      .y0(base)
      .y1((point) => y(point[1]!))
      .curve(curveMonotoneX)(points(current)) ?? ''
  );

  function indexAt(event: MouseEvent) {
    const box = (event.currentTarget as SVGElement).getBoundingClientRect();
    const ratio = (event.clientX - box.left - left - 10) / span;
    return Math.max(0, Math.min(latest, Math.round(ratio * latest)));
  }

  function move(event: PointerEvent) {
    // A touch only counts as a tap (click); dragging a finger is usually a page scroll
    if (event.pointerType === 'mouse') hover = indexAt(event);
  }

  function pin(event: MouseEvent) {
    pinned = activity[indexAt(event)]?.date.getTime() ?? null;
  }
</script>

<section class="bg-card min-w-0 rounded-xl border p-4 sm:p-5" aria-label={m.dashboard_trends()}>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="bg-muted/60 inline-flex flex-wrap rounded-lg p-1" role="tablist">
      {#each metrics as item, i (item.key)}
        <button
          type="button"
          role="tab"
          aria-selected={selected === i}
          onclick={() => (selected = i)}
          class={`flex cursor-pointer items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${selected === i ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
        >
          <span class="size-2 rounded-full" style={`background:${item.color}`}></span>
          {item.label}
        </button>
      {/each}
    </div>
    <button
      type="button"
      class="text-muted-foreground hover:text-foreground cursor-pointer text-xs font-medium"
      onclick={() => (table = !table)}
    >
      {table ? m.dashboard_show_chart() : m.dashboard_show_table()}
    </button>
  </div>

  <div class="mt-4 flex flex-wrap items-end justify-between gap-3">
    <div class="flex items-center gap-3">
      <p class="text-foreground text-3xl font-semibold tracking-tight">
        {headline === null ? m.dashboard_no_data() : format(headline)}
      </p>
      {#if delta !== null}
        <span class={`rounded-full px-2.5 py-1 text-xs font-semibold ${deltaTone}`}>
          {delta > 0 ? '▲' : delta < 0 ? '▼' : ''}
          {Math.abs(delta).toFixed(1)}%
        </span>
      {/if}
    </div>
    <div class="text-muted-foreground flex flex-wrap items-center gap-4 text-xs">
      <span class="flex items-center gap-2">
        <span class="h-0.5 w-4" style={`background:${metric.color}`}></span>
        {activity.length === 1
          ? m.dashboard_this_month()
          : m.dashboard_last_months({ count: activity.length })}
      </span>
      {#if prior !== null}
        <span class="flex items-center gap-2">
          <span class="border-muted-foreground w-4 border-t-2 border-dashed"></span>
          {activity.length === 1
            ? m.dashboard_previous_month()
            : m.dashboard_months_before({ count: activity.length })}
        </span>
      {/if}
    </div>
  </div>

  {#if loading}
    <div class="bg-muted/40 mt-4 h-64 animate-pulse rounded-lg sm:h-[562px]"></div>
  {:else if headline === null && prior === null}
    <p
      class="text-muted-foreground mt-4 flex h-64 items-center justify-center rounded-lg border border-dashed text-sm sm:h-[562px]"
    >
      {m.dashboard_no_data()}
    </p>
  {:else if table}
    <table class="mt-4 w-full text-sm tabular-nums">
      <tbody>
        {#each activity as month, i (month.date.toISOString())}
          <tr class="border-border/60 border-b last:border-0">
            <td class="text-muted-foreground py-2">{formatCalendarDay(month.date, 'LLLL yyyy')}</td>
            <td class="py-2 text-end font-medium">
              {current[i] == null ? m.dashboard_no_data() : format(current[i]!)}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <!-- Time runs left to right in every locale. -->
    <div class="relative mt-4" dir="ltr" bind:clientWidth={width}>
      <!-- The table view is the keyboard equivalent of picking a point -->
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
      <svg
        {width}
        {height}
        class="block touch-pan-y overflow-visible"
        role="img"
        aria-label={metric.label}
        onpointermove={move}
        onclick={pin}
        onpointerleave={() => (hover = null)}
      >
        <defs>
          <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" style={`stop-color:${metric.color}`} stop-opacity="0.38" />
            <stop offset="1" style={`stop-color:${metric.color}`} stop-opacity="0" />
          </linearGradient>
        </defs>
        {#each ticks as item, n (n)}
          <line
            x1={left}
            x2={width - right}
            y1={y(item.value)}
            y2={y(item.value)}
            class="stroke-border"
            stroke-opacity={n === 0 ? 1 : 0.5}
          />
          <text x="0" y={y(item.value) + 4} class="fill-muted-foreground text-[11px] tabular-nums">
            {item.text}
          </text>
        {/each}
        {#if prior !== null}
          <path
            d={path(before)}
            fill="none"
            class="stroke-muted-foreground"
            stroke-opacity="0.55"
            stroke-width="1.5"
            stroke-dasharray="5 5"
          />
        {/if}
        <path d={fill} fill="url(#trend-fill)" />
        <path
          d={path(current)}
          fill="none"
          stroke={metric.color}
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <line
          x1={x(active)}
          x2={x(active)}
          y1={top}
          y2={base}
          stroke={metric.color}
          stroke-opacity="0.45"
        />
        {#each activity as month, i (month.date.toISOString())}
          {#if current[i] != null}
            {#if i === active}
              <circle cx={x(i)} cy={y(current[i]!)} r="11" fill={metric.color} opacity="0.2" />
            {/if}
            <circle
              cx={x(i)}
              cy={y(current[i]!)}
              r={i === active ? 5.5 : 3}
              fill={metric.color}
              stroke="var(--card)"
              stroke-width={i === active ? 2 : 1}
            />
          {/if}
          {#if activity.length < 8 || (latest - i) % (width < 500 ? 2 : 1) === 0}
            <text
              x={x(i)}
              y={height - 6}
              text-anchor="middle"
              class={`text-[11px] ${i === active ? 'fill-foreground font-semibold' : 'fill-muted-foreground'}`}
            >
              {formatCalendarDay(month.date, 'LLL')}
            </text>
          {/if}
        {/each}
      </svg>
      {#if activity[active] && (chosen !== null || width >= 500)}
        <div
          class="bg-popover border-border pointer-events-none absolute top-0 rounded-lg border px-3 py-2 whitespace-nowrap shadow-xl"
          style={`left:${x(active) > width / 2 ? x(active) - 14 : x(active) + 14}px; transform:translateX(${x(active) > width / 2 ? '-100%' : '0'})`}
        >
          <p class="text-muted-foreground text-xs">
            {formatCalendarDay(activity[active].date, 'LLLL yyyy')}
          </p>
          <p class="text-foreground text-base font-semibold">
            {current[active] == null ? m.dashboard_no_data() : format(current[active]!)}
          </p>
          {#if before[active]}
            <p class="text-muted-foreground text-xs">
              {activity.length === 1
                ? m.dashboard_month_earlier({ value: format(before[active]!) })
                : m.dashboard_months_earlier({
                    value: format(before[active]!),
                    count: activity.length
                  })}
            </p>
          {/if}
        </div>
      {/if}
    </div>
  {/if}
</section>
