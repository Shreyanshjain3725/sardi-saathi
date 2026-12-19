import { getStore } from '../store/factory.js';
import { SardiSaathiService } from '../domain/service.js';

/**
 * Triggered every 1 minute by EventBridge Schedule Rule.
 * Releases expired 90-second soft holds and 40-minute un-picked-up claims.
 */
export async function handler(): Promise<{ released: number; bundleIds: string[] }> {
  const service = new SardiSaathiService(getStore());
  const result = await service.sweepExpired('scheduled');
  console.log('Sardi Saathi sweep completed:', result);
  return result;
}
