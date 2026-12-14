export const colors = {
  bg: '#F3F6F0',
  card: '#FFFFFF',
  text: '#1E2B1F',
  muted: '#5E6E5F',
  border: '#DCE4D7',
  green: '#3E8E4A',
  greenDark: '#2C6A36',
  greenSoft: '#E2F0DF',
  yellow: '#D49B1C',
  yellowSoft: '#FBF1D9',
  red: '#C4553F',
  redSoft: '#F8E3DE',
  water: '#4BA6D9',
  waterSoft: '#E1F1FA',
} as const;

export const dayColorStyle = {
  green: { label: 'Hijau', fg: colors.green, bg: colors.greenSoft },
  yellow: { label: 'Kuning', fg: colors.yellow, bg: colors.yellowSoft },
  red: { label: 'Merah', fg: colors.red, bg: colors.redSoft },
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 18 } as const;
