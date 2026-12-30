import { DEFAULT_INSPECTION_NAME } from '$lib/domain/config';
import { getAppConfigByKey } from './configService';

/** What this install calls the periodic vehicle inspection: NCT, MOT, TÜV… */
export async function getInspectionName(): Promise<string> {
  try {
    return (await getAppConfigByKey('inspectionName')).data?.value || DEFAULT_INSPECTION_NAME;
  } catch {
    return DEFAULT_INSPECTION_NAME; // never set
  }
}
