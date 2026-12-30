export type PlateTexture = 'euro' | 'yellow' | 'red-text' | 'twin-band' | 'uk';

export interface PlateCountry {
  code: string;
  name: string;
  /** Text printed inside the registration band, as used on real plates. */
  band: string;
  texture: PlateTexture;
  /** Optional tint for the trailing band used by a few national designs. */
  rightBand?: string;
}

export const PLATE_COUNTRIES: readonly PlateCountry[] = [
  { code: 'AT', name: 'Austria', band: 'A', texture: 'euro' },
  { code: 'BE', name: 'Belgium', band: 'B', texture: 'red-text' },
  { code: 'BG', name: 'Bulgaria', band: 'BG', texture: 'euro' },
  { code: 'HR', name: 'Croatia', band: 'HR', texture: 'euro' },
  { code: 'CY', name: 'Cyprus', band: 'CY', texture: 'euro' },
  { code: 'CZ', name: 'Czechia', band: 'CZ', texture: 'euro' },
  { code: 'DK', name: 'Denmark', band: 'DK', texture: 'euro' },
  { code: 'EE', name: 'Estonia', band: 'EST', texture: 'euro' },
  { code: 'FI', name: 'Finland', band: 'FIN', texture: 'euro' },
  { code: 'FR', name: 'France', band: 'F', texture: 'twin-band' },
  { code: 'DE', name: 'Germany', band: 'D', texture: 'euro' },
  { code: 'GR', name: 'Greece', band: 'GR', texture: 'euro' },
  { code: 'HU', name: 'Hungary', band: 'H', texture: 'euro' },
  { code: 'IE', name: 'Ireland', band: 'IRL', texture: 'euro' },
  { code: 'IT', name: 'Italy', band: 'I', texture: 'twin-band' },
  { code: 'LV', name: 'Latvia', band: 'LV', texture: 'euro' },
  { code: 'LT', name: 'Lithuania', band: 'LT', texture: 'euro' },
  { code: 'LU', name: 'Luxembourg', band: 'L', texture: 'yellow' },
  { code: 'MT', name: 'Malta', band: 'M', texture: 'euro' },
  { code: 'NL', name: 'Netherlands', band: 'NL', texture: 'yellow' },
  { code: 'PL', name: 'Poland', band: 'PL', texture: 'euro' },
  { code: 'PT', name: 'Portugal', band: 'P', texture: 'twin-band', rightBand: '#f3c53d' },
  { code: 'RO', name: 'Romania', band: 'RO', texture: 'euro' },
  { code: 'SK', name: 'Slovakia', band: 'SK', texture: 'euro' },
  { code: 'SI', name: 'Slovenia', band: 'SLO', texture: 'euro' },
  { code: 'ES', name: 'Spain', band: 'E', texture: 'euro' },
  { code: 'SE', name: 'Sweden', band: 'S', texture: 'euro' },
  { code: 'GB', name: 'United Kingdom', band: 'UK', texture: 'uk' }
];

export const PLATE_COUNTRY_CODES: readonly string[] = PLATE_COUNTRIES.map(
  (country) => country.code
);

export function findPlateCountry(code?: string | null): PlateCountry | undefined {
  if (!code || code === 'none') return undefined;
  return PLATE_COUNTRIES.find((country) => country.code === code.toUpperCase());
}

export function plateCountryName(code?: string | null, fallback = 'No country styling'): string {
  return findPlateCountry(code)?.name ?? fallback;
}

export interface PlatePalette {
  background: string;
  foreground: string;
  bandBackground: string;
  bandForeground: string;
  border: string;
  /** EU-style star ring inside the leading band. */
  stars: boolean;
  rightBand: string | null;
}

const BAND_BLUE = '#1b3ea8';
const PLATE_WHITE = '#f7f8f5';
const PLATE_INK = '#10161f';

export function platePalette(country?: PlateCountry | null): PlatePalette {
  if (!country) {
    return {
      background: '#e7eaee',
      foreground: '#39404a',
      bandBackground: '#c9cfd7',
      bandForeground: '#39404a',
      border: '#aeb6c0',
      stars: false,
      rightBand: null
    };
  }

  switch (country.texture) {
    case 'yellow':
      return {
        background: '#f3c53d',
        foreground: '#14110a',
        bandBackground: BAND_BLUE,
        bandForeground: '#ffffff',
        border: '#c9a12c',
        stars: true,
        rightBand: null
      };
    case 'red-text':
      return {
        background: PLATE_WHITE,
        foreground: '#c8102e',
        bandBackground: BAND_BLUE,
        bandForeground: '#ffffff',
        border: '#c8cdd4',
        stars: true,
        rightBand: null
      };
    case 'twin-band':
      return {
        background: PLATE_WHITE,
        foreground: PLATE_INK,
        bandBackground: BAND_BLUE,
        bandForeground: '#ffffff',
        border: '#c8cdd4',
        stars: true,
        rightBand: country.rightBand ?? BAND_BLUE
      };
    case 'uk':
      return {
        background: PLATE_WHITE,
        foreground: '#0c0f14',
        bandBackground: '#012169',
        bandForeground: '#ffffff',
        border: '#c8cdd4',
        stars: false,
        rightBand: null
      };
    default:
      return {
        background: PLATE_WHITE,
        foreground: PLATE_INK,
        bandBackground: BAND_BLUE,
        bandForeground: '#ffffff',
        border: '#c8cdd4',
        stars: true,
        rightBand: null
      };
  }
}
