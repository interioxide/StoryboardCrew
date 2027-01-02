/** Curated offline physical geography datasets (oceans/seas + major world rivers) for `geoMap`. */

export type GeoOceanLabel = {
  name: string;
  lon: number;
  lat: number;
  /** Minimum zoom level at which this label appears (1 = global oceans, 2.5+ = regional seas). */
  minZoom: number;
};

export type GeoRiverPath = {
  name: string;
  points: readonly [number, number][];
};

export const WORLD_OCEANS: readonly GeoOceanLabel[] = [
  { name: "PACIFIC OCEAN", lon: -145, lat: 5, minZoom: 0.6 },
  { name: "PACIFIC OCEAN", lon: 160, lat: 18, minZoom: 0.6 },
  { name: "ATLANTIC OCEAN", lon: -38, lat: 24, minZoom: 0.6 },
  { name: "SOUTH ATLANTIC", lon: -18, lat: -22, minZoom: 0.8 },
  { name: "INDIAN OCEAN", lon: 78, lat: -16, minZoom: 0.6 },
  { name: "ARCTIC OCEAN", lon: 15, lat: 78, minZoom: 0.8 },
  { name: "SOUTHERN OCEAN", lon: 20, lat: -62, minZoom: 0.8 },
  { name: "MEDITERRANEAN SEA", lon: 16, lat: 35.5, minZoom: 2.0 },
  { name: "CARIBBEAN SEA", lon: -74, lat: 15, minZoom: 2.2 },
  { name: "SOUTH CHINA SEA", lon: 114, lat: 12, minZoom: 2.2 },
  { name: "PHILIPPINE SEA", lon: 131, lat: 17, minZoom: 2.4 },
  { name: "SEA OF JAPAN", lon: 135, lat: 40, minZoom: 2.6 },
  { name: "ARABIAN SEA", lon: 64, lat: 15, minZoom: 2.0 },
  { name: "BAY OF BENGAL", lon: 88, lat: 14, minZoom: 2.2 },
  { name: "RED SEA", lon: 38.5, lat: 20, minZoom: 2.8 },
  { name: "BLACK SEA", lon: 34, lat: 43.3, minZoom: 2.8 },
  { name: "NORTH SEA", lon: 3.5, lat: 56.5, minZoom: 2.8 },
  { name: "BALTIC SEA", lon: 19.5, lat: 58, minZoom: 3.0 },
  { name: "GULF OF MEXICO", lon: -90, lat: 25, minZoom: 2.2 },
  { name: "CORAL SEA", lon: 154, lat: -18, minZoom: 2.4 },
];

export const WORLD_RIVERS: readonly GeoRiverPath[] = [
  { name: "Nile", points: [[32.6, 0.4], [31.6, 4.8], [32.5, 15.6], [32.9, 24.1], [31.2, 30.1], [30.9, 31.4]] },
  { name: "Amazon", points: [[-73.2, -3.7], [-68.0, -3.5], [-60.0, -3.1], [-54.7, -2.4], [-49.5, -0.5]] },
  { name: "Mississippi", points: [[-95.2, 47.2], [-93.2, 44.9], [-90.2, 38.6], [-90.0, 35.1], [-91.2, 30.4], [-89.2, 29.1]] },
  { name: "Danube", points: [[8.5, 48.0], [12.1, 49.0], [16.4, 48.2], [19.0, 47.5], [20.5, 44.8], [26.0, 44.0], [29.6, 45.2]] },
  { name: "Rhine", points: [[9.5, 46.8], [7.6, 47.6], [8.3, 50.0], [6.9, 50.9], [4.5, 51.9]] },
  { name: "Tigris", points: [[40.2, 37.9], [43.1, 36.3], [44.4, 33.3], [47.4, 31.0], [48.5, 30.0]] },
  { name: "Euphrates", points: [[38.8, 38.6], [38.0, 36.0], [40.1, 35.3], [44.0, 32.5], [47.4, 31.0]] },
  { name: "Yangtze", points: [[94.5, 33.5], [100.0, 27.5], [106.5, 29.6], [114.3, 30.6], [118.8, 32.1], [121.8, 31.4]] },
  { name: "Yellow", points: [[98.0, 35.0], [103.8, 36.1], [107.0, 40.5], [110.5, 34.6], [114.0, 34.9], [119.0, 37.8]] },
  { name: "Mekong", points: [[99.0, 27.0], [100.5, 20.3], [102.6, 17.9], [105.8, 15.1], [104.9, 11.6], [106.7, 9.8]] },
  { name: "Ganges", points: [[78.9, 30.9], [80.3, 26.5], [83.0, 25.3], [85.1, 25.6], [88.3, 24.8], [90.5, 22.8]] },
  { name: "Indus", points: [[78.5, 34.0], [74.5, 35.9], [71.5, 32.5], [70.5, 29.0], [68.3, 25.4], [67.5, 24.0]] },
  { name: "Congo", points: [[25.2, 0.5], [22.5, 2.0], [18.2, 0.0], [15.3, -4.3], [12.4, -6.0]] },
  { name: "Volga", points: [[32.6, 57.2], [39.9, 57.6], [44.0, 56.3], [49.1, 55.8], [44.5, 48.7], [48.0, 46.3]] },
  { name: "Thames", points: [[-2.0, 51.7], [-1.25, 51.75], [-0.6, 51.5], [-0.1, 51.5], [0.7, 51.5]] },
  { name: "Tiber", points: [[12.1, 43.8], [12.4, 42.9], [12.5, 41.9], [12.25, 41.74]] },
];
