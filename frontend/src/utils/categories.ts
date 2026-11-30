// One color and icon per category. Used for the filter chips, the category
// badge, and the stand-in card shown when a figure has no photo.

export interface CategoryStyle {
  label: string;
  color: string;   // main color (white text is readable on it)
  deep: string;    // darker shade for gradients
  icon: string;    // Bootstrap Icons class
}

export const CATEGORIES = ['Anime', 'Marvel', 'DC', 'Mecha', 'Video Games', 'Retro'] as const;

const STYLES: Record<string, CategoryStyle> = {
  'anime':       { label: 'Anime',       color: '#db2777', deep: '#831843', icon: 'bi-stars' },
  'marvel':      { label: 'Marvel',      color: '#dc2626', deep: '#7f1d1d', icon: 'bi-lightning-charge-fill' },
  'dc':          { label: 'DC',          color: '#2563eb', deep: '#1e3a8a', icon: 'bi-shield-fill' },
  'mecha':       { label: 'Mecha',       color: '#0d9488', deep: '#134e4a', icon: 'bi-robot' },
  'video games': { label: 'Video Games', color: '#7c3aed', deep: '#4c1d95', icon: 'bi-controller' },
  'retro':       { label: 'Retro',       color: '#b45309', deep: '#78350f', icon: 'bi-cassette-fill' },
};

const OTHER: CategoryStyle = { label: 'Other', color: '#475569', deep: '#1e293b', icon: 'bi-box-seam' };

// Case-insensitive, because some records in the database say "anime"
export function categoryStyle(category: string | null | undefined): CategoryStyle {
  const key = (category ?? '').trim().toLowerCase();
  const style = STYLES[key];
  if (style) return style;
  return key ? { ...OTHER, label: category!.trim() } : OTHER;
}
