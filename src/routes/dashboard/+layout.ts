import type { LayoutLoad } from './$types';
import { withBase } from '$lib/utils';

/**
 * Load configs for all dashboard child routes
 */
export const load: LayoutLoad = async ({ fetch }) => {
  try {
    // On the phone only the window's fetch is answered inside the app.
    const request = __GLOVEBOX_MOBILE__ ? window.fetch : fetch;
    const response = await request(withBase('/api/config'));
    const result = await response.json();

    if (result.data && Array.isArray(result.data)) {
      const configsMap: Record<string, boolean | string> = {};
      result.data.forEach((item: { key: string; value?: string }) => {
        if (item.key.startsWith('feature')) {
          configsMap[item.key] = item.value === 'true';
        }
      });

      return {
        configs: configsMap
      };
    }
  } catch (error) {
    console.error('Failed to load configs:', error);
  }

  // Return default configs if fetch fails
  return {
    configs: {
      featureFuelLog: true,
      featureMaintenance: true,
      featurePucc: true,
      featureReminders: true,
      featureInsurance: true,
      featureOverview: true
    }
  };
};
