export interface CityConfig {
  id: string;
  name: string;
  nameHindi: string;
  regionLabel: string;
  defaultTonightLowC: number;
  centerLat: number;
  centerLng: number;
  bounds: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  };
  sampleDisclaimer: string;
}

/**
 * Single place to swap the sample city.
 * All coordinates below are fictional cluster positions for Delhi neighbourhoods.
 */
export const CITY_CONFIG: CityConfig = {
  id: 'delhi',
  name: 'Delhi',
  nameHindi: 'दिल्ली',
  regionLabel: 'Central & South Delhi',
  defaultTonightLowC: 6,
  centerLat: 28.595,
  centerLng: 77.215,
  bounds: {
    minLat: 28.515,
    maxLat: 28.695,
    minLng: 77.145,
    maxLng: 77.285,
  },
  sampleDisclaimer: 'Sample data — fictional points, shelters, and quantities for Winter Hacks demo.',
};
