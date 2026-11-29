import { useState, useEffect, useMemo, type FormEvent } from 'react';
import Navbar from '../components/Navbar';
import FigureCard from '../components/FigureCard';
import FigureArt from '../components/FigureArt';
import type { Figure, CartItem } from '../types/shop';
import { getSession } from '../utils/session';
import { buildPath } from '../utils/buildPath';
import { CATEGORIES, categoryStyle } from '../utils/categories';

export default function HomePage() {
  const [figures, setFigures] = useState<Figure[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [cartCount, setCartCount] = useState(0);
  // Bumped after adding to the cart or listing a figure, to reload the data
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

  const userId = getSession()?.userId ?? '';

  // Local preview of the chosen PNG, released when it changes
  const previewUrl = useMemo(() => (pngFile ? URL.createObjectURL(pngFile) : ''), [pngFile]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  // The catalogue, reloaded when the search, category, or data changes
  useEffect(() => {
    // Ignore a slow response that arrives after the user has typed more
    let stale = false;
    const params = new URLSearchParams({ search, category });
    fetch(buildPath(`api/figures?${params.toString()}`))
      .then((res) => (res.ok ? res.json() : []))
      .then((data: Figure[]) => { if (!stale) setFigures(data); })
      .catch(() => { if (!stale) setFigures([]); })
      .finally(() => { if (!stale) setLoaded(true); });
    return () => { stale = true; };
  }, [search, category, refresh]);

  // The number on the navbar's cart icon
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

  const handleAddToCart = async (figureId: string) => {
    const res = await fetch(buildPath('api/cart/add'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, figureId }),
    });

    if (res.ok) {
      // Reload so the stock count (and sold-out styling) updates right away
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
    // The photo is optional: without one, the card is colored by category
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
      setFileInputKey((k) => k + 1); // clears the file input
      setUploadMsg({ ok: true, text: `“${name}” is now listed in the shop!` });
      setRefresh((n) => n + 1);
    } else {
      const err = await res.json().catch(() => ({}));
      setUploadMsg({ ok: false, text: err.error || 'Failed to list the figure.' });
    }
  };

  const formStyle = categoryStyle(newCategory);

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
            {loaded && <span className="section-head__count">{figures.length}</span>}
          </h2>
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

        {loaded && figures.length === 0 ? (
          <div className="empty-state">
            <i className="bi bi-search-heart" aria-hidden="true"></i>
            <h3>No figures found</h3>
            <p>Try a different search or category, or be the first to list one.</p>
          </div>
        ) : (
          <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-xl-4 g-4">
            {figures.map((fig) => (
              <div className="col" key={fig._id}>
                <FigureCard figure={fig} onAddToCart={handleAddToCart} />
              </div>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
