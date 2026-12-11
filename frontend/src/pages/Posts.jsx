import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import api, { errorMessage } from '../api/axios';
import PostCard from '../components/PostCard';
import { EmptyState, ErrorState, SkeletonGrid } from '../components/States';
import { useSeo } from '../utils/seo';

const PAGE_SIZE = 12;

const Posts = () => {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const tag = params.get('tag') || '';
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'newest';
  const page = Math.max(1, parseInt(params.get('page'), 10) || 1);
  const [draftQ, setDraftQ] = useState(q);
  const [posts, setPosts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useSeo({ title: tag ? `Stories tagged #${tag}` : 'All stories', description: 'Browse, search and filter every published MiniBlog story.', path: '/posts' });

  useEffect(() => { setDraftQ(q); }, [q]);

  const fetchPosts = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get('/posts', { params: { q, tag, category, sort, page, limit: PAGE_SIZE } });
      setPosts(Array.isArray(res.data) ? res.data : []);
      setTotal(Number(res.headers['x-total-count']) || res.data.length);
    } catch (err) { setError(errorMessage(err, 'Failed to load stories.')); }
    finally { setLoading(false); }
  }, [q, tag, category, sort, page]);
  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => { if (v) next.set(k, v); else next.delete(k); });
    if (!('page' in patch)) next.delete('page');
    setParams(next);
  };
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = q || tag || category;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="font-serif text-4xl font-bold tracking-tight sm:text-5xl">Stories</h1>
        <p className="mt-2 text-charcoal-500">Explore posts from the community{total > 0 ? ` — ${total} published` : ''}.</p>
      </header>

      <form className="card mb-4 flex flex-col gap-3 p-4 sm:flex-row" role="search"
        onSubmit={(e) => { e.preventDefault(); update({ q: draftQ.trim() }); }}>
        <div className="relative flex-1">
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-300" aria-hidden="true" />
          <label htmlFor="post-search" className="sr-only">Search stories</label>
          <input id="post-search" type="search" value={draftQ} onChange={(e) => setDraftQ(e.target.value)}
            placeholder="Search title, content, tag or category…" className="input !pl-11" />
        </div>
        <label className="sr-only" htmlFor="post-sort">Sort stories</label>
        <select id="post-sort" value={sort} onChange={(e) => update({ sort: e.target.value })} className="input sm:w-48">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="popular">Most viewed</option>
        </select>
        <button type="submit" className="btn-primary justify-center">Search</button>
      </form>

      {hasFilters && (
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-charcoal-500">Filters:</span>
          {q && <button type="button" className="chip" onClick={() => update({ q: '' })}>“{q}” <X size={13} aria-hidden="true" /><span className="sr-only">remove search filter</span></button>}
          {tag && <button type="button" className="chip" onClick={() => update({ tag: '' })}>#{tag} <X size={13} aria-hidden="true" /><span className="sr-only">remove tag filter</span></button>}
          {category && <button type="button" className="chip" onClick={() => update({ category: '' })}>{category} <X size={13} aria-hidden="true" /><span className="sr-only">remove category filter</span></button>}
          <Link to="/posts" className="font-semibold text-gold-800 hover:underline">Clear all</Link>
        </div>
      )}

      {loading ? <SkeletonGrid /> : error ? <ErrorState message={error} onRetry={fetchPosts} />
        : posts.length === 0 ? (
          <EmptyState title="No stories found" message={hasFilters ? 'Nothing matches those filters yet. Try a different search.' : 'No stories have been published yet.'}>
            {hasFilters
              ? <Link to="/posts" className="btn-primary">Clear filters</Link>
              : <Link to="/create-post" className="btn-primary">Write the first story</Link>}
          </EmptyState>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post) => <PostCard key={post._id} post={post} />)}
            </div>
            {pages > 1 && (
              <nav className="mt-12 flex items-center justify-center gap-3" aria-label="Pagination">
                <button type="button" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })} className="btn-secondary disabled:cursor-not-allowed disabled:opacity-40">← Previous</button>
                <span className="text-sm font-medium text-charcoal-500" aria-current="page">Page {page} of {pages}</span>
                <button type="button" disabled={page >= pages} onClick={() => update({ page: String(page + 1) })} className="btn-secondary disabled:cursor-not-allowed disabled:opacity-40">Next →</button>
              </nav>
            )}
          </>
        )}
    </div>
  );
};

export default Posts;
