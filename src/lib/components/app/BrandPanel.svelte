<script lang="ts">
  import { withBase } from '$lib/utils';
  import * as m from '$lib/paraglide/messages';
</script>

<!-- The shop sign hanging on the garage wall; a short banner on phones -->
<div class="brand-wall relative flex flex-col items-center justify-center overflow-hidden">
  <div class="flex flex-col items-center px-6 pt-0 pb-8 md:pb-14">
    <span class="brand-chains flex h-6 w-24 justify-between md:h-16 md:w-28" aria-hidden="true">
      <span></span><span></span>
    </span>
    <img
      src={withBase('/logo.svg')}
      alt="Glovebox"
      class="h-28 w-28 rounded-2xl shadow-2xl md:h-44 md:w-44"
    />
    <p class="mt-4 max-w-56 text-center text-sm font-medium text-[#f3e6c4] md:mt-6">
      {m.brand_tagline()}
    </p>
  </div>
  <span class="brand-hazard absolute inset-x-0 bottom-0 h-3" aria-hidden="true"></span>
</div>

<style>
  .brand-wall {
    background:
      radial-gradient(ellipse 70% 55% at 50% 45%, rgb(255 236 190 / 0.14), transparent),
      repeating-linear-gradient(0deg, transparent 0 27px, rgb(255 255 255 / 0.045) 27px 28px),
      #17222e;
  }

  .brand-chains span {
    width: 3px;
    background: repeating-linear-gradient(#8b939c 0 7px, transparent 7px 10px);
  }

  .brand-hazard {
    background: repeating-linear-gradient(-45deg, #f2b134 0 12px, #17222e 12px 24px);
  }
</style>
