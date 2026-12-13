'use client';

import { type Post, type Tag } from '@prisma/client';
import { type Editor } from '@tiptap/react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useActionState, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import AffiliateHelper from '@/components/AffiliateHelper';
import RetroButton from '@/components/admin/RetroButton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  deletePostAction,
  generateMetaDescriptionAction,
  suggestTagsAction,
  updatePostAction,
  uploadImageAction,
} from '../../actions';

type PostWithTags = Post & { tags: Tag[] };

const TiptapEditor = dynamic(() => import('@/components/TiptapEditor'), {
  ssr: false,
  loading: () => <p className="font-mono text-sm">Loading editor…</p>,
});

const AUTOSAVE_DELAY_MS = 2_500;
const card = 'bg-white border-2 border-foreground shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rounded-lg';

export default function EditPostForm({ post }: { post: PostWithTags }): React.JSX.Element {
  const [state, formAction, isSaving] = useActionState(updatePostAction, null);

  const [title, setTitle] = useState(post.title);
  const [content, setContent] = useState(post.content);
  const [tags, setTags] = useState(post.tags.map((t) => t.name).join(', '));
  const [imageUrl, setImageUrl] = useState(post.imageUrl ?? '');
  const [published, setPublished] = useState(post.published);
  const [metaDescription, setMetaDescription] = useState(post.metaDescription ?? '');
  const [saveStatus, setSaveStatus] = useState('All changes saved');
  const [editor, setEditor] = useState<Editor | null>(null);

  useEffect(() => {
    if (state && !state.ok) toast.error(state.message);
  }, [state]);

  // Autosave. The old version fired a full save ~2.5 s after the editor simply
  // opened (no edits), and on every re-render with identical values. We now
  // compare against the last saved snapshot and skip no-op saves.
  const snapshot = JSON.stringify({ title, content, tags, imageUrl, published, metaDescription });
  const lastSaved = useRef(snapshot);
  useEffect(() => {
    if (snapshot === lastSaved.current) return;
    setSaveStatus('Unsaved changes…');
    const timer = setTimeout(() => {
      setSaveStatus('Saving…');
      const formData = new FormData();
      formData.append('postId', post.id);
      formData.append('title', title);
      formData.append('content', content);
      formData.append('tags', tags);
      formData.append('imageUrl', imageUrl);
      formData.append('published', published ? 'on' : 'off');
      formData.append('metaDescription', metaDescription);
      updatePostAction(null, formData)
        .then((result) => {
          if (result.ok) {
            lastSaved.current = snapshot;
            setSaveStatus('All changes saved');
          } else setSaveStatus(`Not saved: ${result.message}`);
        })
        .catch(() => setSaveStatus('Error saving!'));
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [snapshot, post.id, title, content, tags, imageUrl, published, metaDescription]);

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('image', file);
    toast.info('Uploading image…');
    const result = await uploadImageAction(formData);
    if (result.error) toast.error('Image upload failed', { description: result.error });
    else if (result.imageUrl) {
      setImageUrl(result.imageUrl);
      toast.success('Image uploaded.');
    }
  };

  const handleDelete = async (): Promise<void> => {
    toast.info('Deleting post…');
    const result = await deletePostAction(post.id);
    // On success the action redirects, so we only get here on failure.
    if (result && !result.ok) toast.error(result.message);
  };

  const handlePreview = (): void => {
    const previewData = {
      title,
      content,
      imageUrl,
      tags: tags
        .split(',')
        .map((name) => ({ name: name.trim() }))
        .filter((t) => t.name),
      createdAt: post.createdAt,
    };
    localStorage.setItem('post-preview', JSON.stringify(previewData));
    window.open('/preview', '_blank', 'noopener');
  };

  const handleGenerateDescription = async (): Promise<void> => {
    if (!content) {
      toast.error('Please add content before generating a description.');
      return;
    }
    toast.info('Generating SEO description with AI…');
    const result = await generateMetaDescriptionAction(content);
    if (result.error) toast.error('Failed', { description: result.error });
    else if (result.description) {
      setMetaDescription(result.description);
      toast.success('Description generated!');
    }
  };

  const handleSuggestTags = async (): Promise<void> => {
    if (!content) {
      toast.error('Please add content before suggesting tags.');
      return;
    }
    toast.info('Suggesting tags with AI…');
    const result = await suggestTagsAction(content);
    if (result.error) toast.error('Failed', { description: result.error });
    else if (result.tags) {
      const existing = tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const additions = result.tags
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t && !existing.includes(t));
      if (additions.length > 0) setTags([...existing, ...additions].join(', '));
      toast.success('Tags suggested!');
    }
  };

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="postId" value={post.id} />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-3xl font-bold tracking-wide md:text-4xl">Edit Post</h1>
        <div className="flex flex-wrap items-center gap-4">
          <p className="font-mono text-sm text-foreground/80" role="status" aria-live="polite">
            {saveStatus}
          </p>
          <RetroButton type="button" onClick={handlePreview}>
            Preview
          </RetroButton>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="destructive"
                className="rounded-md border-2 border-red-800 shadow-[2px_2px_0px_0px_rgba(127,29,29,1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none"
              >
                Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="border-2 border-foreground bg-amber-50">
              <AlertDialogHeader>
                <AlertDialogTitle className="font-serif">Are you sure?</AlertDialogTitle>
                <AlertDialogDescription className="font-mono">
                  This will permanently delete this post.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel asChild>
                  <RetroButton>Cancel</RetroButton>
                </AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="rounded-md bg-red-600 text-white">
                  Continue
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button
            type="submit"
            name="intent"
            value="save-and-close"
            disabled={isSaving}
            className="rounded-md bg-foreground text-amber-50 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none"
          >
            {isSaving ? 'Saving…' : 'Save & Close'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card className={card}>
            <CardHeader>
              <CardTitle className="font-serif tracking-wide">Post Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="title" className="font-mono font-semibold">
                  Title
                </Label>
                <Input
                  id="title"
                  name="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  maxLength={200}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="image" className="font-mono font-semibold">
                  Featured Image
                </Label>
                <Input
                  id="image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                  onChange={handleImageUpload}
                  className="font-mono"
                />
                {imageUrl && (
                  <div className="relative mt-2 h-64 w-full">
                    <Image
                      src={imageUrl}
                      alt="Featured image preview"
                      fill
                      sizes="640px"
                      className="rounded-md border-2 border-foreground object-cover"
                    />
                  </div>
                )}
                <input type="hidden" name="imageUrl" value={imageUrl} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="metaDescription" className="font-mono font-semibold">
                  SEO Meta Description
                </Label>
                <div className="flex gap-2">
                  <Textarea
                    id="metaDescription"
                    name="metaDescription"
                    value={metaDescription}
                    onChange={(e) => setMetaDescription(e.target.value)}
                    placeholder="A concise summary for search engines…"
                    rows={3}
                    maxLength={300}
                    className="flex-grow font-mono"
                  />
                  <RetroButton
                    type="button"
                    onClick={handleGenerateDescription}
                    aria-label="Generate meta description with AI"
                  >
                    AI
                  </RetroButton>
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="tags" className="font-mono font-semibold">
                  Tags
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="tags"
                    name="tags"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    className="flex-grow font-mono"
                  />
                  <RetroButton type="button" onClick={handleSuggestTags} aria-label="Suggest tags with AI">
                    AI
                  </RetroButton>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="font-mono font-semibold">Content</Label>
                <TiptapEditor defaultValue={post.content} onChange={setContent} onEditorInstance={setEditor} />
                <input type="hidden" name="content" value={content} />
              </div>
              <div className="flex items-center space-x-2 pt-2">
                <input
                  type="checkbox"
                  id="published"
                  name="published"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="h-4 w-4"
                />
                <Label htmlFor="published" className="font-mono">
                  Publish Immediately
                </Label>
              </div>
            </CardContent>
          </Card>
        </div>
        <div className="lg:col-span-1">
          <div className={card}>
            <AffiliateHelper editor={editor} />
          </div>
        </div>
      </div>
    </form>
  );
}
