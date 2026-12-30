/** Only the Android build does anything here; the web build drops it. */
export async function init() {
  if (__GLOVEBOX_MOBILE__) {
    const { installApi } = await import('$lib/mobile/boot');
    installApi();
  }
}
