import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import FigureArt from '../components/FigureArt';
import { getSession } from '../utils/session';
import type { CartItem } from '../types/shop';
import { buildPath } from '../utils/buildPath';
import { categoryStyle } from '../utils/categories';

interface PaymentCard {
  id: string;
  brand: string;
  last4: string;
  expiry: string;
  holderName: string;
}

export default function CartPage() {
  const session = getSession();
  const userId = session?.userId ?? '';

  const [items, setItems] = useState<CartItem[]>([]);
  const [cards, setCards] = useState<PaymentCard[]>([]);
  const [selectedCardId, setSelectedCardId] = useState('');
  const [loading, setLoading] = useState(true);
  const [checkoutMsg, setCheckoutMsg] = useState('');
  const [checkoutErr, setCheckoutErr] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let stale = false;
    Promise.all([
      fetch(buildPath(`api/cart/${userId}`)).then((res) => (res.ok ? res.json() : [])),
      fetch(buildPath(`api/payment-methods/${userId}`)).then((res) => (res.ok ? res.json() : [])),
    ])
      .then(([cartData, cardData]: [CartItem[], PaymentCard[]]) => {
        if (!stale) {
          setItems(cartData);
          setCards(cardData);
          if (cardData.length > 0 && !selectedCardId) {
            setSelectedCardId(cardData[0].id);
          }
        }
      })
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
    setCheckoutErr('');
    if (cards.length === 0) {
      setCheckoutErr('Please add a payment method in your Profile before checking out.');
      return;
    }
    const res = await fetch(buildPath('api/cart/checkout'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, paymentMethodId: selectedCardId || cards[0].id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setCheckoutErr(data.error || 'Checkout failed.');
      return;
    }
    setCheckoutMsg(data.message || 'Purchase completed!');
    setItems([]);
  };

  const subtotal = items.reduce((sum, item) => sum + item.figure.price * item.quantity, 0);
  const merchantFee = subtotal * 0.15;
  const totalCost = subtotal + merchantFee;
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const hasPaymentMethod = cards.length > 0;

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
                <div className="summary__row"><span>Items ({totalCount})</span><span>${subtotal.toFixed(2)}</span></div>
                <div className="summary__row"><span>Merchant fee (15%)</span><span>${merchantFee.toFixed(2)}</span></div>
                <div className="summary__row"><span>Shipping</span><span className="text-success">Free</span></div>
                <div className="summary__row summary__total"><span>Total</span><span>${totalCost.toFixed(2)}</span></div>

                <div className="mt-3 pt-3 border-top">
                  <label className="form-label small fw-bold mb-1" htmlFor="cart-payment">
                    <i className="bi bi-credit-card-2-front me-1" aria-hidden="true"></i>
                    Payment method
                  </label>
                  {hasPaymentMethod ? (
                    <select
                      id="cart-payment"
                      className="form-select form-select-sm"
                      value={selectedCardId}
                      onChange={(e) => setSelectedCardId(e.target.value)}
                    >
                      {cards.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.brand} •••• {c.last4} (Exp {c.expiry})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="alert alert-warning py-2 px-3 small mb-0">
                      No payment method on file.{' '}
                      <Link to="/profile" className="alert-link">Add a card in Profile</Link> to complete your purchase.
                    </div>
                  )}
                </div>

                {checkoutErr && <div className="alert alert-danger py-2 mt-2 mb-0 small">{checkoutErr}</div>}

                <button
                  type="button"
                  className="btn btn-gold w-100 py-2 mt-3"
                  onClick={handleCheckout}
                  disabled={!hasPaymentMethod}
                >
                  <i className="bi bi-lock-fill me-1" aria-hidden="true"></i>
                  {hasPaymentMethod ? 'Complete purchase' : 'Add payment method to buy'}
                </button>
              </aside>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
