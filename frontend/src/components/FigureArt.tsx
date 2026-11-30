import { useState } from 'react';
import { buildPath } from '../utils/buildPath';
import { categoryStyle } from '../utils/categories';

interface FigureArtProps {
  imageUrl?: string;
  // A local preview (blob: URL) shown instead of imageUrl, used by the listing form
  previewUrl?: string;
  name: string;
  category: string;
  size?: 'card' | 'thumb';
}

// A figure's photo. When there is no photo, or it fails to load, shows a
// stand-in colored by the figure's category instead of a broken image.
export default function FigureArt({ imageUrl, previewUrl, name, category, size = 'card' }: FigureArtProps) {
  const [failedSrc, setFailedSrc] = useState('');
  const style = categoryStyle(category);

  const src = previewUrl || (imageUrl ? (/^https?:\/\//i.test(imageUrl) ? imageUrl : buildPath(imageUrl)) : '');
  const showPhoto = src !== '' && src !== failedSrc;

  if (showPhoto) {
    return (
      <div
        className={`figure-art figure-art--${size}`}
        style={{ background: `radial-gradient(circle at 50% 35%, ${style.color}22, ${style.color}08 70%)` }}
      >
        <img src={src} alt={name} onError={() => setFailedSrc(src)} />
      </div>
    );
  }

  return (
    <div
      className={`figure-art figure-art--${size} figure-art--placeholder`}
      style={{ background: `linear-gradient(145deg, ${style.color}, ${style.deep})` }}
      role="img"
      aria-label={`${name}: no photo (${style.label})`}
    >
      <i className={`bi ${style.icon} figure-art__icon`} aria-hidden="true"></i>
      {size === 'card' && (
        <>
          <span className="figure-art__initials" aria-hidden="true">{initials(name)}</span>
          <span className="figure-art__caption">No photo yet</span>
        </>
      )}
    </div>
  );
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
}
