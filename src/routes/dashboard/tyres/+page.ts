import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent }) => {
  const { configs } = await parent();

  if (configs?.featureTyreHealth === false) {
    throw redirect(307, '/dashboard/overview');
  }

  return {};
};
