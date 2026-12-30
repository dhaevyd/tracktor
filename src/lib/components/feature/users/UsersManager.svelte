<script lang="ts">
  import { onMount } from 'svelte';
  import { toast } from 'svelte-sonner';
  import NativeSelect from '$appui/NativeSelect.svelte';
  import ResourceState from '$appui/ResourceState.svelte';
  import DeleteConfirmation from '$appui/DeleteConfirmation.svelte';
  import { ASSIGNABLE_ROLES, isManager, type AssignableRole, type Role } from '$lib/domain/roles';
  import * as m from '$lib/paraglide/messages';
  import { withBase } from '$lib/utils';
  import {
    addUser,
    deleteUser,
    listUsers,
    updateUser,
    type ManagedUser
  } from '$lib/services/user.service';
  import { authStore } from '$stores/auth.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';
  import { Button } from '$ui/button';
  import { Input } from '$ui/input';
  import Skeleton from '$ui/skeleton/skeleton.svelte';

  let users = $state<ManagedUser[]>();
  let loadFailed = $state(false);
  let busy = $state(false);
  let deleting = $state<string | null>(null);
  let resetting = $state<string | null>(null);
  let newPassword = $state('');
  /** Easy to read out: no letters or digits that look alike. */
  function suggestPassword() {
    const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
    const picks = crypto.getRandomValues(new Uint32Array(10));
    return Array.from(picks, (n) => letters[n % letters.length]).join('');
  }
  const emptyDraft = () => ({
    username: '',
    password: suggestPassword(),
    role: 'member' as AssignableRole,
    vehicleIds: [] as string[]
  });
  let draft = $state(emptyDraft());
  /** Sign-in details to pass on; the password cannot be shown again later. */
  let handOver = $state<{ username: string; password: string } | null>(null);
  const handOverText = $derived(
    handOver && m.users_handover_text({ address: location.origin + withBase('/'), ...handOver })
  );

  const roleLabel = (role: Role) =>
    ({
      owner: m.users_role_owner,
      admin: m.users_role_admin,
      member: m.users_role_member,
      viewer: m.users_role_viewer
    })[role]();

  async function load() {
    try {
      users = await listUsers();
      loadFailed = false;
    } catch (error) {
      console.error(error);
      loadFailed = true;
    }
  }

  async function run(change: Promise<string | null>): Promise<boolean> {
    busy = true;
    const problem = await change;
    if (problem) toast.error(problem);
    else toast.success(m.users_saved());
    // Reload either way, so a refused change does not stay on screen.
    await load();
    busy = false;
    return !problem;
  }

  /** The owner is protected, and people change their own account in their profile. */
  const editable = (user: ManagedUser) => user.role !== 'owner' && user.id !== authStore.user?.id;

  const toggled = (ids: string[], id: string) =>
    ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id];

  async function add(event: SubmitEvent) {
    event.preventDefault();
    const { username, password } = draft;
    if (await run(addUser(draft))) {
      handOver = { username: username.trim(), password };
      draft = emptyDraft();
    }
  }

  async function reset(user: ManagedUser) {
    const password = newPassword;
    if (await run(updateUser(user.id, { password }))) {
      handOver = { username: user.username, password };
      resetting = null;
    }
  }

  async function copyHandOver() {
    try {
      await navigator.clipboard.writeText(handOverText!);
      toast.success(m.users_copied());
    } catch {
      // Browsers only allow this over https; the text above can be selected instead.
      toast.info(m.users_copy_by_hand());
    }
  }

  onMount(load);
</script>

