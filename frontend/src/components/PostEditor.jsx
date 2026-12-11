import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, ImagePlus, Loader2, Paperclip, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import api, { errorMessage } from '../api/axios';
import { postPath, resolveImageUrl, slugPreview } from '../utils/format';

const MAX_IMAGE = 10 * 1024 * 1024;
const DRAFT_KEY = 'miniblog-editor-draft';

const PostEditor = ({ initialPost = null }) => {
  const navigate = useNavigate();
  const isEdit = Boolean(initialPost);
  const saved = useMemo(() => {
    if (isEdit) return null;
    try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch { return null; }
  }, [isEdit]);

  const [title, setTitle] = useState(initialPost?.title || saved?.title || '');
  const [description, setDescription] = useState(initialPost?.description || saved?.description || '');
  const [content, setContent] = useState(initialPost?.content || saved?.content || '');
  const [category, setCategory] = useState(initialPost?.category || saved?.category || 'General');
  const [tags, setTags] = useState(initialPost?.tags?.join(', ') || saved?.tags || '');
  const [status, setStatus] = useState(initialPost?.status || 'published');
  const [scheduledAt, setScheduledAt] = useState(
    initialPost?.scheduledAt ? new Date(initialPost.scheduledAt).toISOString().slice(0, 16) : '');
  const [seoTitle, setSeoTitle] = useState(initialPost?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(initialPost?.seoDescription || '');
  const [cover, setCover] = useState(null);
  const [coverPreview, setCoverPreview] = useState(resolveImageUrl(initialPost?.coverImage));
  const [attachments, setAttachments] = useState([]);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const coverRef = useRef(null);
  const filesRef = useRef(null);

  // Autosave the in-progress new story locally so a refresh never loses writing.
  useEffect(() => {
    if (isEdit) return undefined;
    const t = setTimeout(() => {
      if (title || content) localStorage.setItem(DRAFT_KEY, JSON.stringify({ title, description, content, category, tags }));
    }, 600);
    return () => clearTimeout(t);
  }, [isEdit, title, description, content, category, tags]);

  useEffect(() => () => { if (coverPreview?.startsWith('blob:')) URL.revokeObjectURL(coverPreview); }, [coverPreview]);

  const words = content.trim() ? content.trim().split(/\s+/).length : 0;
  const readTime = Math.max(1, Math.ceil(words / 200));

  const pickCover = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type)) {
      toast.error('Cover must be a JPEG, PNG, GIF or WebP image'); return;
    }
    if (file.size > MAX_IMAGE) { toast.error('Cover image is too large (max 10 MB)'); return; }
    setCover(file);
    setCoverPreview(URL.createObjectURL(file));
  };
  const pickFiles = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (attachments.length + files.length > 10) { toast.error('Maximum 10 attachments'); return; }
    const bad = files.find((f) => f.size > MAX_IMAGE);
    if (bad) { toast.error(`“${bad.name}” is too large (max 10 MB)`); return; }
    setAttachments((prev) => [...prev, ...files]);
  };

  const validate = () => {
    const next = {};
    if (title.trim().length < 3) next.title = 'Title must be at least 3 characters';
    if (content.trim().length < 20) next.content = 'Story must be at least 20 characters';
    if (status === 'scheduled' && !scheduledAt) next.scheduledAt = 'Choose when this story should go live';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) { toast.error('Please fix the highlighted fields'); return; }
    setSaving(true);
    const form = new FormData();
    form.append('title', title.trim());
    form.append('description', description.trim());
    form.append('content', content.trim());
    form.append('category', category.trim() || 'General');
    form.append('tags', tags);
    form.append('status', status);
    if (status === 'scheduled') form.append('scheduledAt', new Date(scheduledAt).toISOString());
    form.append('seoTitle', seoTitle.trim());
    form.append('seoDescription', seoDescription.trim());
    if (cover) form.append('coverImage', cover);
    attachments.forEach((file) => form.append('files', file));
    try {
      const res = isEdit
        ? await api.put(`/posts/${initialPost._id}`, form)
        : await api.post('/posts', form);
      localStorage.removeItem(DRAFT_KEY);
      toast.success(status === 'draft' ? 'Draft saved' : status === 'scheduled' ? 'Story scheduled' : 'Story published');
      navigate(status === 'published' ? postPath(res.data) : '/dashboard');
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save your story'));
    } finally { setSaving(false); }
  };

  if (preview) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="mb-8 flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-800">Preview</p>
          <button type="button" onClick={() => setPreview(false)} className="btn-secondary">← Back to editor</button>
        </div>
        <h1 className="font-serif text-4xl font-bold leading-tight sm:text-5xl">{title || 'Untitled story'}</h1>
        {description && <p className="mt-5 text-xl leading-relaxed text-charcoal-500">{description}</p>}
        {coverPreview && <img src={coverPreview} alt="" className="mt-8 aspect-[16/9] w-full rounded-3xl object-cover" />}
        <div className="mt-10 space-y-6 text-[1.075rem] leading-[1.85] text-charcoal-700">
          {content.split(/\n{2,}/).filter(Boolean).map((para, i) => <p key={i}>{para}</p>)}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl font-bold">{isEdit ? 'Edit story' : 'Write a story'}</h1>
          <p className="mt-1 text-sm text-charcoal-500">{words} words · {readTime} min read{!isEdit && title ? ' · draft autosaves on this device' : ''}</p>
        </div>
        <button type="button" onClick={() => setPreview(true)} className="btn-secondary"><Eye size={17} /> Preview</button>
      </header>

      <div className="space-y-6">
        <div>
          <label htmlFor="title" className="label">Title *</label>
          <input id="title" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)}
            placeholder="Give your story a clear title" className="input font-serif !text-2xl font-bold"
            aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? 'title-error' : 'slug-hint'} />
          {errors.title
            ? <p id="title-error" className="field-error">{errors.title}</p>
            : <p id="slug-hint" className="mt-1.5 text-xs text-charcoal-500">URL: /posts/{slugPreview(title)}</p>}
        </div>

        <div>
          <span className="label" id="cover-label">Cover image</span>
          {coverPreview ? (
            <div className="relative overflow-hidden rounded-3xl">
              <img src={coverPreview} alt="Cover preview" className="aspect-[16/9] w-full object-cover" />
              <button type="button" aria-label="Remove cover image"
                onClick={() => { setCover(null); setCoverPreview(null); }}
                className="absolute right-3 top-3 rounded-full bg-white/95 p-2 text-red-700 shadow hover:bg-red-50"><X size={18} /></button>
            </div>
          ) : (
            <button type="button" onClick={() => coverRef.current?.click()} aria-labelledby="cover-label"
              className="flex w-full flex-col items-center gap-2 rounded-3xl border border-dashed border-bone-400 bg-bone-50 px-6 py-12 text-charcoal-500 hover:border-gold-500 hover:text-gold-800">
              <ImagePlus size={30} aria-hidden="true" />
              <span className="font-medium">Add a cover image</span>
              <span className="text-xs">JPEG, PNG, GIF or WebP · max 10 MB</span>
            </button>
          )}
          <input ref={coverRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="sr-only" onChange={pickCover} aria-label="Upload cover image" />
        </div>

        <div>
          <label htmlFor="description" className="label">Summary</label>
          <textarea id="description" rows={2} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)}
            placeholder="One or two sentences shown on cards and in search results" className="input resize-y" />
          <p className="mt-1 text-right text-xs text-charcoal-500">{description.length}/300</p>
        </div>

        <div>
          <label htmlFor="content" className="label">Story *</label>
          <textarea id="content" rows={16} value={content} onChange={(e) => setContent(e.target.value)}
            placeholder={'Tell your story…\n\nSeparate paragraphs with a blank line.'}
            className="input resize-y !text-[1.05rem] !leading-relaxed"
            aria-invalid={Boolean(errors.content)} aria-describedby={errors.content ? 'content-error' : undefined} />
          {errors.content && <p id="content-error" className="field-error">{errors.content}</p>}
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="category" className="label">Category</label>
            <input id="category" value={category} maxLength={60} onChange={(e) => setCategory(e.target.value)} className="input" placeholder="General" />
          </div>
          <div>
            <label htmlFor="tags" className="label">Tags</label>
            <input id="tags" value={tags} onChange={(e) => setTags(e.target.value)} className="input" placeholder="morocco, tea, slow-living" />
            <p className="mt-1.5 text-xs text-charcoal-500">Comma separated, up to 10.</p>
          </div>
        </div>

        <fieldset className="card p-5">
          <legend className="px-1 font-serif text-lg font-bold">Publishing</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Story status">
            {[['published', 'Publish now'], ['draft', 'Save as draft'], ['scheduled', 'Schedule']].map(([value, label]) => (
              <label key={value} className={`cursor-pointer rounded-full border px-4 py-2.5 text-sm font-medium ${status === value ? 'border-charcoal-900 bg-charcoal-900 text-white' : 'border-bone-400 bg-white hover:border-charcoal-500'}`}>
                <input type="radio" name="status" value={value} checked={status === value} onChange={() => setStatus(value)} className="sr-only" />
                {label}
              </label>
            ))}
          </div>
          {status === 'scheduled' && (
            <div className="mt-4">
              <label htmlFor="scheduledAt" className="label">Go live at</label>
              <input id="scheduledAt" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)}
                className="input sm:w-72" aria-invalid={Boolean(errors.scheduledAt)} />
              {errors.scheduledAt && <p className="field-error">{errors.scheduledAt}</p>}
            </div>
          )}
        </fieldset>

        <details className="card p-5">
          <summary className="cursor-pointer font-serif text-lg font-bold">SEO settings</summary>
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="seoTitle" className="label">SEO title</label>
              <input id="seoTitle" value={seoTitle} maxLength={70} onChange={(e) => setSeoTitle(e.target.value)} className="input"
                placeholder={title || 'Defaults to the story title'} />
              <p className="mt-1 text-right text-xs text-charcoal-500">{seoTitle.length}/70</p>
            </div>
            <div>
              <label htmlFor="seoDescription" className="label">Meta description</label>
              <textarea id="seoDescription" rows={2} maxLength={170} value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)}
                className="input resize-y" placeholder={description || 'Defaults to the summary'} />
              <p className="mt-1 text-right text-xs text-charcoal-500">{seoDescription.length}/170</p>
            </div>
          </div>
        </details>

        {!isEdit && (
          <div>
            <span className="label">Attachments</span>
            <button type="button" onClick={() => filesRef.current?.click()} className="btn-secondary">
              <Paperclip size={16} /> Attach files
            </button>
            <input ref={filesRef} type="file" multiple accept="image/jpeg,image/png,image/gif,image/webp,application/pdf,text/plain"
              className="sr-only" onChange={pickFiles} aria-label="Attach files" />
            <p className="mt-1.5 text-xs text-charcoal-500">Images, PDF or plain text · max 10 files, 10 MB each.</p>
            {attachments.length > 0 && (
              <ul className="mt-3 space-y-2">
                {attachments.map((file, i) => (
                  <li key={`${file.name}-${i}`} className="flex items-center justify-between rounded-xl bg-bone-50 px-4 py-2.5 text-sm">
                    <span className="truncate">{file.name}</span>
                    <button type="button" aria-label={`Remove ${file.name}`}
                      onClick={() => setAttachments((prev) => prev.filter((_, j) => j !== i))}
                      className="ml-3 shrink-0 text-red-700 hover:underline">Remove</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-bone-300 pt-6 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary justify-center">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary justify-center !px-8 !py-3.5 disabled:cursor-not-allowed disabled:opacity-60">
            {saving ? <><Loader2 size={18} className="animate-spin" /> Saving…</>
              : status === 'draft' ? 'Save draft' : status === 'scheduled' ? 'Schedule story' : isEdit ? 'Save changes' : 'Publish story'}
          </button>
        </div>
      </div>
    </form>
  );
};

export default PostEditor;
