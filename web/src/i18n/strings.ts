export type Lang = 'en' | 'hi';

/**
 * Simple, short English & Hindi strings for the core flows.
 * NOTE: Hindi strings marked below should be reviewed by a native speaker before public release.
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
  logDonationCta: string;
  holdBtn: string;
  holdingBtn: string;
  confirmClaimBtn: string;
  releaseBtn: string;
  pickupBtn: string;
  dropOffBtn: string;
  threadHeldFor: string;
  ledgerBalanced: string;
  available: string;
  noSignal: string;
  startRunCta: string;
  shareWhatsApp: string;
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
    logDonationCta: 'Log donation',
    holdBtn: 'Hold for 90s',
    holdingBtn: 'Holding your thread...',
    confirmClaimBtn: 'Confirm claim',
    releaseBtn: 'Release hold',
    pickupBtn: 'Confirm pickup',
    dropOffBtn: 'Complete drop-off',
    threadHeldFor: 'Thread held for you',
    ledgerBalanced: 'Ledger balanced',
    available: 'available',
    noSignal: 'Waiting for signal',
    startRunCta: 'Chalo, start a run',
    shareWhatsApp: 'Share run on WhatsApp',
  },
  // Hindi review pending
  hi: {
    appName: 'सर्दी साथी',
    tagline: 'हर कंबल को एक ठंडी रात मिले।',
    navBoard: 'बोर्ड',
    navPoints: 'संग्रह केंद्र',
    navRun: 'मेरी दौड़',
    navShelters: 'रैन बसेरे',
    navDesk: 'नाइट डेस्क',
    navLog: 'दान जोड़ें',
    navDemo: 'डेमो',
    sampleBanner: 'नमूना डेटा · दिल्ली डेमो',
    offlineBanner: 'नेटवर्क नहीं है — आपका दावा अभी पक्का नहीं हुआ है।',
    quiltTitlePrefix: 'आज रात दिल्ली में',
    patchesStitched: 'पैबंद सिले गए',
    logDonationCta: 'दान दर्ज करें',
    holdBtn: '90 सेकंड रोकें',
    holdingBtn: 'आपका धागा रोका जा रहा है...',
    confirmClaimBtn: 'दावा पक्का करें',
    releaseBtn: 'रोक हटाएं',
    pickupBtn: 'सामान उठाया',
    dropOffBtn: 'डिलीवरी पूरी करें',
    threadHeldFor: 'आपके लिए रोका गया',
    ledgerBalanced: 'हिसाब बिल्कुल सही',
    available: 'उपलब्ध',
    noSignal: 'सिग्नल का इंतज़ार',
    startRunCta: 'चलो, रन शुरू करें',
    shareWhatsApp: 'WhatsApp पर शेयर करें',
  },
};
