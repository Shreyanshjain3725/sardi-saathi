import {
  AuditReport,
  Bundle,
  ITEM_TYPES,
  ItemType,
  LedgerByType,
} from '@sardi-saathi/shared';

export function computeAuditReport(
  bundles: Bundle[],
  loggedTotals: Record<ItemType, number>,
  nowIso: string
): AuditReport {
  const byType: LedgerByType[] = [];
  const discrepancies: string[] = [];

  for (const itemType of ITEM_TYPES) {
    let available = 0;
    let held = 0;
    let claimed = 0;
    let inTransit = 0;
    let delivered = 0;
    let voided = 0;

    for (const b of bundles) {
      if (b.itemType !== itemType) continue;
      if (b.status === 'AVAILABLE') available += b.qty;
      else if (b.status === 'HELD') held += b.qty;
      else if (b.status === 'CLAIMED') claimed += b.qty;
      else if (b.status === 'PICKED_UP') inTransit += b.qty;
      else if (b.status === 'DELIVERED') delivered += b.qty;
      else if (b.status === 'VOIDED') voided += b.qty;
    }

    const logged = loggedTotals[itemType] ?? 0;
    const accounted = available + held + claimed + inTransit + delivered + voided;
    const balanced = logged === accounted;
    if (!balanced) {
      discrepancies.push(`${itemType}: logged ${logged} vs accounted ${accounted}`);
    }

    byType.push({
      itemType,
      logged,
      available,
      held,
      claimed,
      inTransit,
      delivered,
      voided,
      accounted,
      balanced,
    });
  }

  const totalLogged = byType.reduce((s, r) => s + r.logged, 0);
  const totalAccounted = byType.reduce((s, r) => s + r.accounted, 0);
  const splitChildCount = bundles.filter((b) => Boolean(b.parentId)).length;

  return {
    generatedAt: nowIso,
    totalLogged,
    totalAccounted,
    balanced: discrepancies.length === 0 && totalLogged === totalAccounted,
    byType,
    discrepancies,
    bundleCount: bundles.length,
    splitChildCount,
  };
}
