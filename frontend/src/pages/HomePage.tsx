import { useState, useEffect, useMemo, type FormEvent } from 'react';
import Navbar from '../components/Navbar';
import FigureCard from '../components/FigureCard';
import FigureArt from '../components/FigureArt';
import type { Figure, CartItem } from '../types/shop';
import { getSession } from '../utils/session';
import { buildPath } from '../utils/buildPath';
import { CATEGORIES, categoryStyle } from '../utils/categories';

interface AdminUser {
  _id: string;
  username: string;
  email?: string;
  role?: string;
}

export default function HomePage() {
  const [figures, setFigures] = useState<Figure[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [cartCount, setCartCount] = useState(0);
  const [refresh, setRefresh] = useState(0);

  // "Sell a figure" form
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [price, setPrice] = useState('');
  const [newCategory, setNewCategory] = useState<string>('Anime');
  const [stock, setStock] = useState('1');
  const [pngFile, setPngFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [uploadMsg, setUploadMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Admin Panel state
  const session = getSession();
  const userId = session?.userId ?? '';
  const isAdmin = session?.role === 'admin' || session?.username === 'admin';
  const [showAdmin, setShowAdmin] = useState(false);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [adminMsg, setAdminMsg] = useState('');

  const previewUrl = useMemo(() => (pngFile ? URL.createObjectURL(pngFile) : ''), [pngFile]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  useEffect(() => {
    let stale = false;
    const params = new URLSearchParams({ search, category });
    fetch(buildPath(`api/figures?${params.toString()}`))
      .then((res) => (res.ok ? res.json() : []))
      .then((data: Figure[]) => { if (!stale) setFigures(data); })
      .catch(() => { if (!stale) setFigures([]); })
      .finally(() => { if (!stale) setLoaded(true); });
    return () => { stale = true; };
  }, [search, category, refresh]);

  useEffect(() => {
    if (!userId) return;
    let stale = false;
    fetch(buildPath(`api/cart/${userId}`))
      .then((res) => (res.ok ? res.json() : []))
      .then((items: CartItem[]) => {
        if (!stale) setCartCount(items.reduce((sum, item) => sum + item.quantity, 0));
      })
      .catch(() => {});
    return () => { stale = true; };
  }, [userId, refresh]);

  const loadAdminUsers = async () => {
    setAdminMsg('');
    const res = await fetch(buildPath('api/admin/users'), {
      headers: { 'x-admin-id': userId },
    });
    if (res.ok) {
      setAdminUsers(await res.json());
    } else {
      setAdminMsg('Could not load users.');
    }
  };

  useEffect(() => {
    if (isAdmin && showAdmin) loadAdminUsers();
  }, [isAdmin, showAdmin]);

  const handleDeleteFigure = async (figureId: string, figureName: string) => {
    if (!confirm(`Delete "${figureName}" from the catalog?`)) return;
    const res = await fetch(buildPath(`api/admin/figures/${figureId}`), {
      method: 'DELETE',
      headers: { 'x-admin-id': userId },
    });
    if (res.ok) {
      setRefresh((n) => n + 1);
    } else {
      alert('Failed to delete figure.');
    }
  };

  const handleDeleteUser = async (targetId: string, targetName: string) => {
    if (!confirm(`Permanently delete user "${targetName}"?`)) return;
    const res = await fetch(buildPath(`api/admin/users/${targetId}`), {
      method: 'DELETE',
      headers: { 'x-admin-id': userId },
    });
    if (res.ok) {
      setAdminMsg(`Deleted user "${targetName}".`);
      loadAdminUsers();
    } else {
      setAdminMsg('Failed to delete user.');
    }
  };

  const handleChangeUserPassword = async (targetId: string, targetName: string) => {
    const nextPw = prompt(`Enter new password for "${targetName}" (min 4 chars):`);
    if (!nextPw) return;
    const res = await fetch(buildPath(`api/admin/users/${targetId}/password`), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-admin-id': userId },
      body: JSON.stringify({ newPassword: nextPw }),
    });
    if (res.ok) {
      setAdminMsg(`Updated password for "${targetName}".`);
    } else {
      const err = await res.json().catch(() => ({}));
      setAdminMsg(err.error || 'Failed to update password.');
    }
  };

  const handleAddToCart = async (figureId: string) => {
    const res = await fetch(buildPath('api/cart/add'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, figureId }),
    });

    if (res.ok) {
      setRefresh((n) => n + 1);
    } else {
      const err = await res.json();
      alert(err.error || 'Could not add item.');
    }
  };

  const handleListFigure = async (e: FormEvent) => {
    e.preventDefault();

    const formData = new FormData();
    formData.append('name', name);
    formData.append('manufacturer', manufacturer);
    formData.append('price', price);
    formData.append('category', newCategory);
    formData.append('stock', stock);
    formData.append('userId', userId);
       if (session?.username) formData.append('sellerUsername', session.username);
    if (pngFile) formData.append('image', pngFile);

    const res = await fetch(buildPath('api/figures'), {
      method: 'POST',
      body: formData,
    });

    if (res.ok) {
      setName('');
      setManufacturer('');
      setPrice('');
      setStock('1');
      setPngFile(null);
      setFileInputKey((k) => k + 1);
      setUploadMsg({ ok: true, text: `“${name}” is now listed in the shop!` });
      setRefresh((n) => n + 1);
    } else {
      const err = await res.json().catch(() => ({}));
      setUploadMsg({ ok: false, text: err.error || 'Failed to list the figure.' });
    }
  };

  const formStyle = categoryStyle(newCategory);
     const visibleFigures = useMemo(() => figures.filter((f) => f.stock > 0), [figures]);

  return (
    <>
      <Navbar cartCount={cartCount} />

      <header className="hero">
        <div className="container">
          <p className="hero__eyebrow">The grand action figure repository</p>
          <h1 className="hero__title">Find your next <span className="text-gold">grail</span>.</h1>

          <div className="hero__search">
            <i className="bi bi-search" aria-hidden="true"></i>
            <input
              type="search"
              placeholder="Search by name or manufacturer…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search figures"
            />
          </div>

          <div className="chip-row" role="group" aria-label="Filter by category">
            <button
              type="button"
              className={`chip ${category === 'All' ? 'chip--active' : ''}`}
              style={category === 'All' ? { backgroundColor: '#f4b942', color: '#14121f' } : undefined}
              onClick={() => setCategory('All')}
              aria-pressed={category === 'All'}
            >
              <i className="bi bi-collection-fill" aria-hidden="true"></i> All
            </button>
            {CATEGORIES.map((c) => {
              const s = categoryStyle(c);
              const active = category === c;
              return (
                <button
                  key={c}
                  type="button"
                  className={`chip ${active ? 'chip--active' : ''}`}
                  style={active ? { backgroundColor: s.color } : { ['--chip-dot' as string]: s.color }}
                  onClick={() => setCategory(c)}
                  aria-pressed={active}
                >
                  <i className={`bi ${s.icon}`} aria-hidden="true"></i> {c}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="container pb-5">
        <div className="section-head">
          <h2 className="section-head__title">
            {category === 'All' ? 'All figures' : category}
            {loaded && <span className="section-head__count">{visibleFigures.length}</span>}
          </h2>
          <div className="d-flex align-items-center gap-2 flex-wrap">
               
            {isAdmin && (
              <button
                type="button"
                className={`btn ${showAdmin ? 'btn-danger' : 'btn-outline-danger'}`}
                onClick={() => setShowAdmin((v) => !v)}
              >
                <i className="bi bi-shield-lock-fill me-1" aria-hidden="true"></i>
                {showAdmin ? 'Close Admin' : 'Admin Panel'}
              </button>
            )}
            <button
              type="button"
              className={`btn ${showForm ? 'btn-outline-ink' : 'btn-ink'}`}
              onClick={() => setShowForm((v) => !v)}
              aria-expanded={showForm}
            >
              <i className={`bi ${showForm ? 'bi-x-lg' : 'bi-plus-lg'} me-1`} aria-hidden="true"></i>
              {showForm ? 'Close' : 'Sell a figure'}
            </button>
          </div>
        </div>

        {isAdmin && showAdmin && (
          <section className="card p-4 mb-4 border-danger">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h3 className="h5 mb-0">Admin — User Management ({adminUsers.length})</h3>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={loadAdminUsers}>
                Refresh
              </button>
            </div>
            {adminMsg && <div className="alert alert-info py-2 mb-3">{adminMsg}</div>}
            <div className="table-responsive">
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {adminUsers.map((u) => (
                    <tr key={u._id}>
                      <td><strong>{u.username}</strong></td>
                      <td>{u.email || '—'}</td>
                      <td><span className="badge bg-secondary">{u.role || 'user'}</span></td>
                      <td className="text-end">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary me-2"
                          onClick={() => handleChangeUserPassword(u._id, u.username)}
                        >
                          Change Password
                        </button>
                        {u._id !== userId && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => handleDeleteUser(u._id, u.username)}
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {showForm && (
          <section className="sell-panel" aria-label="List a figure for sale">
            <div className="sell-panel__preview">
              <FigureArt previewUrl={previewUrl} name={name || 'Your figure'} category={newCategory} />
              <span className="category-badge" style={{ backgroundColor: formStyle.color }}>
                <i className={`bi ${formStyle.icon}`} aria-hidden="true"></i> {formStyle.label}
              </span>
            </div>

            <form onSubmit={handleListFigure} className="sell-panel__form">
              <h3 className="sell-panel__title">List your figure</h3>
              <div className="row g-3">
                <div className="col-md-7">
                  <label className="form-label" htmlFor="fig-name">Figure name</label>
                  <input id="fig-name" type="text" className="form-control" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="col-md-5">
                  <label className="form-label" htmlFor="fig-maker">Manufacturer</label>
                  <input id="fig-maker" type="text" className="form-control" value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} required />
                </div>
                <div className="col-6 col-md-4">
                  <label className="form-label" htmlFor="fig-price">Price ($)</label>
                  <input id="fig-price" type="number" step="0.01" min="0" className="form-control" value={price} onChange={(e) => setPrice(e.target.value)} required />
                </div>
                <div className="col-6 col-md-3">
                  <label className="form-label" htmlFor="fig-stock">Quantity</label>
                  <input id="fig-stock" type="number" min="1" className="form-control" value={stock} onChange={(e) => setStock(e.target.value)} required />
                </div>
                <div className="col-md-5">
                  <label className="form-label" htmlFor="fig-cat">Category</label>
                  <select id="fig-cat" className="form-select" value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label" htmlFor="fig-photo">
                    Photo <span className="text-muted fw-normal">(optional .png)</span>
                  </label>
                  <input
                    key={fileInputKey}
                    id="fig-photo"
                    type="file"
                    accept="image/png"
                    className="form-control"
                    onChange={(e) => setPngFile(e.target.files?.[0] || null)}
                  />
                  <div className="form-text">No photo? Your figure gets a card in its category’s color instead.</div>
                </div>
              </div>

              <div className="d-flex align-items-center gap-3 mt-4">
                <button type="submit" className="btn btn-gold">
                  <i className="bi bi-tag-fill me-1" aria-hidden="true"></i>Publish listing
                </button>
                {uploadMsg && (
                  <span className={uploadMsg.ok ? 'text-success' : 'text-danger'} role="status">
                    {uploadMsg.text}
                  </span>
                )}
              </div>
            </form>
          </section>
        )}

        {loaded && visibleFigures.length === 0 ? (
          <div className="empty-state">
            <i className="bi bi-search-heart" aria-hidden="true"></i>
            <h3>No figures found</h3>
            <p>Try a different search or category, or be the first to list one.</p>
          </div>
        ) : (
          <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-xl-4 g-4">
            {visibleFigures.map((fig) => (
              <div className="col" key={fig._id}>
                <FigureCard
                  figure={fig}
                  onAddToCart={handleAddToCart}
                  isOwner={Boolean(fig.userId && fig.userId === userId)}
                     onDelete={isAdmin || (fig.userId && fig.userId === userId) ? handleDeleteFigure : undefined}
                />
              </div>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
