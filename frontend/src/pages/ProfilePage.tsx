import { useState, useEffect, type FormEvent } from 'react';
import Navbar from '../components/Navbar';
import type { Figure, CartItem } from '../types/shop';
import { getSession } from '../utils/session';
import { buildPath } from '../utils/buildPath';

interface OrderItem {
  figureId: string;
  name: string;
  price: number;
  quantity: number;
  sellerUsername?: string;
}

interface PurchaseOrder {
  _id: string;
  total: number;
  createdAt: string;
  items: OrderItem[];
}

interface SaleRecord {
  orderId: string;
  buyerUsername: string;
  createdAt: string;
  name: string;
  price: number;
  quantity: number;
}

interface PaymentCard {
  id: string;
  brand: string;
  last4: string;
  expiry: string;
  holderName: string;
}

const SUPPORT_TOPICS = [
  'Order / Shipping Issue',
  'Payment Failed',
  'Delete Account / Data',
  'Report a Listing',
  'Other',
];

export default function ProfilePage() {
  const session = getSession();
  const userId = session?.userId ?? '';
  const username = session?.username ?? 'Collector';
  const isAdmin = session?.role === 'admin' || username === 'admin';
  const initials = username.slice(0, 2).toUpperCase();

  const [cartCount, setCartCount] = useState(0);
  const [tab, setTab] = useState<'listings' | 'purchases' | 'sales'>('listings');
  const [myListings, setMyListings] = useState<Figure[]>([]);
  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);

  // Payment Methods state
  const [cards, setCards] = useState<PaymentCard[]>([]);
  const [showCardForm, setShowCardForm] = useState(false);
  const [holderName, setHolderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cardMsg, setCardMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Support Form state
  const [topic, setTopic] = useState(SUPPORT_TOPICS[0]);
  const [supportText, setSupportText] = useState('');
  const [supportMsg, setSupportMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadData = () => {
    if (!userId) return;
    fetch(buildPath('api/figures'))
      .then((r) => (r.ok ? r.json() : []))
      .then((all: Figure[]) => setMyListings(all.filter((f) => f.userId === userId)))
      .catch(() => {});

    fetch(buildPath(`api/orders/${userId}`))
      .then((r) => (r.ok ? r.json() : { purchases: [], sales: [] }))
      .then((data) => {
        setPurchases(data.purchases || []);
        setSales(data.sales || []);
      })
      .catch(() => {});

    fetch(buildPath(`api/payment-methods/${userId}`))
      .then((r) => (r.ok ? r.json() : []))
      .then((list: PaymentCard[]) => setCards(list))
      .catch(() => {});

    fetch(buildPath(`api/cart/${userId}`))
      .then((r) => (r.ok ? r.json() : []))
      .then((items: CartItem[]) => setCartCount(items.reduce((s, i) => s + i.quantity, 0)))
      .catch(() => {});
  };

  useEffect(() => {
    loadData();
  }, [userId]);

  const handleDeleteListing = async (figureId: string, figureName: string) => {
    if (!confirm(`Delete your listing "${figureName}"?`)) return;
    const res = await fetch(buildPath(`api/figures/${figureId}`), {
      method: 'DELETE',
      headers: { 'x-user-id': userId },
    });
    if (res.ok) loadData();
    else alert('Could not delete listing.');
  };

  const handleAddCard = async (e: FormEvent) => {
    e.preventDefault();
    setCardMsg(null);
    const res = await fetch(buildPath(`api/payment-methods/${userId}`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ holderName, cardNumber, expiry }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setCardMsg({ ok: true, text: 'Payment method saved.' });
      setHolderName('');
      setCardNumber('');
      setExpiry('');
      setShowCardForm(false);
      loadData();
    } else {
      setCardMsg({ ok: false, text: data.error || 'Could not save card.' });
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    const res = await fetch(buildPath(`api/payment-methods/${userId}/${cardId}`), {
      method: 'DELETE',
    });
    if (res.ok) loadData();
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    const res = await fetch(buildPath('api/change-password'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, currentPassword, newPassword }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setPwMsg({ ok: true, text: data.message || 'Password updated!' });
      setCurrentPassword('');
      setNewPassword('');
    } else {
      setPwMsg({ ok: false, text: data.error || 'Could not update password.' });
    }
  };

  const handleSupportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSupportMsg(null);
    const res = await fetch(buildPath('api/support'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, username, topic, message: supportText }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setSupportMsg({ ok: true, text: data.message || 'Support request sent!' });
      setSupportText('');
    } else {
      setSupportMsg({ ok: false, text: data.error || 'Could not send request.' });
    }
  };

  return (
    <>
      <Navbar cartCount={cartCount} />
      <main className="container py-4">
        {/* Collector Header Card */}
        <section className="card p-4 mb-4 shadow-sm">
          <div className="d-flex align-items-center gap-3 flex-wrap">
            <div
              className="d-flex align-items-center justify-content-center rounded-circle fw-bold"
              style={{ width: 64, height: 64, backgroundColor: '#f4b942', color: '#14121f', fontSize: 22 }}
            >
              {initials}
            </div>
            <div className="flex-grow-1">
              <div className="d-flex align-items-center gap-2">
                <h1 className="h4 mb-0">@{username}</h1>
                <span className={`badge ${isAdmin ? 'bg-danger' : 'bg-dark'}`}>
                  {isAdmin ? 'Admin' : 'Verified Collector'}
                </span>
              </div>
              <p className="text-muted small mb-0 mt-1">
                {myListings.length} active listings · {purchases.length} purchases · {sales.length} sales
              </p>
            </div>
          </div>
        </section>

        {/* Activity Tabs: My Listings | Purchases | Sales */}
        <section className="card p-4 mb-4 shadow-sm">
          <ul className="nav nav-tabs mb-3">
            <li className="nav-item">
              <button type="button" className={`nav-link ${tab === 'listings' ? 'active fw-bold' : ''}`} onClick={() => setTab('listings')}>
                My Listings ({myListings.length})
              </button>
            </li>
            <li className="nav-item">
              <button type="button" className={`nav-link ${tab === 'purchases' ? 'active fw-bold' : ''}`} onClick={() => setTab('purchases')}>
                Purchases ({purchases.length})
              </button>
            </li>
            <li className="nav-item">
              <button type="button" className={`nav-link ${tab === 'sales' ? 'active fw-bold' : ''}`} onClick={() => setTab('sales')}>
                Sales ({sales.length})
              </button>
            </li>
          </ul>

          {tab === 'listings' && (
            myListings.length === 0 ? (
              <p className="text-muted mb-0">You have not listed any figures yet. Click <strong>Sell a figure</strong> on the Catalogue page to post one.</p>
            ) : (
              <div className="list-group">
                {myListings.map((fig) => (
                  <div key={fig._id} className="list-group-item d-flex justify-content-between align-items-center">
                    <div>
                      <strong>{fig.name}</strong>
                      <div className="text-muted small">{fig.manufacturer} · ${fig.price.toFixed(2)} · Stock: {fig.stock}</div>
                    </div>
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteListing(fig._id, fig.name)}>
                      <i className="bi bi-trash-fill me-1"></i>Delete
                    </button>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'purchases' && (
            purchases.length === 0 ? (
              <p className="text-muted mb-0">No purchases yet. Completed checkouts will appear here.</p>
            ) : (
              <div className="list-group">
                {purchases.map((ord) => (
                  <div key={ord._id} className="list-group-item">
                    <div className="d-flex justify-content-between">
                      <strong>Order #{ord._id.slice(-6).toUpperCase()}</strong>
                      <span className="fw-bold">${ord.total.toFixed(2)}</span>
                    </div>
                    <div className="text-muted small mb-1">{new Date(ord.createdAt).toLocaleString()}</div>
                    {ord.items.map((it, idx) => (
                      <div key={idx} className="small">
                        {it.quantity}x {it.name} (${it.price.toFixed(2)}) — <em>{it.sellerUsername || 'Secret Shop Vault'}</em>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'sales' && (
            sales.length === 0 ? (
              <p className="text-muted mb-0">No sales yet. When another collector buys your listing, it will appear here.</p>
            ) : (
              <div className="list-group">
                {sales.map((sale, idx) => (
                  <div key={idx} className="list-group-item d-flex justify-content-between align-items-center">
                    <div>
                      <strong>{sale.name}</strong> (x{sale.quantity})
                      <div className="text-muted small">
                        Bought by <strong>@{sale.buyerUsername}</strong> · {new Date(sale.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <span className="badge bg-success fs-6">+${(sale.price * sale.quantity).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )
          )}
        </section>

        {/* Payment Methods */}
        <section className="card p-4 mb-4 shadow-sm">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h5 mb-0">
              <i className="bi bi-credit-card-2-front me-2" aria-hidden="true"></i>
              Payment Methods
            </h2>
            <button
              type="button"
              className="btn btn-sm btn-gold"
              onClick={() => setShowCardForm((v) => !v)}
            >
              {showCardForm ? 'Cancel' : '+ Add Payment Method'}
            </button>
          </div>

          {cardMsg && (
            <div className={`alert ${cardMsg.ok ? 'alert-success' : 'alert-danger'} py-2 mb-3`}>
              {cardMsg.text}
            </div>
          )}

          {showCardForm && (
            <form onSubmit={handleAddCard} className="border rounded p-3 mb-3 bg-light">
              <div className="row g-3">
                <div className="col-md-4">
                  <label className="form-label" htmlFor="card-holder">Name on card</label>
                  <input id="card-holder" type="text" className="form-control" placeholder="Alex Collector" value={holderName} onChange={(e) => setHolderName(e.target.value)} required />
                </div>
                <div className="col-md-5">
                  <label className="form-label" htmlFor="card-num">Card number</label>
                  <input id="card-num" type="text" className="form-control" placeholder="4242 4242 4242 4242" value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} required />
                </div>
                <div className="col-md-3">
                  <label className="form-label" htmlFor="card-exp">Expiry (MM/YY)</label>
                  <input id="card-exp" type="text" className="form-control" placeholder="12/28" value={expiry} onChange={(e) => setExpiry(e.target.value)} required />
                </div>
              </div>
              <button type="submit" className="btn btn-ink btn-sm mt-3">Save Card</button>
            </form>
          )}

          {cards.length === 0 ? (
            <p className="text-muted mb-0">No saved payment methods yet.</p>
          ) : (
            <div className="list-group">
              {cards.map((c) => (
                <div key={c.id} className="list-group-item d-flex justify-content-between align-items-center">
                  <div>
                    <strong>{c.brand} •••• {c.last4}</strong>
                    <div className="text-muted small">{c.holderName} · Expires {c.expiry}</div>
                  </div>
                  <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteCard(c.id)}>
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Account Settings & Support */}
        <div className="row g-4">
          <div className="col-md-6">
            <section className="card p-4 h-100 shadow-sm">
              <h2 className="h5 mb-3">Change Password</h2>
              <form onSubmit={handleChangePassword}>
                <div className="mb-3">
                  <label className="form-label" htmlFor="cur-pw">Current password</label>
                  <input id="cur-pw" type="password" className="form-control" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label" htmlFor="new-pw">New password</label>
                  <input id="new-pw" type="password" className="form-control" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
                </div>
                <button type="submit" className="btn btn-gold">Update Password</button>
                {pwMsg && <div className={`alert ${pwMsg.ok ? 'alert-success' : 'alert-danger'} mt-3 mb-0 py-2`}>{pwMsg.text}</div>}
              </form>
            </section>
          </div>

          <div className="col-md-6">
            <section className="card p-4 h-100 shadow-sm">
              <h2 className="h5 mb-3">Contact Support</h2>
              <form onSubmit={handleSupportSubmit}>
                <div className="mb-3">
                  <label className="form-label" htmlFor="sup-topic">Topic</label>
                  <select id="sup-topic" className="form-select" value={topic} onChange={(e) => setTopic(e.target.value)}>
                    {SUPPORT_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="mb-3">
                  <label className="form-label" htmlFor="sup-msg">Message</label>
                  <textarea id="sup-msg" rows={3} className="form-control" placeholder="Describe your issue..." value={supportText} onChange={(e) => setSupportText(e.target.value)} required />
                </div>
                <button type="submit" className="btn btn-ink">Send Support Request</button>
                {supportMsg && <div className={`alert ${supportMsg.ok ? 'alert-success' : 'alert-danger'} mt-3 mb-0 py-2`}>{supportMsg.text}</div>}
              </form>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
