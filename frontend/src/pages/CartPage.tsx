import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import FigureArt from '../components/FigureArt';
import { getSession } from '../utils/session';
import type { CartItem } from '../types/shop';
import { buildPath } from '../utils/buildPath';
import { categoryStyle } from '../utils/categories';

export default function CartPage() {
  const session = getSession();
  const userId = session?.userId ?? '';

  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkoutMsg, setCheckoutMsg] = useState('');
  // Bumped after removing an item, to reload the cart
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let stale = false;
    fetch(buildPath(`api/cart/${userId}`))
      .then((res) => (res.ok ? res.json() : []))
      .then((data: CartItem[]) => { if (!stale) setItems(data); })
      .catch(() => {})
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [userId, refresh]);

  const handleRemove = async (figureId: string) => {
    await fetch(buildPath('api/cart/remove'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, figureId }),
    });
    setRefresh((n) => n + 1);
  };

  const handleCheckout = async () => {
    const res = await fetch(buildPath('api/cart/checkout'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
    const data = await res.json();
    setCheckoutMsg(data.message || 'Purchase completed!');
    setItems([]);
  };

  const totalCost = items.reduce((sum, item) => sum + item.figure.price * item.quantity, 0);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <>
      <Navbar cartCount={totalCount} />

      <main className="container py-4 flex-grow-1">
        <div className="section-head">
          <h1 className="section-head__title">
            Your cart
            {totalCount > 0 && <span className="section-head__count">{totalCount}</span>}
          </h1>
          <Link to="/home" className="btn btn-outline-ink btn-sm">
            <i className="bi bi-arrow-left me-1" aria-hidden="true"></i>Keep browsing
          </Link>
        </div>

        {checkoutMsg && (
          <div className="checkout-success" role="status">
            <i className="bi bi-patch-check-fill" aria-hidden="true"></i>
            <div>
              <strong>Order placed!</strong>
              <div>{checkoutMsg}</div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="text-center py-5 text-muted">Loading cart…</div>
        ) : items.length === 0 ? (
          !checkoutMsg && (
            <div className="empty-state">
              <i className="bi bi-bag" aria-hidden="true"></i>
              <h3>Your cart is empty</h3>
              <p>Every collection starts with one figure.</p>
              <Link to="/home" className="btn btn-gold">Browse figures</Link>
            </div>
          )
        ) : (
          <div className="row g-4">
            <div className="col-lg-8">
              <ul className="cart-list">
                {items.map(({ figure, quantity }) => {
                  const s = categoryStyle(figure.category);
                  return (
                    <li key={figure._id} className="cart-line">
                      <div className="cart-line__thumb">
                        <FigureArt imageUrl={figure.imageUrl} name={figure.name} category={figure.category} size="thumb" />
                      </div>
                      <div className="cart-line__info">
                        <h2 className="cart-line__name">{figure.name}</h2>
                        <div className="cart-line__meta">
                          <span className="dot" style={{ backgroundColor: s.color }} aria-hidden="true"></span>
                          {s.label} · {figure.manufacturer || 'Unknown maker'} · Qty {quantity}
                        </div>
                      </div>
                      <span className="cart-line__price">${(figure.price * quantity).toFixed(2)}</span>
                      <button
                        type="button"
                        className="btn btn-icon"
                        onClick={() => handleRemove(figure._id)}
                        aria-label={`Remove ${figure.name}`}
                        title="Remove"
                      >
                        <i className="bi bi-trash3" aria-hidden="true"></i>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="col-lg-4">
              <aside className="summary">
                <h2 className="summary__title">Order summary</h2>
                <div className="summary__row"><span>Items</span><span>{totalCount}</span></div>
                <div className="summary__row"><span>Shipping</span><span className="text-success">Free</span></div>
                <div className="summary__row summary__total"><span>Total</span><span>${totalCost.toFixed(2)}</span></div>
                <button type="button" className="btn btn-gold w-100 py-2 mt-3" onClick={handleCheckout}>
                  <i className="bi bi-lock-fill me-1" aria-hidden="true"></i>Complete purchase
                </button>
              </aside>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
