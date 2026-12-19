import { Bundle, CollectionPoint, ItemType, Shelter, Volunteer } from './types.js';

export function emptyNeeds(): Record<ItemType, number> {
  return {
    blanket: 0,
    razai: 0,
    jacket: 0,
    kids_jacket: 0,
    sweater: 0,
    cap_socks: 0,
  };
}

export function buildSeedData(nowMs: number): {
  collectionPoints: CollectionPoint[];
  shelters: Shelter[];
  bundles: Bundle[];
  volunteers: Volunteer[];
} {
  const minsAgo = (m: number) => new Date(nowMs - m * 60_000).toISOString();
  const hrsAgo = (h: number) => new Date(nowMs - h * 3_600_000).toISOString();

  const volunteers: Volunteer[] = [
    {
      id: 'vol-imran',
      name: 'Imran',
      threadColor: '#F2A93B',
      threadName: 'Marigold',
      vehicle: 'auto',
      groupCode: 'DELHI-NIGHT',
      deliveriesTonight: 2,
      sampleData: true,
    },
    {
      id: 'vol-meera',
      name: 'Meera',
      threadColor: '#3FA796',
      threadName: 'Teal',
      vehicle: 'cycle',
      groupCode: 'DELHI-NIGHT',
      deliveriesTonight: 3,
      sampleData: true,
    },
    {
      id: 'vol-rohan',
      name: 'Rohan',
      threadColor: '#E07A5F',
      threadName: 'Coral',
      vehicle: 'car',
      groupCode: 'DELHI-NIGHT',
      deliveriesTonight: 1,
      sampleData: true,
    },
    {
      id: 'vol-kavita',
      name: 'Kavita',
      threadColor: '#6AAED6',
      threadName: 'Sky',
      vehicle: 'auto',
      groupCode: 'DELHI-NIGHT',
      deliveriesTonight: 2,
      sampleData: true,
    },
  ];

  const collectionPoints: CollectionPoint[] = [
    {
      id: 'cp-karol',
      name: 'Verma Garage',
      area: 'Karol Bagh',
      keeperName: 'Rajesh uncle',
      kind: 'garage',
      addressNote: 'Blue shutter behind Ajmal Khan lane',
      openUntil: '11:30 PM',
      lat: 28.6515,
      lng: 77.1905,
      sampleData: true,
    },
    {
      id: 'cp-gurudwara',
      name: 'Seva Hall',
      area: 'Paharganj',
      keeperName: 'Harpreet ji',
      kind: 'gurudwara',
      addressNote: 'Side courtyard gate, ask for store room',
      openUntil: 'Midnight',
      lat: 28.6442,
      lng: 77.2138,
      sampleData: true,
    },
    {
      id: 'cp-school',
      name: 'Vidya School Gate',
      area: 'Moti Nagar',
      keeperName: 'Guard Babu',
      kind: 'school',
      addressNote: 'Gate 2 wooden bench near chowki',
      openUntil: '10:45 PM',
      lat: 28.6578,
      lng: 77.1572,
      sampleData: true,
    },
    {
      id: 'cp-nss',
      name: 'NSS Room 14',
      area: 'North Campus',
      keeperName: 'Ananya',
      kind: 'campus',
      addressNote: 'Ground floor opposite tea stall',
      openUntil: '11:00 PM',
      lat: 28.6865,
      lng: 77.2112,
      sampleData: true,
    },
    {
      id: 'cp-saket',
      name: 'Block C RWA Room',
      area: 'Saket',
      keeperName: 'Mrs. Nair',
      kind: 'rwa',
      addressNote: 'Beside park swing, doorbell twice',
      openUntil: '10:30 PM',
      lat: 28.5245,
      lng: 77.2122,
      sampleData: true,
    },
    {
      id: 'cp-lajpat',
      name: 'Katha Tailors',
      area: 'Lajpat Nagar',
      keeperName: 'Farida aunty',
      kind: 'boutique',
      addressNote: 'Corner shop next to chemist',
      openUntil: '11:15 PM',
      lat: 28.5678,
      lng: 77.2432,
      sampleData: true,
    },
  ];

  const shelters: Shelter[] = [
    {
      id: 'sh-yamuna',
      name: 'Yamuna Bazar Night Shed',
      area: 'Kashmere Gate',
      coordinatorName: 'Salim bhai',
      capacityPeople: 65,
      needs: { blanket: 18, razai: 4, jacket: 6, kids_jacket: 2, sweater: 5, cap_socks: 10 },
      deliveredTonight: { blanket: 14, razai: 2, jacket: 4, kids_jacket: 1, sweater: 3, cap_socks: 6 },
      needsVersion: 1,
      lastDeliveredAt: hrsAgo(48),
      deliveryCode: '4821',
      lat: 28.6615,
      lng: 77.2328,
      notes: 'Drafty north wall; elderly men near the door need heavy quilts first.',
      sampleData: true,
    },
    {
      id: 'sh-nizam',
      name: 'Sarai Rain Basera',
      area: 'Nizamuddin',
      coordinatorName: 'Sunita didi',
      capacityPeople: 48,
      needs: { blanket: 12, razai: 6, jacket: 4, kids_jacket: 5, sweater: 8, cap_socks: 6 },
      deliveredTonight: { blanket: 10, razai: 3, jacket: 3, kids_jacket: 2, sweater: 4, cap_socks: 5 },
      needsVersion: 1,
      lastDeliveredAt: hrsAgo(19),
      deliveryCode: '7314',
      lat: 28.5898,
      lng: 77.2512,
      notes: 'Seven families with school-age kids arrived after sunset.',
      sampleData: true,
    },
    {
      id: 'sh-aiims',
      name: 'Safdarjung Transit Hall',
      area: 'AIIMS Ring Road',
      coordinatorName: 'Deepak',
      capacityPeople: 55,
      needs: { blanket: 10, razai: 2, jacket: 7, kids_jacket: 4, sweater: 6, cap_socks: 12 },
      deliveredTonight: { blanket: 8, razai: 4, jacket: 5, kids_jacket: 1, sweater: 5, cap_socks: 4 },
      needsVersion: 1,
      lastDeliveredAt: hrsAgo(9),
      deliveryCode: '2956',
      lat: 28.5692,
      lng: 77.2065,
      notes: 'Patient attendants waiting outdoors; caps and socks go immediately.',
      sampleData: true,
    },
    {
      id: 'sh-anand',
      name: 'East Chowk Basera',
      area: 'Mayur Vihar Link',
      coordinatorName: 'Prakash ji',
      capacityPeople: 40,
      needs: { blanket: 8, razai: 3, jacket: 3, kids_jacket: 2, sweater: 4, cap_socks: 4 },
      deliveredTonight: { blanket: 6, razai: 1, jacket: 2, kids_jacket: 2, sweater: 2, cap_socks: 3 },
      needsVersion: 1,
      lastDeliveredAt: hrsAgo(31),
      deliveryCode: '6048',
      lat: 28.6095,
      lng: 77.2742,
      notes: 'Side lane tight for cars — auto or cycle easiest after 9 PM.',
      sampleData: true,
    },
    {
      id: 'sh-kalkaji',
      name: 'Depot Lane Shelter',
      area: 'Kalkaji',
      coordinatorName: 'Renu maam',
      capacityPeople: 34,
      needs: { blanket: 6, razai: 2, jacket: 2, kids_jacket: 3, sweater: 3, cap_socks: 5 },
      deliveredTonight: { blanket: 7, razai: 2, jacket: 3, kids_jacket: 2, sweater: 4, cap_socks: 6 },
      needsVersion: 1,
      lastDeliveredAt: hrsAgo(4),
      deliveryCode: '9173',
      lat: 28.5442,
      lng: 77.2565,
      notes: 'Well stocked for mattresses, just short on warm layers for kids.',
      sampleData: true,
    },
  ];

  const rawBundles: Array<{
    id: string;
    pointId: string;
    itemType: ItemType;
    qty: number;
    note: string;
    agoMin: number;
  }> = [
    // Karol Bagh (6)
    { id: 'b-101', pointId: 'cp-karol', itemType: 'blanket', qty: 6, note: 'Washed, folded in a rice sack. Smells faintly of Dettol.', agoMin: 145 },
    { id: 'b-102', pointId: 'cp-karol', itemType: 'blanket', qty: 5, note: 'Navy army-style woollen, heavy and warm.', agoMin: 95 },
    { id: 'b-103', pointId: 'cp-karol', itemType: 'razai', qty: 3, note: 'Old cotton razai, red covers, no tears.', agoMin: 210 },
    { id: 'b-104', pointId: 'cp-karol', itemType: 'jacket', qty: 4, note: 'Men’s L/XL puffers, all zips tested by uncle.', agoMin: 62 },
    { id: 'b-105', pointId: 'cp-karol', itemType: 'sweater', qty: 7, note: 'Hand-knitted mix, 2 have small mended patches.', agoMin: 40 },
    { id: 'b-106', pointId: 'cp-karol', itemType: 'cap_socks', qty: 9, note: 'Brand new woollen caps & thick socks tied in pairs.', agoMin: 28 },

    // Paharganj Gurudwara (5)
    { id: 'b-201', pointId: 'cp-gurudwara', itemType: 'blanket', qty: 8, note: 'Single-bed fleece blankets, freshly aired on roof.', agoMin: 180 },
    { id: 'b-202', pointId: 'cp-gurudwara', itemType: 'blanket', qty: 4, note: 'Thick mink blankets in a blue striped bag.', agoMin: 75 },
    { id: 'b-203', pointId: 'cp-gurudwara', itemType: 'kids_jacket', qty: 4, note: 'Ages 5–8, one yellow raincoat-lined jacket.', agoMin: 112 },
    { id: 'b-204', pointId: 'cp-gurudwara', itemType: 'sweater', qty: 5, note: 'Clean, folded neatly inside a biscuit carton.', agoMin: 53 },
    { id: 'b-205', pointId: 'cp-gurudwara', itemType: 'razai', qty: 2, note: 'Double razai, very heavy—needs two hands.', agoMin: 34 },

    // Moti Nagar School (4)
    { id: 'b-301', pointId: 'cp-school', itemType: 'blanket', qty: 5, note: 'Parents dropped off after PTM. 1 has a tiny stitch.', agoMin: 165 },
    { id: 'b-302', pointId: 'cp-school', itemType: 'kids_jacket', qty: 5, note: 'School hoodies & padded jackets, ages 6–11.', agoMin: 88 },
    { id: 'b-303', pointId: 'cp-school', itemType: 'sweater', qty: 6, note: 'Mostly navy and maroon, freshly laundered.', agoMin: 47 },
    { id: 'b-304', pointId: 'cp-school', itemType: 'cap_socks', qty: 8, note: 'Monkey caps + socks packed by Class 8 kids.', agoMin: 19 },

    // North Campus NSS (5)
    { id: 'b-401', pointId: 'cp-nss', itemType: 'blanket', qty: 7, note: 'Hostel drive leftovers, sun-dried yesterday.', agoMin: 192 },
    { id: 'b-402', pointId: 'cp-nss', itemType: 'jacket', qty: 5, note: 'Denim + quilted jackets, warm lining.', agoMin: 130 },
    { id: 'b-403', pointId: 'cp-nss', itemType: 'sweater', qty: 9, note: 'Chunky knits and sweatshirts in a canvas tote.', agoMin: 84 },
    { id: 'b-404', pointId: 'cp-nss', itemType: 'cap_socks', qty: 11, note: 'Beanies and fleece socks from campus stall.', agoMin: 42 },
    { id: 'b-405', pointId: 'cp-nss', itemType: 'blanket', qty: 3, note: 'Light wool shawls bundled together as 3.', agoMin: 25 },

    // Saket RWA (4)
    { id: 'b-501', pointId: 'cp-saket', itemType: 'blanket', qty: 6, note: 'Double-layer blankets from Flat 302 & 405.', agoMin: 155 },
    { id: 'b-502', pointId: 'cp-saket', itemType: 'razai', qty: 3, note: 'Jaipuri cotton quilts, lightweight but warm.', agoMin: 102 },
    { id: 'b-503', pointId: 'cp-saket', itemType: 'jacket', qty: 3, note: 'Women’s woollen coats, missing one bottom button.', agoMin: 66 },
    { id: 'b-504', pointId: 'cp-saket', itemType: 'kids_jacket', qty: 3, note: 'Toddler size 2–4 yrs, super soft fleece.', agoMin: 22 },

    // Lajpat Nagar Boutique (4)
    { id: 'b-601', pointId: 'cp-lajpat', itemType: 'blanket', qty: 4, note: 'Stitched from clean surplus fabric by Farida aunty.', agoMin: 138 },
    { id: 'b-602', pointId: 'cp-lajpat', itemType: 'sweater', qty: 6, note: 'Extra-warm woollens, cedar-ball scent.', agoMin: 91 },
    { id: 'b-603', pointId: 'cp-lajpat', itemType: 'jacket', qty: 4, note: 'Windbreakers with fleece inside, dark colours.', agoMin: 58 },
    { id: 'b-604', pointId: 'cp-lajpat', itemType: 'cap_socks', qty: 7, note: 'Knitted mufflers & caps tied with red thread.', agoMin: 15 },
  ];

  const bundles: Bundle[] = rawBundles.map((b) => ({
    id: b.id,
    pointId: b.pointId,
    itemType: b.itemType,
    qty: b.qty,
    note: b.note,
    status: 'AVAILABLE',
    version: 1,
    heldBy: null,
    heldAt: null,
    holdExpiresAt: null,
    claimedBy: null,
    claimedAt: null,
    claimExpiresAt: null,
    pickedUpBy: null,
    pickedUpAt: null,
    deliveredBy: null,
    deliveredAt: null,
    runId: null,
    destinationShelterId: null,
    parentId: null,
    createdAt: minsAgo(b.agoMin),
    updatedAt: minsAgo(b.agoMin),
  }));

  return { collectionPoints, shelters, bundles, volunteers };
}
