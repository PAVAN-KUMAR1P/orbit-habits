import type { HabitColor, TimeOfDay } from '../types';

/** The light each world gives off: progress rings, heatmaps, comets. All of them carry dark text. */
export const COLOR_HEX: Record<HabitColor, string> = {
  marigold: '#f0c382',
  coral: '#ee9468',
  plum: '#b79df2',
  leaf: '#86cf8d',
  lagoon: '#82a9ff',
  teal: '#8fdde1',
  rose: '#f0aea9',
};

/** Each color is a kind of world. */
export const COLOR_NAMES: Record<HabitColor, string> = {
  marigold: 'Golden giant',
  coral: 'Red desert',
  plum: 'Violet giant',
  leaf: 'Living world',
  lagoon: 'Blue giant',
  teal: 'Ice world',
  rose: 'Pink moon',
};

export const TIME_LABELS: Record<TimeOfDay, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  anytime: 'Anytime',
};
