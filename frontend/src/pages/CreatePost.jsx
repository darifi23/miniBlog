import PostEditor from '../components/PostEditor';
import { useSeo } from '../utils/seo';

const CreatePost = () => {
  useSeo({ title: 'Write a story', path: '/create-post' });
  return <PostEditor />;
};

export default CreatePost;
