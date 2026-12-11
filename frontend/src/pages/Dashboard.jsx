import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Eye, Heart, MessageCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import api, { errorMessage } from '../api/axios';
import PostCard from '../components/PostCard';
import { EmptyState, ErrorState, Loading } from '../components/States';
import { useAuth } from '../context/useAuth';
import { formatDate, postPath } from '../utils/format';
import { useSeo } from '../utils/seo';

const Dashboard = () => {
  const { user, setUser } = useAuth();
  const [posts, setPosts] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [users, setUsers] = useState([]);
  const [tab, setTab] = useState('stories');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [username, setUsername] = useState(user?.username || '');
  const [savingProfile, setSavingProfile] = useState(false);
  useSeo({ title: 'Your dashboard', path: '/dashboard' });

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [mine, saved] = await Promise.all([api.get('/posts/mine'), api.get('/posts/bookmarks')]);
      setPosts(mine.data || []);
      setBookmarks(saved.data || []);
      if (user?.role === 'admin') {
        const res = await api.get('/auth/users').catch(() => ({ data: [] }));
        setUsers(res.data || []);
      }
    } catch (err) { setError(errorMessage(err, 'Failed to load your dashboard.')); }
    finally { setLoading(false); }
  }, [user?.role]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setUsername(user?.username || ''); }, [user?.username]);

  const stats = useMemo(() => ({
    published: posts.filter((p) => !p.status || p.status === 'published').length,
    drafts: posts.filter((p) => p.status === 'draft' || p.status === 'scheduled').length,
    views: posts.reduce((sum, p) => sum + (p.views || 0), 0),
    likes: posts.reduce((sum, p) => sum + (p.likes?.length || 0), 0),
    comments: posts.reduce((sum, p) => sum + (p.comments?.length || 0), 0),
  }), [posts]);

  const handleDelete = async (post) => {
    if (!window.confirm(`Delete “${post.title}” permanently?`)) return;
    try {
      await api.delete(`/posts/${post._id}`);
      setPosts((prev) => prev.filter((p) => p._id !== post._id));
      toast.success('Story deleted');
    } catch (err) { toast.error(errorMessage(err, 'Could not delete story')); }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.patch('/auth/me', { username: username.trim().toLowerCase() });
      setUser(res.data);
      toast.success('Profile updated');
    } catch (err) { toast.error(errorMessage(err, 'Could not update profile')); }
    finally { setSavingProfile(false); }
  };

  const changeRole = async (target, role) => {
    try {
      const res = await api.patch(`/auth/users/${target._id}/role`, { role });
      setUsers((prev) => prev.map((u) => (u._id === target._id ? res.data : u)));
      toast.success(`${target.username} is now ${role}`);
    } catch (err) { toast.error(errorMessage(err, 'Could not change role')); }
  };

  if (loading) return <Loading label="Loading your dashboard…" />;
  if (error) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorState message={error} onRetry={load} /></div>;

  const tabs = [
    ['stories', `My stories (${posts.length})`],
    ['bookmarks', `Bookmarks (${bookmarks.length})`],
    ['profile', 'Profile'],
    ...(user?.role === 'admin' ? [['admin', `Admin · Users (${users.length})`]] : []),
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl font-bold tracking-tight">Your dashboard</h1>
          <p className="mt-2 text-charcoal-500">Welcome back, @{user?.username}. Manage your stories and see how they perform.</p>
        </div>
        <Link to="/create-post" className="btn-primary"><Plus size={18} /> Write a story</Link>
      </header>

      <dl className="mb-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {[
          ['Published', stats.published], ['Drafts & scheduled', stats.drafts],
          ['Total views', stats.views], ['Likes', stats.likes], ['Responses', stats.comments],
        ].map(([label, value]) => (
          <div key={label} className="card p-5">
            <dt className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">{label}</dt>
            <dd className="mt-1 font-serif text-3xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mb-8 flex flex-wrap gap-2 border-b border-bone-300 pb-3" role="tablist" aria-label="Dashboard sections">
        {tabs.map(([value, label]) => (
          <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
            className={`rounded-full px-4 py-2.5 text-sm font-medium ${tab === value ? 'bg-charcoal-900 text-white' : 'bg-bone-50 text-charcoal-700 hover:bg-bone-200'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'stories' && (posts.length === 0 ? (
        <EmptyState title="No stories yet" message="You have not published or drafted anything yet. Your first story starts here.">
          <Link to="/create-post" className="btn-primary">Write your first story</Link>
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {posts.map((post) => (
            <li key={post._id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2">
                  <Link to={postPath(post)} className="truncate font-serif text-xl font-bold hover:text-gold-800 hover:underline">{post.title}</Link>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${!post.status || post.status === 'published' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
                    {post.status || 'published'}
                  </span>
                </p>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-charcoal-500">
                  <span>{formatDate(post.createdAt)}</span>
                  <span className="inline-flex items-center gap-1"><Eye size={14} />{post.views || 0}</span>
                  <span className="inline-flex items-center gap-1"><Heart size={14} />{post.likes?.length || 0}</span>
                  <span className="inline-flex items-center gap-1"><MessageCircle size={14} />{post.comments?.length || 0}</span>
                  {post.status === 'scheduled' && post.scheduledAt && <span>Goes live {formatDate(post.scheduledAt)}</span>}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Link to={`/posts/${post._id}/edit`} className="btn-secondary !px-4 !py-2"><Pencil size={15} /> Edit</Link>
                <button type="button" onClick={() => handleDelete(post)} className="btn-secondary !px-4 !py-2 !text-red-700 hover:!bg-red-50">
                  <Trash2 size={15} /> Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      ))}

      {tab === 'bookmarks' && (bookmarks.length === 0 ? (
        <EmptyState title="No bookmarks yet" message="Tap the bookmark icon on any story to save it here for later.">
          <Link to="/posts" className="btn-primary"><Bookmark size={16} /> Browse stories</Link>
        </EmptyState>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {bookmarks.map((post) => <PostCard key={post._id} post={post} />)}
        </div>
      ))}

      {tab === 'profile' && (
        <form onSubmit={saveProfile} className="card max-w-xl p-6 sm:p-8">
          <h2 className="font-serif text-2xl font-bold">Profile</h2>
          <div className="mt-6 space-y-5">
            <div>
              <label htmlFor="profile-username" className="label">Username</label>
              <input id="profile-username" value={username} onChange={(e) => setUsername(e.target.value)}
                className="input" autoComplete="username" minLength={3} maxLength={30} required />
              <p className="mt-1.5 text-xs text-charcoal-500">Letters, numbers, dot, dash or underscore.</p>
            </div>
            <div>
              <label htmlFor="profile-email" className="label">Email</label>
              <input id="profile-email" value={user?.email || ''} disabled className="input opacity-60" />
              <p className="mt-1.5 text-xs text-charcoal-500">Email changes need a verification flow and are not available yet.</p>
            </div>
            <p className="text-sm text-charcoal-500">Role: <span className="font-semibold text-charcoal-700">{user?.role || 'user'}</span></p>
          </div>
          <button type="submit" disabled={savingProfile || username.trim().toLowerCase() === user?.username}
            className="btn-primary mt-6 disabled:cursor-not-allowed disabled:opacity-50">
            {savingProfile ? 'Saving…' : 'Save profile'}
          </button>
        </form>
      )}

      {tab === 'admin' && user?.role === 'admin' && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <caption className="p-5 text-left font-serif text-xl font-bold">Users</caption>
            <thead>
              <tr className="border-y border-bone-200 text-xs uppercase tracking-wider text-charcoal-500">
                <th scope="col" className="px-5 py-3">Username</th>
                <th scope="col" className="px-5 py-3">Email</th>
                <th scope="col" className="px-5 py-3">Joined</th>
                <th scope="col" className="px-5 py-3">Role</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id} className="border-b border-bone-100">
                  <td className="px-5 py-3 font-medium">@{u.username}</td>
                  <td className="px-5 py-3 text-charcoal-500">{u.email}</td>
                  <td className="px-5 py-3 text-charcoal-500">{formatDate(u.createdAt)}</td>
                  <td className="px-5 py-3">
                    <label className="sr-only" htmlFor={`role-${u._id}`}>Role for {u.username}</label>
                    <select id={`role-${u._id}`} value={u.role || 'user'} disabled={u._id === user._id}
                      onChange={(e) => changeRole(u, e.target.value)} className="input !w-32 !py-2">
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
