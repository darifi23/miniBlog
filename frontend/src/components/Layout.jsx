import { Link } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

const Layout = ({ children }) => (
  <div className="flex min-h-screen flex-col bg-bone-100 text-charcoal-900">
    <a href="#main" className="skip-link">Skip to content</a>
    <div className="flex-grow pt-16">
      <main id="main" className="mx-auto w-full">{children}</main>
    </div>
    <footer className="border-t border-bone-300 bg-bone-50">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3 lg:px-8">
        <div>
          <p className="font-serif text-2xl font-bold">MiniBlog</p>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-charcoal-500">
            A curated space for thoughtful storytelling and meaningful connection.
          </p>
        </div>
        <nav aria-label="Explore">
          <h2 className="footer-heading">Explore</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="footer-link" to="/">Home</Link></li>
            <li><Link className="footer-link" to="/posts">All stories</Link></li>
            <li><Link className="footer-link" to="/create-post">Write a story</Link></li>
          </ul>
        </nav>
        <nav aria-label="Account">
          <h2 className="footer-heading">Account</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="footer-link" to="/login">Log in</Link></li>
            <li><Link className="footer-link" to="/register">Create account</Link></li>
            <li><Link className="footer-link" to="/dashboard">Your dashboard</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-bone-200 py-4 text-center text-xs text-charcoal-500">
        © {new Date().getFullYear()} MiniBlog. Stories belong to their authors.
      </div>
    </footer>
    <Toaster position="top-center" toastOptions={{ duration: 4000 }} />
  </div>
);

export default Layout;
