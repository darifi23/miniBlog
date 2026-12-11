import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, Menu, PenSquare, Search, X } from 'lucide-react';
import { useAuth } from '../context/useAuth';

const linkClass = ({ isActive }) =>
  `rounded-full px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-bone-200 text-charcoal-900' : 'text-charcoal-700 hover:bg-bone-200 hover:text-charcoal-900'}`;

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleLogout = () => { logout(); navigate('/'); };

  return (
    <header className={`fixed inset-x-0 top-0 z-50 border-b transition-colors ${scrolled || open ? 'border-bone-300 bg-bone-50/95 shadow-sm backdrop-blur' : 'border-transparent bg-bone-100/80 backdrop-blur'}`}>
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5" aria-label="MiniBlog home">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-charcoal-900 font-serif text-base font-bold text-gold-300">MB</span>
          <span className="font-serif text-2xl font-bold tracking-tight">MiniBlog</span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={linkClass}>Home</NavLink>
          <NavLink to="/posts" className={linkClass}>Stories</NavLink>
          <Link to="/posts" className="icon-btn" aria-label="Search stories"><Search size={19} /></Link>
          {user ? (
            <>
              <NavLink to="/create-post" className={linkClass}><span className="inline-flex items-center gap-1.5"><PenSquare size={16} />Write</span></NavLink>
              <NavLink to="/dashboard" className={linkClass}><span className="inline-flex items-center gap-1.5"><LayoutDashboard size={16} />Dashboard</span></NavLink>
              <span className="ml-2 hidden text-sm text-charcoal-500 lg:inline">@{user.username}</span>
              <button type="button" onClick={handleLogout} className="icon-btn" aria-label="Log out"><LogOut size={19} /></button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={linkClass}>Log in</NavLink>
              <Link to="/register" className="btn-primary ml-2 !px-5 !py-2.5">Get started</Link>
            </>
          )}
        </div>

        <button type="button" className="icon-btn md:hidden" aria-expanded={open} aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((v) => !v)}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      {open && (
        <div id="mobile-menu" onClick={() => setOpen(false)} className="border-t border-bone-200 px-4 py-3 md:hidden">
          <ul className="space-y-1">
            <li><NavLink to="/" end className={`${linkClass({ isActive: location.pathname === '/' })} block`}>Home</NavLink></li>
            <li><NavLink to="/posts" className={`${linkClass({ isActive: location.pathname.startsWith('/posts') })} block`}>Stories</NavLink></li>
            {user ? (
              <>
                <li><NavLink to="/create-post" className={`${linkClass({ isActive: location.pathname === '/create-post' })} block`}>Write a story</NavLink></li>
                <li><NavLink to="/dashboard" className={`${linkClass({ isActive: location.pathname === '/dashboard' })} block`}>Dashboard (@{user.username})</NavLink></li>
                <li><button type="button" onClick={handleLogout} className="block w-full rounded-full px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50">Log out</button></li>
              </>
            ) : (
              <>
                <li><NavLink to="/login" className={`${linkClass({ isActive: location.pathname === '/login' })} block`}>Log in</NavLink></li>
                <li><Link to="/register" className="btn-primary mt-2 w-full">Get started</Link></li>
              </>
            )}
          </ul>
        </div>
      )}
    </header>
  );
};

export default Navbar;
