<script lang="ts">
  import * as Form from '$ui/form/index.js';
  import { Input } from '$ui/input';
  import SubmitButton from '$appui/SubmitButton.svelte';
  import { authStore } from '$stores/auth.svelte';
  import { toast } from 'svelte-sonner';
  import { superForm, defaults, setError } from 'sveltekit-superforms';
  import { zod4 } from 'sveltekit-superforms/adapters';
  import { z } from 'zod/v4';
  import * as m from '$lib/paraglide/messages';

  let processing = $state(false);

  const profileSchema = z
    .object({
      username: z.string().min(3, 'Use at least 3 characters'),
      currentPassword: z.string().optional(),
      newPassword: z.string().optional(),
      confirmPassword: z.string().optional()
    })
    .refine((data) => !data.newPassword || data.currentPassword, {
      message: 'Enter your current password to change it',
      path: ['currentPassword']
    })
    .refine((data) => !data.newPassword || data.newPassword.length >= 6, {
      message: 'Use at least 6 characters',
      path: ['newPassword']
    })
    .refine((data) => (data.newPassword ?? '') === (data.confirmPassword ?? ''), {
      message: 'Type the same new password in both boxes',
      path: ['confirmPassword']
    });

  const form = superForm(
    defaults({ username: authStore.user?.username ?? '' }, zod4(profileSchema)),
    {
      validators: zod4(profileSchema),
      SPA: true,
      // An error appearing as a field is left would move the button from under the click.
      validationMethod: 'submit-only',
      resetForm: false,
      onUpdate: async ({ form: f }) => {
        if (!f.valid) return;
        processing = true;
        const problem = await authStore.updateProfile({
          username: f.data.username,
          currentPassword: f.data.currentPassword || undefined,
          newPassword: f.data.newPassword || undefined
        });
        processing = false;
        if (problem) {
          setError(f, /password/i.test(problem) ? 'currentPassword' : 'username', problem);
          return;
        }
        f.data = { username: f.data.username };
        toast.success(m.users_saved());
      }
    }
  );

  const { form: formData, enhance } = form;
</script>

{#snippet password(
  name: 'currentPassword' | 'newPassword' | 'confirmPassword',
  label: string,
  hint?: string
)}
  <Form.Field {form} {name}>
    <Form.Control>
      {#snippet children({ props })}
        <Form.Label>{label}</Form.Label>
        <Input
          {...props}
          type="password"
          autocomplete={name === 'currentPassword' ? 'current-password' : 'new-password'}
          bind:value={$formData[name]}
        />
      {/snippet}
    </Form.Control>
    {#if hint}<Form.Description class="text-xs">{hint}</Form.Description>{/if}
    <Form.FieldErrors />
  </Form.Field>
{/snippet}

<form id="auth-profile-form" use:enhance>
  <fieldset class="space-y-4" disabled={processing}>
    <Form.Field {form} name="username">
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>{m.profile_username()}</Form.Label>
          <Input {...props} autocomplete="username" bind:value={$formData.username} />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <p class="text-muted-foreground border-t pt-4 text-sm">{m.profile_password_hint()}</p>
    {@render password('currentPassword', m.profile_current_password())}
    {@render password('newPassword', m.profile_new_password(), m.profile_new_password_desc())}
    {@render password('confirmPassword', m.profile_confirm_password())}

    <div class="flex justify-end">
      <SubmitButton {processing} class="w-full sm:w-auto">{m.profile_update_button()}</SubmitButton>
    </div>
  </fieldset>
</form>
