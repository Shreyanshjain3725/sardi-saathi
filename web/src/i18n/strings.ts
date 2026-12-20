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
  navMore: string;
  sampleBanner: string;
  demoModePill: string;
  demoModeTooltip: string;
  offlineBanner: string;
  quiltTitlePrefix: string;
  homeExplain: string;
  roleVolunteer: string;
  roleShelter: string;
  roleDonor: string;
  patchesStitched: string;
  bundlesWaiting: string;
  viewMyRun: string;
  demoDirectorJudges: string;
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
    navMore: 'More',
    sampleBanner: 'Sample data · Delhi demo',
    demoModePill: 'Demo mode',
    demoModeTooltip: 'Sample data. Demo tools are on for judges.',
    offlineBanner: 'No signal — your claim is NOT confirmed yet. Will retry safely.',
    quiltTitlePrefix: 'Tonight in Delhi',
    homeExplain: 'Donated blankets wait at collection points. Volunteers carry them to shelters that are short tonight.',
    roleVolunteer: "I'm a volunteer",
    roleShelter: 'I run a shelter',
    roleDonor: 'I have donations',
    patchesStitched: 'patches stitched',
    bundlesWaiting: 'bundles waiting',
    viewMyRun: 'View my run',
    demoDirectorJudges: 'Demo Director (for judges)',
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
    navMore: 'और देखें',
    sampleBanner: 'नमूना डेटा · दिल्ली डेमो',
    demoModePill: 'डेमो मोड',
    demoModeTooltip: 'Sample data. Demo tools are on for judges.',
    offlineBanner: 'नेटवर्क नहीं है — आपका दावा अभी पक्का नहीं हुआ है।',
    quiltTitlePrefix: 'आज रात दिल्ली में',
    homeExplain: 'दान किए गए कंबल संग्रह केंद्रों पर रखे हैं। स्वयंसेवक उन्हें ज़रूरतमंद रैन बसेरों तक पहुँचाते हैं।', // review: concise home intro
    roleVolunteer: 'मैं स्वयंसेवक हूँ',
    roleShelter: 'मैं रैन बसेरा चलाता हूँ',
    roleDonor: 'मेरे पास दान है',
    patchesStitched: 'पैबंद सिले गए', // review: confirm poetic fit for quilt squares
    bundlesWaiting: 'बंडल तैयार हैं',
    viewMyRun: 'मेरा रन देखें',
    demoDirectorJudges: 'डेमो डायरेक्टर (जजों के लिए)',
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