{#snippet roleSelect(value: Role, change: (role: AssignableRole) => void, id: string)}
  <NativeSelect
    {id}
    aria-label={m.users_role()}
    {value}
    disabled={busy}
    options={ASSIGNABLE_ROLES.map((role) => ({ value: role, label: roleLabel(role) }))}
    onchange={(event) => change(event.currentTarget.value as AssignableRole)}
  />
{/snippet}

{#snippet vehicles(role: Role, ids: string[], change: (ids: string[]) => void)}
  {#if isManager(role)}
    <p class="text-muted-foreground text-xs">{m.users_all_vehicles()}</p>
  {:else}
    <fieldset class="flex flex-wrap gap-x-4 gap-y-1" disabled={busy}>
      <legend class="text-muted-foreground mb-1 text-xs">{m.users_vehicles()}</legend>
      {#each vehicleStore.vehicles ?? [] as vehicle (vehicle.id)}
        <label class="flex min-w-0 cursor-pointer items-center gap-2 py-1 text-sm">
          <input
            type="checkbox"
            class="accent-primary focus-visible:ring-ring/50 size-4 shrink-0 cursor-pointer rounded-sm focus-visible:ring-[3px]"
            checked={ids.includes(vehicle.id!)}
            onchange={() => change(toggled(ids, vehicle.id!))}
          />
          <span class="min-w-0 truncate">
            {vehicle.make}
            {vehicle.model}
            {vehicle.licensePlate ?? ''}
          </span>
        </label>
      {:else}
        <p class="text-sm">{m.users_no_vehicles()}</p>
      {/each}
    </fieldset>
  {/if}
{/snippet}

<div class="space-y-4">
  <p class="text-muted-foreground text-sm">{m.users_roles_hint()}</p>

  {#if handOverText}
    <div class="border-primary/40 bg-primary/5 space-y-2 rounded-lg border p-3" role="status">
      <h3 class="text-sm font-semibold">{m.users_handover_title()}</h3>
      <p class="text-sm break-words whitespace-pre-line select-all">{handOverText}</p>
      <Button size="sm" variant="outline" onclick={copyHandOver}>{m.users_copy()}</Button>
    </div>
  {/if}

  {#if loadFailed}
    <ResourceState state="error" message={m.users_load_failed()} />
    <Button variant="outline" onclick={load}>{m.users_retry()}</Button>
  {:else if !users}
    <Skeleton class="h-20 w-full" />
  {/if}

  <ul class="divide-border divide-y">
    {#each users ?? [] as user (user.id)}
      <li class="space-y-2 py-4 first:pt-0">
        <div class="flex items-center justify-between gap-2">
          <span class="min-w-0 truncate font-medium" title={user.username}>{user.username}</span>
          {#if editable(user)}
            {@render roleSelect(
              user.role,
              (role) => run(updateUser(user.id, { role })),
              `role-${user.id}`
            )}
          {:else}
            <span class="text-muted-foreground text-sm">{roleLabel(user.role)}</span>
          {/if}
        </div>
        {@render vehicles(user.role, user.vehicleIds, (vehicleIds) =>
          run(updateUser(user.id, { vehicleIds }))
        )}
        {#if resetting === user.id}
          <div class="flex gap-2">
            <Input
              autocomplete="off"
              aria-label={m.users_temp_password()}
              bind:value={newPassword}
            />
            <Button variant="outline" disabled={busy} onclick={() => reset(user)}>
              {m.users_set_password()}
            </Button>
          </div>
        {/if}
        {#if editable(user)}
          <div class="flex justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onclick={() => {
                resetting = resetting === user.id ? null : user.id;
                newPassword = suggestPassword();
              }}
            >
              {m.users_reset_password()}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              class="text-destructive hover:text-destructive"
              disabled={busy}
              onclick={() => (deleting = user.id)}
            >
              {m.users_delete()}
            </Button>
          </div>
        {/if}
      </li>
    {/each}
  </ul>

  <form class="border-border space-y-3 border-t pt-4" onsubmit={add}>
    <h3 class="text-sm font-semibold">{m.users_add()}</h3>
    <label class="flex flex-col gap-1.5 text-sm font-medium">
      {m.users_username()}
      <Input autocomplete="off" required bind:value={draft.username} />
    </label>
    <div class="space-y-1">
      <label class="flex flex-col gap-1.5 text-sm font-medium">
        {m.users_temp_password()}
        <Input
          autocomplete="off"
          required
          aria-describedby="temp-password-hint"
          bind:value={draft.password}
        />
      </label>
      <p id="temp-password-hint" class="text-muted-foreground text-xs">
        {m.users_temp_password_hint()}
      </p>
    </div>
    <div class="space-y-1.5">
      <label class="block text-sm font-medium" for="new-role">{m.users_role()}</label>
      {@render roleSelect(draft.role, (role) => (draft.role = role), 'new-role')}
    </div>
    {@render vehicles(draft.role, draft.vehicleIds, (ids) => (draft.vehicleIds = ids))}
    <Button type="submit" variant="outline" class="w-full" disabled={busy}>{m.users_add()}</Button>
  </form>
</div>

<DeleteConfirmation
  bind:open={() => deleting !== null, (open) => !open && (deleting = null)}
  onConfirm={() => {
    const id = deleting!;
    deleting = null;
    run(deleteUser(id));
  }}
/>
