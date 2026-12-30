<script lang="ts">
  import { withBase } from '$lib/utils';
  import LogOut from '@lucide/svelte/icons/log-out';
  import Database from '@lucide/svelte/icons/database';
  import UserCog from '@lucide/svelte/icons/user-cog';
  import Users from '@lucide/svelte/icons/users';
  import CircleUser from '@lucide/svelte/icons/circle-user';
  import ToolCase from '@lucide/svelte/icons/tool-case';
  import ThemeToggle from '$appui/ThemeToggle.svelte';
  import * as DropdownMenu from '$ui/dropdown-menu';
  import { authStore } from '$stores/auth.svelte';
  import { sheetStore } from '$stores/sheet.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';
  import DataExportImport from '../feature/data-export-import/DataExportImport.svelte';
  import { env } from '$lib/config/env';
  import Notifications from './Notifications.svelte';
  import Smartphone from '@lucide/svelte/icons/smartphone';
  import { phoneUi } from '$lib/mobile/state.svelte';
  import * as m from '$lib/paraglide/messages';
  import Button from '../ui/button/button.svelte';
  import Settings from '@lucide/svelte/icons/settings';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';

  // Show notifications only on dashboard routes when a vehicle is selected
  const showNotifications = $derived(
    authStore.isLoggedIn &&
      vehicleStore.selectedId !== undefined &&
      page.url.pathname.startsWith('/dashboard')
  );
</script>

<header
  id="app-header"
  class="border-border/60 bg-background/80 sticky top-0 z-40 flex h-auto shrink-0 justify-center gap-2 border-b py-2.5 text-center backdrop-blur-xl transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)"
>
  <div id="header-container" class="flex w-full items-center px-3 lg:container lg:mx-auto lg:px-6">
    <a
      href="/"
      class="focus-visible:ring-ring text-primary group inline-flex items-center gap-2.5 rounded-xl px-1.5 py-1 text-xl font-bold tracking-tight transition hover:opacity-90 focus-visible:ring-2 focus-visible:outline-none"
      aria-label="Go to home"
      id="header-logo-link"
    >
      <img
        src={withBase('/logo-small.svg')}
        alt=""
        class="h-9 w-9 transition-transform duration-200 group-hover:scale-105"
      />
      <!-- On the narrowest phones the badge stands alone: the name would run under the toolbar. -->
      <span
        id="header-logo"
        class="text-foreground text-xl font-bold tracking-tight max-[380px]:sr-only"
      >
        {m.app_name()}
      </span>
    </a>
    <div id="header-actions" class="flex items-center gap-1.5 ltr:ml-auto rtl:mr-auto">
      <div
        class="header-toolbar border-border/60 bg-card/70 flex items-center gap-1 rounded-full border px-1.5 py-1 shadow-xs backdrop-blur-md"
      >
        <ThemeToggle />
        {#if __GLOVEBOX_MOBILE__}
          <Button
            variant="ghost"
            size="icon"
            id="phone-panel-trigger"
            onclick={() => (phoneUi.panel = true)}
            aria-label={m.phone_panel_title()}
            title={m.phone_panel_title()}
          >
            <Smartphone class="text-primary h-[1.2rem] w-[1.2rem]" />
          </Button>
        {/if}
        {#if showNotifications}
          <Notifications />
        {/if}
        {#if authStore.isLoggedIn}
          {#if authStore.isAdmin && !authStore.needsWelcome}
            <Button
              variant="ghost"
              size="icon"
              onclick={() => {
                goto('/settings');
              }}
              aria-label="Open settings"
              title="Settings"
            >
              <Settings class="text-primary h-[1.2rem] w-[1.2rem]" />
            </Button>
          {/if}
          {#if !authStore.isAuthDisabled}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger
                id="account-menu-trigger"
                class="focus-visible:ring-ring hover:bg-accent hover:text-accent-foreground inline-flex h-9 w-9 items-center justify-center rounded-full text-sm font-medium transition-colors focus-visible:ring-1 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
                aria-label="Account menu"
                title="Account"
              >
                <CircleUser class="text-primary h-[1.2rem] w-[1.2rem]" />
              </DropdownMenu.Trigger>
              <DropdownMenu.Content id="account-menu" align="end">
                <DropdownMenu.Item
                  id="profile-menu-item"
                  onclick={() => goto('/settings?section=profile')}
                  disabled={authStore.needsWelcome || env.DEMO_MODE}
                >
                  <UserCog class="h-[1.2rem] w-[1.2rem]" />
                  {m.profile_menu_item()}
                </DropdownMenu.Item>
                {#if !__GLOVEBOX_MOBILE__ && authStore.isAdmin && !authStore.needsWelcome}
                  <DropdownMenu.Item
                    id="users-menu-item"
                    onclick={() => goto('/settings?section=users')}
                  >
                    <Users class="h-[1.2rem] w-[1.2rem]" />
                    {m.users_menu_item()}
                  </DropdownMenu.Item>
                  <DropdownMenu.Sub>
                    <DropdownMenu.SubTrigger
                      id="tools-submenu-trigger"
                      class="focus-visible:ring-ring hover:bg-accent hover:text-accent-foreground flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none focus-visible:ring-1"
                    >
                      <ToolCase class="h-[1.2rem] w-[1.2rem]" />
                      <span class="flex-1 text-left">{m.tools_menu()}</span>
                    </DropdownMenu.SubTrigger>
                    <DropdownMenu.SubContent id="tools-submenu" alignOffset={-4} class="min-w-48">
                      <DropdownMenu.Item
                        id="export-import-menu-item"
                        onclick={() => {
                          sheetStore.openSheet(
                            DataExportImport,
                            m.data_export_import_sheet_title(),
                            m.data_export_import_sheet_desc()
                          );
                        }}
                      >
                        <Database class="h-[1.2rem] w-[1.2rem]" />
                        {m.data_export_import_menu_item()}
                      </DropdownMenu.Item>
                    </DropdownMenu.SubContent>
                  </DropdownMenu.Sub>
                {/if}
                <DropdownMenu.Separator />
                <DropdownMenu.Item id="logout-menu-item" onclick={authStore.logout}>
                  <LogOut class="h-[1.2rem] w-[1.2rem]" />
                  {m.logout_menu_item()}
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Root>
          {/if}
        {/if}
      </div>
    </div>
  </div>
</header>
