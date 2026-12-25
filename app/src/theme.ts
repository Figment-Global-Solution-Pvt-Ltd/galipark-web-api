import type { TextStyle, ViewStyle } from 'react-native';

// Road-sign identity: parking-sign blue, asphalt, signal green/amber/red,
// and one Nagpur-orange accent reserved for the scan action.
export const colors = {
  ink: '#0F1B2D',
  ink2: '#33425A',
  muted: '#66758C',
  line: '#D9E0EA',
  bg: '#F2F5F9',
  card: '#FFFFFF',

  sign: '#0A4DB3',
  signDark: '#073A88',
  signSoft: '#E3ECFB',

  orange: '#FF7A1A',
  orangeSoft: '#FFEADB',

  free: '#12A150',
  freeSoft: '#DDF5E7',
  soon: '#B87400',
  soonSoft: '#FFF1CC',
  busy: '#E5372B',
  busySoft: '#FCE3E0',
  over: '#A3161B',
  overSoft: '#F7D4D6',
  off: '#6F7C90',
  offSoft: '#E7EBF1',

  stand: '#6B4E00',
  standSoft: '#FFF3C4',

  road: '#38445A',
  roadLine: '#F6C945',
};

export const fonts = {
  regular: 'Archivo_400Regular',
  medium: 'Archivo_500Medium',
  semi: 'Archivo_600SemiBold',
  bold: 'Archivo_700Bold',
  black: 'Archivo_800ExtraBold',
};

export const radius = { chip: 10, row: 14, card: 18, hero: 28 };

// Line heights are generous so Devanagari (Hindi/Marathi) never clips.
export const type = {
  display: { fontFamily: fonts.black, fontSize: 30, lineHeight: 38, letterSpacing: -0.5, color: colors.ink } as TextStyle,
  h1: { fontFamily: fonts.black, fontSize: 24, lineHeight: 32, letterSpacing: -0.3, color: colors.ink } as TextStyle,
  h2: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 26, color: colors.ink } as TextStyle,
  h3: { fontFamily: fonts.semi, fontSize: 15, lineHeight: 22, color: colors.ink } as TextStyle,
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 23, color: colors.ink2 } as TextStyle,
  small: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, color: colors.muted } as TextStyle,
  tiny: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 16, color: colors.muted } as TextStyle,
};

export const shadow: ViewStyle = {
  shadowColor: '#0F1B2D',
  shadowOpacity: 0.12,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 6,
};
