import type { Figure } from '../types/shop';
import { categoryStyle } from '../utils/categories';
import FigureArt from './FigureArt';

interface FigureCardProps {
  figure: Figure;
  onAddToCart: (figureId: string) => void;
}

export default function FigureCard({ figure, onAddToCart }: FigureCardProps) {
  const isAvailable = figure.stock > 0;
  const style = categoryStyle(figure.category);
  const lowStock = isAvailable && figure.stock <= 2;

  return (
    <article className={`figure-card ${isAvailable ? '' : 'figure-card--sold-out'}`}>
      <div className="figure-card__media">
        <FigureArt imageUrl={figure.imageUrl} name={figure.name} category={figure.category} />

        <span className="category-badge" style={{ backgroundColor: style.color }}>
          <i className={`bi ${style.icon}`} aria-hidden="true"></i> {style.label}
        </span>

        {!isAvailable && <span className="sold-out-ribbon">Sold out</span>}
        {lowStock && <span className="stock-pill">Only {figure.stock} left</span>}
      </div>

      <div className="figure-card__body">
        <p className="figure-card__maker">{figure.manufacturer || 'Unknown maker'}</p>
        <h3 className="figure-card__name">{figure.name}</h3>

        <div className="figure-card__footer">
          <span className="price">${figure.price.toFixed(2)}</span>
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
    </article>
  );
}
