import { CollectionPoint, ItemType, ParsedDonationItem } from '@sardi-saathi/shared';

const ITEM_PATTERNS: Array<{ type: ItemType; regex: RegExp }> = [
  { type: 'kids_jacket', regex: /\b(?:kids?|child(?:ren)?|bacchon\s*ki)\s+(?:jackets?|coats?)\b/i },
  { type: 'cap_socks', regex: /\b(?:caps?\s*(?:and|&|\+)?\s*socks?|topi[- ]?moze|beanies?|socks?)\b/i },
  { type: 'razai', regex: /\b(?:razais?|quilts?)\b/i },
  { type: 'blanket', regex: /\b(?:blankets?|kambals?|shawls?)\b/i },
  { type: 'jacket', regex: /\b(?:jackets?|coats?|windbreakers?)\b/i },
  { type: 'sweater', regex: /\b(?:sweaters?|pullovers?|hoodies?|woollens?)\b/i },
];

/**
 * Deterministic WhatsApp-style donation message parser.
 * Example: "5 blankets and 2 kids jackets at Karol Bagh, washed, call after 6"
 */
export function parseDonationMessage(
  rawText: string,
  points: CollectionPoint[]
): ParsedDonationItem[] {
  const text = rawText.trim();
  if (!text) return [];

  // Guess collection point from area/name mentions
  const lower = text.toLowerCase();
  const matchedPoint =
    points.find(
      (p) =>
        lower.includes(p.area.toLowerCase()) ||
        lower.includes(p.name.toLowerCase())
    ) ?? null;

  // Extract a friendly note (everything after first comma or "note:")
  const commaIdx = text.indexOf(',');
  const note =
    commaIdx > -1 && commaIdx < text.length - 1
      ? text.slice(commaIdx + 1).trim()
      : 'Logged via WhatsApp message intake.';

  // Match `<qty> <item>` segments carefully so "kids jacket" doesn't double-match "jacket"
  const found: ParsedDonationItem[] = [];
  const usedRanges: Array<[number, number]> = [];

  for (const pat of ITEM_PATTERNS) {
    const qtyPattern = new RegExp(`(\\d{1,3})\\s+(?:[a-z]+\\s+){0,1}(${pat.regex.source})`, 'gi');
    let m: RegExpExecArray | null;
    while ((m = qtyPattern.exec(text)) !== null) {
      const start = m.index;
      const end = m.index + m[0].length;
      const overlaps = usedRanges.some(([s, e]) => start < e && end > s);
      if (overlaps) continue;
      const qty = Math.min(50, Math.max(1, parseInt(m[1], 10)));
      usedRanges.push([start, end]);
      found.push({
        itemType: pat.type,
        qty,
        pointId: matchedPoint?.id ?? null,
        pointNameGuess: matchedPoint ? `${matchedPoint.name} (${matchedPoint.area})` : null,
        note,
        confidence: matchedPoint ? 'high' : 'medium',
      });
    }
  }

  return found;
}
