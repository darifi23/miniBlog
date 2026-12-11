import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/axios';
import PostEditor from '../components/PostEditor';
import { ErrorState, Loading } from '../components/States';
import { useSeo } from '../utils/seo';

const EditPost = () => {
  const { id } = useParams();
  const [post, setPost] = useState(null);
  const [error, setError] = useState(null);
  useSeo({ title: 'Edit story' });

  useEffect(() => {
    let cancelled = false;
    api.get(`/posts/${encodeURIComponent(id)}`)
      .then((res) => { if (!cancelled) setPost(res.data); })
      .catch((err) => { if (!cancelled) setError(errorMessage(err, 'Could not load this story.')); });
    return () => { cancelled = true; };
  }, [id]);

  if (error) return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <ErrorState message={error} />
      <p className="text-center"><Link to="/dashboard" className="font-semibold text-gold-800 hover:underline">← Back to dashboard</Link></p>
    </div>
  );
  if (!post) return <Loading label="Loading editor…" />;
  return <PostEditor initialPost={post} />;
};

export default EditPost;
