import { error, json } from '@sveltejs/kit';
import {
  importDataSet,
  resolveImportData,
  summariseBackup,
  summariseCurrent
} from '$server/services/data-transfer.service';
import { withRouteErrorHandling } from '$server/utils/route-handler';
import type { RequestHandler } from './$types';

/** With `preview`, reads the backup and says what it would replace, without changing anything. */
export const POST: RequestHandler = async ({ request }) =>
  withRouteErrorHandling(
    'Import error:',
    async () => {
      const { data: importData, password, preview } = await request.json();
      const backup = await resolveImportData(importData, password);
      if (!backup.success) throw error(backup.status, backup.message);

      if (preview) {
        return json({
          success: true,
          data: {
            takenAt: typeof importData.timestamp === 'string' ? importData.timestamp : null,
            backup: summariseBackup(backup.data),
            current: await summariseCurrent()
          }
        });
      }

      await importDataSet(backup.data);
      return json({ success: true, message: 'Data imported successfully' });
    },
    'Failed to import data'
  );
