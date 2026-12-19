export type Lang = 'en' | 'hi';

/**
 * Simple, short English & Hindi strings for the core flows.
 * Strings marked with `// review:` should be checked by a native speaker before public launch.
 */
export const STRINGS: Record<Lang, {
  appName: string;
  tagline: string;
  navBoard: string;
  navPoints: string;
  navRun: string;
  navShelters: string;
  navDesk: string;
  navLog: string;
  navDemo: string;
  sampleBanner: string;
  offlineBanner: string;
  quiltTitlePrefix: string;
  patchesStitched: string;
  bundlesWaiting: string;
  viewMyRun: string;
  demoDirector: string;
  shelterQuiltBlocks: string;
  logDonationCta: string;
  holdBtn: string;
  holdingBtn: string;
  confirmClaimBtn: string;
  releaseBtn: string;
  pickupBtn: string;
  dropOffBtn: string;
  threadHeldFor: string;
  ledgerBalanced: string;
  itemsAccountedFor: string;
  servedByDynamo: string;
  localMemoryStore: string;
  behindTheStitches: string;
  available: string;
  openCount: string;
  allItems: string;
  noSignal: string;
  startRunCta: string;
  shareWhatsApp: string;
  saveNeeds: string;
  needChangedTitle: string;
  oneTapReplan: string;
}> = {
  en: {
    appName: 'Sardi Saathi',
    tagline: 'Every blanket finds a cold night.',
    navBoard: 'Board',
    navPoints: 'Points',
    navRun: 'My Run',
    navShelters: 'Shelters',
    navDesk: 'Night Desk',
    navLog: 'Log',
    navDemo: 'Demo',
    sampleBanner: 'Sample data · Delhi demo',
    offlineBanner: 'No signal — your claim is NOT confirmed yet. Will retry safely.',
    quiltTitlePrefix: 'Tonight in Delhi',
    patchesStitched: 'patches stitched',
    bundlesWaiting: 'bundles waiting',
    viewMyRun: 'View my run',
    demoDirector: 'Demo Director',
    shelterQuiltBlocks: 'Shelter Quilt Blocks',
    logDonationCta: 'Log donation',
    holdBtn: 'Hold for 90s',
    holdingBtn: 'Holding your thread...',
    confirmClaimBtn: 'Confirm claim',
    releaseBtn: 'Release hold',
    pickupBtn: 'Confirm pickup',
    dropOffBtn: 'Complete drop-off',
    threadHeldFor: 'Thread held for you',
    ledgerBalanced: 'Ledger balanced',
    itemsAccountedFor: 'items accounted for',
    servedByDynamo: 'Served by DynamoDB',
    localMemoryStore: 'Local MemoryStore',
    behindTheStitches: 'Behind the stitches',
    available: 'available',
    openCount: 'open',
    allItems: 'All items',
    noSignal: 'Waiting for signal',
    startRunCta: 'Chalo, start a run',
    shareWhatsApp: 'Share run on WhatsApp',
    saveNeeds: 'Save needs',
    needChangedTitle: 'Need changed mid-route!',
    oneTapReplan: 'One-tap re-plan',
  },
  hi: {
    appName: 'सर्दी साथी',
    tagline: 'हर कंबल को एक ठंडी रात मिले।',
    navBoard: 'बोर्ड',
    navPoints: 'संग्रह केंद्र',
    navRun: 'मेरी दौड़', // review: confirm natural word vs 'मेरा रन'
    navShelters: 'रैन बसेरे',
    navDesk: 'नाइट डेस्क',
    navLog: 'दान जोड़ें',
    navDemo: 'डेमो',
    sampleBanner: 'नमूना डेटा · दिल्ली डेमो',
    offlineBanner: 'नेटवर्क नहीं है — आपका दावा अभी पक्का नहीं हुआ है।',
    quiltTitlePrefix: 'आज रात दिल्ली में',
    patchesStitched: 'पैबंद सिले गए', // review: confirm poetic fit for quilt squares
    bundlesWaiting: 'बंडल तैयार हैं',
    viewMyRun: 'मेरा रन देखें',
    demoDirector: 'डेमो डायरेक्टर',
    shelterQuiltBlocks: 'रैन बसेरा रज़ाई ब्लॉक', // review: phrasing for quilt blocks
    logDonationCta: 'दान दर्ज करें',
    holdBtn: '90 सेकंड रोकें',
    holdingBtn: 'आपका धागा रोका जा रहा है...',
    confirmClaimBtn: 'दावा पक्का करें',
    releaseBtn: 'रोक हटाएं',
    pickupBtn: 'सामान उठाया',
    dropOffBtn: 'डिलीवरी पूरी करें',
    threadHeldFor: 'आपके लिए रोका गया',
    ledgerBalanced: 'हिसाब बिल्कुल सही',
    itemsAccountedFor: 'सामान का पूरा हिसाब', // review: phrasing next to count
    servedByDynamo: 'DynamoDB पर लाइव', // review: mixed Hinglish chip
    localMemoryStore: 'लोकल MemoryStore',
    behindTheStitches: 'टांकों के पीछे (AWS)', // review: playful heading translation
    available: 'उपलब्ध',
    openCount: 'खुले हैं',
    allItems: 'सभी सामान',
    noSignal: 'सिग्नल का इंतज़ार',
    startRunCta: 'चलो, रन शुरू करें',
    shareWhatsApp: 'WhatsApp पर शेयर करें',
    saveNeeds: 'ज़रूरतें सेव करें',
    needChangedTitle: 'रास्ते में ज़रूरत बदल गई!',
    oneTapReplan: 'एक टैप में नया रूट',
  },
};
