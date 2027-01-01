export const COLORS = ['sun', 'tomato', 'rose', 'violet', 'cobalt', 'teal', 'leaf'] as const;
export type Color = (typeof COLORS)[number];

export const EMOJI = ['🎉', '🏝️', '💍', '🎂', '🎓', '💼', '⚽', '🎵', '🎮', '📚', '🏕️', '🍕', '🎨', '💻', '🏋️', '✈️', '🏡', '🎭', '🚀', '🧪', '🙌', '🌱', '🐶'];

export const VISIBILITIES = ['public', 'circles', 'connections'] as const;
export type Visibility = (typeof VISIBILITIES)[number];
export const VISIBILITY_LABEL: Record<Visibility, string> = {
  public: 'Anyone',
  circles: 'My circles',
  connections: 'Connections only',
};

export const MAX_MEMBERS = 500;
export const MAX_CIRCLES = 50;
export const MAX_LINKS = 15;
/** Photos one circle can hold at a time. */
export const MAX_PHOTOS = 3000;
/** Faces read in one shared photo. */
export const MAX_PHOTO_FACES = 40;
/** Faces handled in one scan request. */
export const MAX_FACES = 12;
