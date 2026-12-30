<script lang="ts">
  import { page } from '$app/state';
  import { withBase } from '$lib/utils';
  import * as m from '$lib/paraglide/messages';
</script>

<div class="brand-pages flex grow flex-col items-center justify-center gap-3 p-8 text-center">
  <img
    src={withBase('/logo.svg')}
    alt="Glovebox"
    class="h-28 w-28 -rotate-6 rounded-2xl shadow-lg"
  />
  <p class="text-primary mt-3 text-5xl font-black">{page.status}</p>
  <h1 class="text-xl font-semibold">{m.error_page_title()}</h1>
  {#if page.error?.message}
    <p class="text-muted-foreground text-sm">{page.error.message}</p>
  {/if}
  <a
    href={withBase('/dashboard')}
    class="bg-primary text-primary-foreground mt-2 rounded-lg px-4 py-2 text-sm font-semibold"
  >
    {m.error_page_home()}
  </a>
</div>
