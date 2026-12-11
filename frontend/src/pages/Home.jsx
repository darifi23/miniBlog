import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Loader2, Mail } from 'lucide-react';
import { toast } from 'react-hot-toast';
import api, { errorMessage } from '../api/axios';
import PostCard from '../components/PostCard';
import { EmptyState, ErrorState, SkeletonGrid } from '../components/States';
import { useAuth } from '../context/useAuth';
import { excerpt, postPath, resolveImageUrl } from '../utils/format';
import { useSeo } from '../utils/seo';

const Home = () => {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [email, setEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  useSeo({ path: '/' });

  const fetchPosts = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get('/posts', { params: { limit: 7 } });
      setPosts(Array.isArray(res.data) ? res.data : []);
    } catch (err) { setError(errorMessage(err, 'Failed to load stories.')); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  const subscribe = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { toast.error('Please enter a valid email address'); return; }
    setSubscribing(true);
    try {
      const res = await api.post('/newsletter', { email: email.trim() });
      toast.success(res.data.message || 'Subscribed');
      setEmail('');
    } catch (err) { toast.error(errorMessage(err, 'Could not subscribe. Please try again.')); }
    finally { setSubscribing(false); }
  };

  const [featured, ...rest] = posts;
  const featuredImage = featured ? resolveImageUrl(featured.coverImage) : null;

  return (
    <>
      <section className="px-4 pb-14 pt-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-800">Ahlan · Welcome</p>
          <h1 className="mt-4 font-serif text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
            Stories worth<br />slowing down for.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-charcoal-500">
            MiniBlog is a curated space for thoughtful storytelling and meaningful connection — read, write, and join the conversation.
          </p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/posts" className="btn-primary !px-7 !py-3.5 text-base">Start exploring <ArrowRight size={18} /></Link>
            <Link to={user ? '/create-post' : '/register'} className="btn-secondary !px-7 !py-3.5 text-base">
              {user ? 'Write a story' : 'Create free account'}
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8" aria-labelledby="latest-heading">
        <div className="mb-8 flex items-end justify-between border-b border-bone-300 pb-4">
          <h2 id="latest-heading" className="font-serif text-3xl font-bold">Latest stories</h2>
          <Link to="/posts" className="text-sm font-semibold text-gold-800 hover:underline">View all →</Link>
        </div>
        {loading ? <SkeletonGrid /> : error ? (
          <ErrorState message={error} onRetry={fetchPosts} />
        ) : posts.length === 0 ? (
          <EmptyState title="No stories yet" message="The first story has not been published yet. Be the one to start.">
            <Link to={user ? '/create-post' : '/register'} className="btn-primary">Write the first story</Link>
          </EmptyState>
        ) : (
          <>
            <article className="card group mb-10 grid overflow-hidden lg:grid-cols-2">
              <Link to={postPath(featured)} className="block aspect-[16/10] overflow-hidden bg-bone-200 lg:aspect-auto lg:min-h-[22rem]" tabIndex={-1} aria-hidden="true">
                {featuredImage
                  ? <img src={featuredImage} alt="" fetchPriority="high" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                  : <span className="flex h-full items-center justify-center bg-gradient-to-br from-bone-200 to-gold-100 font-serif text-7xl font-bold text-gold-700/50">{(featured.title || 'M').slice(0, 1)}</span>}
              </Link>
              <div className="flex flex-col justify-center p-7 sm:p-10">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-800">Editorial highlight · {featured.category || 'Story'}</p>
                <h3 className="mt-3 font-serif text-3xl font-bold leading-tight sm:text-4xl">
                  <Link to={postPath(featured)} className="hover:text-gold-800 hover:underline">{featured.title}</Link>
                </h3>
                <p className="mt-4 leading-relaxed text-charcoal-500">{excerpt(featured, 220)}</p>
                <p className="mt-5 text-sm text-charcoal-500">
                  By <span className="font-semibold text-charcoal-700">{featured.author?.username || 'MiniBlog author'}</span> · {featured.readTime || 1} min read
                </p>
                <Link to={postPath(featured)} className="mt-6 inline-flex items-center gap-2 font-semibold text-gold-800 hover:underline">
                  Read the story <ArrowRight size={16} />
                </Link>
              </div>
            </article>
            {rest.length > 0 && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((post) => <PostCard key={post._id} post={post} />)}
              </div>
            )}
          </>
        )}
      </section>

      <section className="border-y border-bone-300 bg-bone-50 px-4 py-16 sm:px-6 lg:px-8" aria-labelledby="newsletter-heading">
        <div className="mx-auto max-w-2xl text-center">
          <Mail size={28} className="mx-auto text-gold-700" aria-hidden="true" />
          <h2 id="newsletter-heading" className="mt-4 font-serif text-4xl font-bold italic">Slow Brew</h2>
          <p className="mx-auto mt-3 max-w-lg leading-relaxed text-charcoal-500">
            A weekly pour of inspiration, creative insights, and intentional living. Leave your email and we will keep it for the Sunday letter.
          </p>
          <form onSubmit={subscribe} className="mx-auto mt-8 flex max-w-lg flex-col gap-3 sm:flex-row" noValidate>
            <label htmlFor="newsletter-email" className="sr-only">Email address</label>
            <input id="newsletter-email" type="email" autoComplete="email" required value={email}
              onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" className="input flex-1" />
            <button type="submit" disabled={subscribing} className="btn-primary justify-center">
              {subscribing ? <><Loader2 size={18} className="animate-spin" /> Subscribing…</> : 'Subscribe'}
            </button>
          </form>
        </div>
      </section>
    </>
  );
};

export default Home;
