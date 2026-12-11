import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Bookmark, ChevronRight, Heart, Loader2, MessageCircle, Pencil, Share2, Trash2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import api, { errorMessage } from '../api/axios';
import PostCard from '../components/PostCard';
import { ErrorState, Loading } from '../components/States';
import { useAuth } from '../context/useAuth';
import { excerpt, formatDate, postPath, resolveImageUrl } from '../utils/format';
import { useSeo } from '../utils/seo';

const PostDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [post, setPost] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [comment, setComment] = useState('');
  const [posting, setPosting] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);

  const fetchPost = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get(`/posts/${encodeURIComponent(id)}`);
      setPost(res.data);
      if (res.data.tags?.length) {
        const rel = await api.get('/posts', { params: { tag: res.data.tags[0], limit: 4 } }).catch(() => ({ data: [] }));
        setRelated((rel.data || []).filter((p) => p._id !== res.data._id).slice(0, 3));
      } else setRelated([]);
      if (localStorage.getItem('token')) {
        const saved = await api.get('/posts/bookmarks').catch(() => ({ data: [] }));
        setBookmarked((saved.data || []).some((p) => p._id === res.data._id));
      }
    } catch (err) {
      setError(err.response?.status === 404 ? 'This story does not exist or is not published yet.' : errorMessage(err, 'Failed to load this story.'));
    } finally { setLoading(false); }
  }, [id]);
  useEffect(() => { fetchPost(); }, [fetchPost]);

  const image = post ? resolveImageUrl(post.coverImage) : null;
  const jsonLd = useMemo(() => (post ? {
    '@context': 'https://schema.org', '@type': 'Article',
    headline: post.seoTitle || post.title,
    description: post.seoDescription || excerpt(post),
    ...(image ? { image: [image] } : {}),
    author: { '@type': 'Person', name: post.author?.username || 'MiniBlog author' },
    datePublished: post.publishedAt || post.createdAt, dateModified: post.updatedAt,
    mainEntityOfPage: `${window.location.origin}${postPath(post)}`,
  } : null), [post, image]);
  useSeo({
    title: post?.seoTitle || post?.title,
    description: post ? (post.seoDescription || excerpt(post)) : undefined,
    path: post ? postPath(post) : undefined, image: image || undefined, type: 'article', jsonLd,
  });

  if (loading) return <Loading label="Loading story…" />;
  if (error || !post) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <ErrorState message={error || 'Story not found'} onRetry={fetchPost} />
        <p className="text-center"><Link to="/posts" className="font-semibold text-gold-800 hover:underline">← Browse all stories</Link></p>
      </div>
    );
  }

  const isOwner = user && (String(post.author?._id) === String(user._id) || user.role === 'admin');
  const isLiked = user && (post.likes || []).some((l) => String(l) === String(user._id));
  const paragraphs = String(post.content || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  const requireLogin = (action) => {
    toast.error(`Log in to ${action}`);
    navigate(`/login?next=${encodeURIComponent(postPath(post))}`);
  };
  const handleLike = async () => {
    if (!user) return requireLogin('like stories');
    try {
      const res = await api.put(`/posts/${post._id}/like`);
      setPost({ ...post, likes: res.data });
    } catch (err) { toast.error(errorMessage(err, 'Could not update like')); }
  };
  const handleBookmark = async () => {
    if (!user) return requireLogin('bookmark stories');
    try {
      const res = await api.post(`/posts/${post._id}/bookmark`);
      setBookmarked(res.data.bookmarked);
      toast.success(res.data.bookmarked ? 'Saved to your bookmarks' : 'Removed from bookmarks');
    } catch (err) { toast.error(errorMessage(err, 'Could not update bookmark')); }
  };
  const handleShare = async () => {
    const url = `${window.location.origin}${postPath(post)}`;
    if (navigator.share) {
      try { await navigator.share({ title: post.title, text: excerpt(post), url }); } catch { /* user cancelled */ }
    } else {
      try { await navigator.clipboard.writeText(url); toast.success('Link copied to clipboard'); }
      catch { toast.error('Could not copy the link'); }
    }
  };
  const handleDelete = async () => {
    if (!window.confirm(`Delete “${post.title}” permanently?`)) return;
    try { await api.delete(`/posts/${post._id}`); toast.success('Story deleted'); navigate('/dashboard'); }
    catch (err) { toast.error(errorMessage(err, 'Could not delete story')); }
  };
  const handleComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setPosting(true);
    try {
      const res = await api.post(`/posts/${post._id}/comment`, { text: comment.trim() });
      setPost({ ...post, comments: res.data });
      setComment('');
      toast.success('Response published');
    } catch (err) { toast.error(errorMessage(err, 'Could not publish response')); }
    finally { setPosting(false); }
  };
  const deleteComment = async (commentId) => {
    if (!window.confirm('Delete this response?')) return;
    try {
      const res = await api.delete(`/posts/${post._id}/comment/${commentId}`);
      setPost({ ...post, comments: res.data });
    } catch (err) { toast.error(errorMessage(err, 'Could not delete response')); }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mx-auto mb-8 flex max-w-3xl flex-wrap items-center gap-1 text-sm text-charcoal-500">
        <Link to="/" className="hover:text-gold-800 hover:underline">Home</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <Link to="/posts" className="hover:text-gold-800 hover:underline">Stories</Link>
        {post.category && (<><ChevronRight size={14} aria-hidden="true" />
          <Link to={`/posts?category=${encodeURIComponent(post.category)}`} className="hover:text-gold-800 hover:underline">{post.category}</Link></>)}
        <ChevronRight size={14} aria-hidden="true" />
        <span aria-current="page" className="max-w-[16rem] truncate font-medium text-charcoal-700">{post.title}</span>
      </nav>

      <article className="mx-auto max-w-3xl">
        <header>
          {post.status && post.status !== 'published' && (
            <p className="mb-4 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-amber-900">
              {post.status} — only you can see this
            </p>
          )}
          <h1 className="font-serif text-4xl font-bold leading-[1.12] tracking-tight sm:text-5xl">{post.title}</h1>
          {post.description && <p className="mt-5 text-xl leading-relaxed text-charcoal-500">{post.description}</p>}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y border-bone-300 py-5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-charcoal-900 font-bold uppercase text-gold-300" aria-hidden="true">
                {(post.author?.username || 'M').slice(0, 1)}
              </span>
              <div>
                <p className="font-semibold">{post.author?.username || 'MiniBlog author'}</p>
                <p className="text-sm text-charcoal-500">
                  <time dateTime={post.publishedAt || post.createdAt}>{formatDate(post.publishedAt || post.createdAt)}</time>
                  {' · '}{post.readTime || 1} min read · {post.views || 0} views
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={handleBookmark} aria-pressed={bookmarked} className="icon-btn" aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark this story'}>
                <Bookmark size={20} className={bookmarked ? 'fill-gold-700 text-gold-700' : ''} />
              </button>
              <button type="button" onClick={handleShare} className="icon-btn" aria-label="Share this story"><Share2 size={20} /></button>
              {isOwner && (
                <>
                  <Link to={`/posts/${post._id}/edit`} className="icon-btn" aria-label="Edit this story"><Pencil size={19} /></Link>
                  <button type="button" onClick={handleDelete} className="icon-btn !text-red-700 hover:!bg-red-50" aria-label="Delete this story"><Trash2 size={19} /></button>
                </>
              )}
            </div>
          </div>
        </header>

        {image && (
          <figure className="mt-8 overflow-hidden rounded-3xl">
            <img src={image} alt={post.title} fetchPriority="high" decoding="async" className="aspect-[16/9] w-full object-cover" />
          </figure>
        )}

        <div className="mt-10 space-y-6 text-[1.075rem] leading-[1.85] text-charcoal-700">
          {paragraphs.map((para, i) => (
            <p key={i}>{para.split('\n').map((line, j, arr) => (
              <span key={j}>{line}{j < arr.length - 1 && <br />}</span>
            ))}</p>
          ))}
        </div>

        {post.files?.length > 0 && (
          <section className="card mt-10 p-6" aria-labelledby="attachments-heading">
            <h2 id="attachments-heading" className="font-serif text-xl font-bold">Attachments</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {post.files.map((file, i) => (
                <li key={file._id || i}>
                  <a href={resolveImageUrl(file.url)} target="_blank" rel="noopener noreferrer" className="font-medium text-gold-800 hover:underline">
                    {file.filename || `Attachment ${i + 1}`}
                  </a>
                  {file.size ? <span className="text-charcoal-500"> · {Math.max(1, Math.round(file.size / 1024))} KB</span> : null}
                </li>
              ))}
            </ul>
          </section>
        )}

        {post.tags?.length > 0 && (
          <ul className="mt-10 flex flex-wrap gap-2" aria-label="Tags">
            {post.tags.map((tag) => (
              <li key={tag}><Link to={`/posts?tag=${encodeURIComponent(tag)}`} className="chip">#{tag}</Link></li>
            ))}
          </ul>
        )}

        <footer className="mt-10 flex items-center gap-6 border-y border-bone-300 py-5">
          <button type="button" onClick={handleLike} aria-pressed={Boolean(isLiked)}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 font-semibold ${isLiked ? 'text-red-700' : 'text-charcoal-500 hover:text-charcoal-900'}`}>
            <Heart size={22} className={isLiked ? 'fill-red-700' : ''} aria-hidden="true" />
            {post.likes?.length || 0}<span className="sr-only">likes</span>
          </button>
          <a href="#responses" className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 font-semibold text-charcoal-500 hover:text-charcoal-900">
            <MessageCircle size={22} aria-hidden="true" />{post.comments?.length || 0}<span className="sr-only">responses</span>
          </a>
          <button type="button" onClick={handleShare} className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 font-semibold text-charcoal-500 hover:text-charcoal-900">
            <Share2 size={20} aria-hidden="true" />Share
          </button>
        </footer>
      </article>

      <section id="responses" className="mx-auto mt-14 max-w-3xl scroll-mt-24" aria-labelledby="responses-heading">
        <h2 id="responses-heading" className="font-serif text-3xl font-bold">Responses ({post.comments?.length || 0})</h2>
        {user ? (
          <form onSubmit={handleComment} className="card mt-6 p-5">
            <label htmlFor="comment" className="label">Your response</label>
            <textarea id="comment" rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)}
              placeholder="What are your thoughts?" className="input resize-y" />
            <div className="mt-3 flex items-center justify-between">
              <span className="text-xs text-charcoal-500">{comment.length}/1000</span>
              <button type="submit" disabled={!comment.trim() || posting} className="btn-primary disabled:cursor-not-allowed disabled:opacity-50">
                {posting ? <><Loader2 size={16} className="animate-spin" /> Publishing…</> : 'Publish response'}
              </button>
            </div>
          </form>
        ) : (
          <div className="card mt-6 p-8 text-center">
            <p className="text-charcoal-500">Want to join the conversation?</p>
            <Link to={`/login?next=${encodeURIComponent(postPath(post))}`} className="btn-primary mt-4">Log in to respond</Link>
          </div>
        )}
        <ul className="mt-8 space-y-6">
          {(post.comments || []).map((c) => (
            <li key={c._id} className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-bone-200 font-bold uppercase text-charcoal-700" aria-hidden="true">
                {(c.user?.username || 'M').slice(0, 1)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-semibold">{c.user?.username || 'Reader'}</span>
                  <time className="text-sm text-charcoal-500" dateTime={c.createdAt}>{formatDate(c.createdAt)}</time>
                  {user && (String(c.user?._id) === String(user._id) || isOwner) && (
                    <button type="button" onClick={() => deleteComment(c._id)} className="text-sm font-medium text-red-700 hover:underline">Delete</button>
                  )}
                </p>
                <p className="mt-1 whitespace-pre-wrap leading-relaxed text-charcoal-700">{c.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {related.length > 0 && (
        <section className="mt-20" aria-labelledby="related-heading">
          <h2 id="related-heading" className="mb-8 font-serif text-3xl font-bold">More like this</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => <PostCard key={p._id} post={p} />)}
          </div>
        </section>
      )}
    </div>
  );
};

export default PostDetails;
