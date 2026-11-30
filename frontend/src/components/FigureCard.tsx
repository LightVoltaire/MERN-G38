import type { Figure } from '../types/shop';
import { categoryStyle } from '../utils/categories';
import FigureArt from './FigureArt';

interface FigureCardProps {
  figure: Figure;
  onAddToCart: (figureId: string) => void;
  onDelete?: (figureId: string, figureName: string) => void;
  isOwner?: boolean;
}

export default function FigureCard({ figure, onAddToCart, onDelete, isOwner }: FigureCardProps) {
  const isAvailable = figure.stock > 0;
  const style = categoryStyle(figure.category);
  const lowStock = isAvailable && figure.stock <= 2;
  const sellerLabel = figure.sellerUsername ? `@${figure.sellerUsername}` : 'Secret Shop Vault';

  return (
    <article className={`figure-card ${isAvailable ? '' : 'figure-card--sold-out'}`}>
      <div className="figure-card__media">
        <FigureArt imageUrl={figure.imageUrl} name={figure.name} category={figure.category} />

        <span className="category-badge" style={{ backgroundColor: style.color }}>
          <i className={`bi ${style.icon}`} aria-hidden="true"></i> {style.label}
        </span>

        {!isAvailable && <span className="sold-out-ribbon">Sold out</span>}
        {lowStock && <span className="stock-pill">{figure.userId && figure.stock === 1 ? '1-of-1 Listing' : `Only ${figure.stock} left`}</span>}
      </div>

      <div className="figure-card__body">
        <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
          <p className="figure-card__maker mb-0">{figure.manufacturer || 'Unknown maker'}</p>
          {isOwner && <span className="badge bg-warning text-dark">Your Listing</span>}
        </div>
        <h3 className="figure-card__name">{figure.name}</h3>
        <p className="text-muted small mb-2">
          <i className="bi bi-shop me-1" aria-hidden="true"></i>
          Sold by <strong>{sellerLabel}</strong>
        </p>

        <div className="figure-card__footer">
          <span className="price">${figure.price.toFixed(2)}</span>
          <div className="d-flex gap-1">
            {onDelete && (
              <button
                type="button"
                className="btn btn-outline-danger btn-sm"
                onClick={() => onDelete(figure._id, figure.name)}
                aria-label={`Delete ${figure.name}`}
                title={isOwner ? 'Delete your listing' : 'Admin: Delete figure'}
              >
                <i className="bi bi-trash-fill"></i>
              </button>
            )}
            <button
              type="button"
              className="btn btn-gold btn-sm"
              disabled={!isAvailable}
              onClick={() => onAddToCart(figure._id)}
              aria-label={isAvailable ? `Add ${figure.name} to cart` : `${figure.name} is sold out`}
            >
              {isAvailable ? <><i className="bi bi-bag-plus-fill me-1"></i>Add</> : 'Sold out'}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
