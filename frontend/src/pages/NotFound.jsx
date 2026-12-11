import { Link } from 'react-router-dom';
import { useSeo } from '../utils/seo';

const NotFound = () => {
  useSeo({ title: 'Page not found' });
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <p className="font-serif text-7xl font-bold text-gold-700">404</p>
      <h1 className="mt-4 font-serif text-3xl font-bold">This page wandered off</h1>
      <p className="mx-auto mt-3 max-w-md leading-relaxed text-charcoal-500">
        The page you are looking for does not exist, or the story was moved or unpublished.
      </p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Link to="/" className="btn-primary justify-center">Go home</Link>
        <Link to="/posts" className="btn-secondary justify-center">Browse stories</Link>
      </div>
    </div>
  );
};

export default NotFound;
