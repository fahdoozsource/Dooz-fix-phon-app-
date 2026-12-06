import type { FaultCategory } from '../types';

export interface BrandCatalogEntry {
  brand: string;
  models: string[];
}

export const PHONE_CATALOG: BrandCatalogEntry[] = [
  {
    brand: 'Apple',
    models: [
      'iPhone 16 Pro Max',
      'iPhone 16 Pro',
      'iPhone 16',
      'iPhone 15 Pro Max',
      'iPhone 15 Pro',
      'iPhone 15',
      'iPhone 14 Pro Max',
      'iPhone 14 Pro',
      'iPhone 14',
      'iPhone 13 Pro',
      'iPhone 13',
      'iPhone 12',
      'iPhone SE (3rd Gen)',
    ],
  },
  {
    brand: 'Samsung',
    models: [
      'Galaxy S24 Ultra',
      'Galaxy S24+',
      'Galaxy S24',
      'Galaxy S23 Ultra',
      'Galaxy S23',
      'Galaxy Z Fold6',
      'Galaxy Z Flip6',
      'Galaxy A55 5G',
      'Galaxy A54 5G',
      'Galaxy S22 Ultra',
    ],
  },
  {
    brand: 'Google',
    models: [
      'Pixel 9 Pro XL',
      'Pixel 9 Pro',
      'Pixel 9',
      'Pixel 8 Pro',
      'Pixel 8a',
      'Pixel 7 Pro',
      'Pixel 7',
      'Pixel 6a',
    ],
  },
  {
    brand: 'Xiaomi',
    models: [
      '14 Ultra',
      '14 Pro',
      '13 Pro',
      '13T Pro',
      'Redmi Note 13 Pro+',
      'POCO F6 Pro',
    ],
  },
  {
    brand: 'OnePlus',
    models: [
      'OnePlus 12',
      'OnePlus 12R',
      'OnePlus 11',
      'OnePlus Open',
      'OnePlus Nord 4',
    ],
  },
  {
    brand: 'Motorola',
    models: [
      'Edge 50 Ultra',
      'Razr+ (2024)',
      'Moto G Power 5G',
      'ThinkPhone',
    ],
  },
  {
    brand: 'Sony',
    models: [
      'Xperia 1 VI',
      'Xperia 5 V',
      'Xperia 10 VI',
    ],
  },
  {
    brand: 'Other',
    models: ['Custom Model'],
  },
];

export const FAULT_CATEGORIES: {
  category: FaultCategory;
  summary: string;
  presets: string[];
}[] = [
  {
    category: 'Power & Charging',
    summary: 'Dead port, loose cable, moisture alert, zero amp draw',
    presets: [
      'Phone does not charge or cable only works at an angle',
      'Moisture detected warning stuck on USB-C port',
      'Shows charging icon but battery percentage stays flat',
    ],
  },
  {
    category: 'Battery & Thermal',
    summary: 'Rapid drain, shutdown at 30%, hot frame, swollen back',
    presets: [
      'Shuts down suddenly around 25-35% battery',
      'Fast charging throttles and back glass gets hot',
      'Battery drains overnight while screen is off',
    ],
  },
  {
    category: 'Display & Touch',
    summary: 'Black screen, ghost touch, dead touch strip, flicker',
    presets: [
      'Black screen after drop while calls and haptics still work',
      'Touchscreen has an unresponsive vertical or horizontal strip',
      'Green tint or flickering lines at low brightness',
    ],
  },
  {
    category: 'Audio & Mic',
    summary: 'Muffled calls, distorted speaker, dead voice memo',
    presets: [
      'Callers cannot hear me unless speakerphone is on',
      'Bottom loudspeaker sounds crackling or very quiet',
      'Earpiece audio drops out during calls',
    ],
  },
  {
    category: 'Camera & Sensors',
    summary: 'Blurry focus, black viewfinder, OIS rattle, Face ID',
    presets: [
      'Rear camera stays black or crashes camera app',
      'Main lens fails to focus and clicks continuously',
      'Proximity sensor fails to turn off screen on calls',
    ],
  },
  {
    category: 'Network & Connectivity',
    summary: 'No SIM, greyed Wi-Fi, weak 5G signal, Bluetooth drop',
    presets: [
      'No Service or Searching stuck with active SIM inserted',
      'Wi-Fi and Bluetooth toggle is greyed out',
      'Cellular signal drops indoors after screen repair',
    ],
  },
  {
    category: 'Boot & Firmware',
    summary: 'Bootloop on logo, recovery freeze, failed update',
    presets: [
      'Stuck in bootloop on manufacturer logo',
      'Reboots randomly every 3 minutes with kernel panic',
      'Stuck in recovery mode after OS update',
    ],
  },
];
