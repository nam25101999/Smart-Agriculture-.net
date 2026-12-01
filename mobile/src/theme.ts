import { useColorScheme } from 'react-native';

const light = {
  bg: '#f4f6f3', card: '#ffffff', card2: '#f3f6f2', text: '#17231a', muted: '#5d6b60', line: '#e1e7e0',
  primary: '#2e7d32', primaryInk: '#ffffff', primarySoft: '#e6f2e6',
  good: '#2e7d32', goodSoft: '#e3f3e4', warn: '#a15c00', warnSoft: '#fff1dc', bad: '#c62828', badSoft: '#fde7e7',
  info: '#1565c0', infoSoft: '#e3eefb',
};
const dark: typeof light = {
  bg: '#0f1410', card: '#171d18', card2: '#1c241d', text: '#e4ece5', muted: '#97a69a', line: '#2a332b',
  primary: '#4caf50', primaryInk: '#0b130c', primarySoft: '#1f3321',
  good: '#66bb6a', goodSoft: '#1d3320', warn: '#f0b04a', warnSoft: '#3a2c14', bad: '#ef6b6b', badSoft: '#3c1c1c',
  info: '#64a8f0', infoSoft: '#172a40',
};

export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);
