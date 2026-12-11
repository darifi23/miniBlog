import { Link } from 'react-router-dom';
import { Heart, MessageCircle } from 'lucide-react';
import { excerpt, formatDate, postPath, resolveImageUrl } from '../utils/format';

const PostCard = ({ post }) => {
  const image = resolveImageUrl(post.coverImage);
  const author = post.author?.username || 'MiniBlog author';
  return (
    <article className="card group flex h-full flex-col overflow-hidden">
      {image ? (
        <Link to={postPath(post)} className="block aspect-[16/10] overflow-hidden bg-bone-200" tabIndex={-1} aria-hidden="true">
          <img src={image} alt="" loading="lazy" decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        </Link>
      ) : (
        <div className="flex aspect-[16/10] items-center justify-center bg-gradient-to-br from-bone-200 to-gold-100" aria-hidden="true">
          <span className="font-serif text-4xl font-bold text-gold-700/50">{(post.title || 'M').slice(0, 1)}</span>
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <p className="flex flex-wrap items-center gap-x-2 text-xs font-semibold uppercase tracking-wider text-gold-800">
          {post.category && <span>{post.category}</span>}
          <span aria-hidden="true" className="text-charcoal-300">•</span>
          <span className="font-medium normal-case tracking-normal text-charcoal-500">{post.readTime || 1} min read</span>
          {post.status && post.status !== 'published' && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 normal-case tracking-normal text-amber-900">{post.status}</span>
          )}
        </p>
        <h3 className="mt-2 font-serif text-2xl font-bold leading-snug">
          <Link to={postPath(post)} className="hover:text-gold-800 hover:underline">{post.title}</Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-charcoal-500">{excerpt(post)}</p>
        {post.tags?.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Tags">
            {post.tags.slice(0, 3).map((tag) => (
              <li key={tag}><Link to={`/posts?tag=${encodeURIComponent(tag)}`} className="chip">#{tag}</Link></li>
            ))}
          </ul>
        )}
        <footer className="mt-auto flex items-center justify-between gap-3 border-t border-bone-200 pt-4 text-xs text-charcoal-500 [margin-top:auto]">
          <span className="flex min-w-0 items-center gap-2 pt-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-charcoal-900 text-[11px] font-bold uppercase text-gold-300" aria-hidden="true">{author.slice(0, 1)}</span>
            <span className="truncate font-medium text-charcoal-700">{author}</span>
          </span>
          <span className="flex shrink-0 items-center gap-3">
            <span className="inline-flex items-center gap-1"><Heart size={13} aria-hidden="true" />{post.likes?.length || 0}</span>
            <span className="inline-flex items-center gap-1"><MessageCircle size={13} aria-hidden="true" />{post.comments?.length || 0}</span>
            <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>
          </span>
        </footer>
      </div>
    </article>
  );
};

export default PostCard;
