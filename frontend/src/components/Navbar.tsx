import { Link, NavLink, useNavigate } from 'react-router-dom';
import { clearSession, getSession } from '../utils/session';

interface NavbarProps {
  cartCount: number;
}

export default function Navbar({ cartCount }: NavbarProps) {
  const navigate = useNavigate();
  const username = getSession()?.username || 'Collector';

  const handleLogout = () => {
    clearSession();
    navigate('/');
  };

  return (
    <nav className="shop-nav">
      <div className="container d-flex align-items-center justify-content-between gap-3">
        <Link className="brand" to="/home">
          <i className="bi bi-box2-heart-fill brand__icon" aria-hidden="true"></i>
          Secret Shop
        </Link>

        <div className="d-flex align-items-center gap-2">
          <NavLink className="shop-nav__link" to="/home" end>
            <i className="bi bi-grid-3x3-gap-fill" aria-hidden="true"></i>
            <span className="d-none d-sm-inline ms-1">Catalogue</span>
          </NavLink>
          <NavLink className="shop-nav__link" to="/cart" aria-label={`Cart, ${cartCount} items`}>
            <i className="bi bi-bag-fill" aria-hidden="true"></i>
            <span className="d-none d-sm-inline ms-1">Cart</span>
            {cartCount > 0 && <span className="cart-count">{cartCount}</span>}
          </NavLink>
          <NavLink className="shop-nav__link" to="/profile">
            <i className="bi bi-person-circle" aria-hidden="true"></i>
            <span className="d-none d-sm-inline ms-1">{username}</span>
          </NavLink>
          <button type="button" className="shop-nav__link" onClick={handleLogout} aria-label="Log out" title="Log out">
            <i className="bi bi-box-arrow-right" aria-hidden="true"></i>
          </button>
        </div>
      </div>
    </nav>
  );
}
