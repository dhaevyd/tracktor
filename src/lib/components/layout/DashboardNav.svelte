<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import LabelWithIcon from '$appui/LabelWithIcon.svelte';
  import Fuel from '@lucide/svelte/icons/fuel';
  import Shield from '@lucide/svelte/icons/shield';
  import SquareKanban from '@lucide/svelte/icons/square-kanban';
  import Wrench from '@lucide/svelte/icons/wrench';
  import Bell from '@lucide/svelte/icons/bell';
  import ReceiptText from '@lucide/svelte/icons/receipt-text';
  import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
  import CircleGauge from '@lucide/svelte/icons/circle-gauge';
  import Leaf from '@lucide/svelte/icons/leaf';
  import { isTabOn } from '$lib/helper/feature.helper';
  import { configStore } from '$stores/config.svelte';
  import * as m from '$lib/paraglide/messages';

  type Section = {
    label: string;
    href: string;
    icon: typeof SquareKanban;
    featureKey: keyof typeof configStore.configs;
  };

  const sections = $derived<Section[]>([
    {
      label: m.nav_overview(),
      href: '/dashboard/overview',
      icon: SquareKanban,
      featureKey: 'featureOverview'
    },
    {
      label: m.nav_fuel_logs(),
      href: '/dashboard/fuel',
      icon: Fuel,
      featureKey: 'featureFuelLog'
    },
    {
      label: m.nav_maintenance(),
      href: '/dashboard/maintenance',
      icon: Wrench,
      featureKey: 'featureMaintenance'
    },
    {
      label: m.nav_insurance(),
      href: '/dashboard/insurance',
      icon: Shield,
      featureKey: 'featureInsurance'
    },
    {
      label: m.nav_road_tax(),
      href: '/dashboard/road-tax',
      icon: ReceiptText,
      featureKey: 'featureRoadTax'
    },
    {
      label: configStore.configs.inspectionName,
      href: '/dashboard/nct',
      icon: ClipboardCheck,
      featureKey: 'featureNct'
    },
    {
      label: m.nav_pollution(),
      href: '/dashboard/pollution',
      icon: Leaf,
      featureKey: 'featurePucc'
    },
    {
      label: m.nav_tyre_health(),
      href: '/dashboard/tyres',
      icon: CircleGauge,
      featureKey: 'featureTyreHealth'
    },
    {
      label: m.nav_reminders(),
      href: '/dashboard/reminders',
      icon: Bell,
      featureKey: 'featureReminders'
    }
  ]);

  let visibleSections = $derived(sections.filter((section) => isTabOn(section.featureKey)));

  let currentPath = $derived(page.url.pathname);

  let tabRow = $state<HTMLElement>();
  /** Keeps the open tab in view when the row is wider than the screen. */
  $effect(() => {
    void currentPath;
    void visibleSections;
    const tab = tabRow?.querySelector<HTMLElement>('[aria-current]');
    if (!tabRow || !tab) return;
    const [row, item] = [tabRow.getBoundingClientRect(), tab.getBoundingClientRect()];
    tabRow.scrollLeft += item.left + item.width / 2 - (row.left + row.width / 2);
  });

  const linkClasses = (href: string) => {
    const isActive = currentPath.startsWith(href);
    return `focus-visible:ring-primary inline-flex items-center justify-center rounded-lg px-3.5 py-2 text-left text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
      isActive
        ? 'bg-background text-primary ring-border/70 shadow-xs ring-1'
        : 'text-muted-foreground hover:bg-background/60 hover:text-foreground'
    }`;
  };

  const spaLink = (node: HTMLAnchorElement) => {
    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = node.getAttribute('target');
      if (target && target !== '_self') return;

      const rel = node.getAttribute('rel');
      if (rel?.split(/\s+/).includes('external')) return;

      event.preventDefault();
      const href = node.getAttribute('href');
      if (!href) return;
      void goto(href, { reset: false });
    };

    node.addEventListener('click', handleClick);
    return {
      destroy() {
        node.removeEventListener('click', handleClick);
      }
    };
  };
</script>

<nav
  bind:this={tabRow}
  id="dashboard-nav-mobile"
  aria-label="Dashboard sections"
  class="-mx-4 flex items-center gap-1.5 overflow-x-auto [mask-image:linear-gradient(to_right,transparent,black_1rem,black_calc(100%-1rem),transparent)] px-4 py-0.5 lg:hidden"
>
  {#each visibleSections as section (section.href)}
    {@const isActive = currentPath.startsWith(section.href)}
    {@const Icon = section.icon}
    <a
      use:spaLink
      href={section.href}
      aria-current={isActive ? 'page' : undefined}
      class={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all duration-150 ${
        isActive
          ? 'border-primary/70 bg-primary text-primary-foreground shadow-xs'
          : 'border-border/70 bg-card/80 text-muted-foreground hover:border-foreground/30 hover:text-foreground'
      }`}
    >
      <Icon class="h-3.5 w-3.5 shrink-0" />
      <span>{section.label}</span>
    </a>
  {/each}
</nav>
<nav
  id="dashboard-nav"
  class="border-border/60 bg-muted/50 hidden h-auto w-fit max-w-full flex-row flex-wrap items-center gap-1 rounded-xl border p-1 shadow-xs backdrop-blur-sm lg:flex"
>
  {#each visibleSections as section (section.href)}
    <a
      use:spaLink
      id="nav-{section.label.toLowerCase().replace(/\s+/g, '-')}"
      href={section.href}
      aria-current={currentPath.startsWith(section.href) ? 'page' : undefined}
      class="{linkClasses(section.href)} nav-link"
    >
      <LabelWithIcon
        icon={section.icon}
        label={section.label}
        iconClass="h-4 w-4"
        labelClass="hidden lg:inline-block"
      />
    </a>
  {/each}
</nav>
