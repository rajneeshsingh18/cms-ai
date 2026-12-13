'use client';

import { type Editor } from '@tiptap/react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useActionState, useEffect, useState } from 'react';
import { toast } from 'sonner';
import AffiliateHelper from '@/components/AffiliateHelper';
import RetroButton from '@/components/admin/RetroButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  createPostAction,
  generateArticleAction,
  generateMetaDescriptionAction,
  suggestTagsAction,
  uploadImageAction,
} from '../actions';

// Tiptap + ProseMirror are ~100 KB; load them only in the editor, never on the server.
const TiptapEditor = dynamic(() => import('@/components/TiptapEditor'), {
  ssr: false,
  loading: () => <p className="font-mono text-sm">Loading editor…</p>,
});

const card = 'bg-white border-2 border-foreground shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rounded-lg';

export default function NewPostForm(): React.JSX.Element {
  const [state, formAction, isSaving] = useActionState(createPostAction, null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [published, setPublished] = useState(false);
  const [metaDescription, setMetaDescription] = useState('');
  const [productSpecs, setProductSpecs] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);

  useEffect(() => {
    if (state && !state.ok) toast.error(state.message);
  }, [state]);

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

  const handlePreview = (): void => {
    const previewData = {
      title,
      content,
      imageUrl,
      tags: tags
        .split(',')
        .map((name) => ({ name: name.trim() }))
        .filter((t) => t.name),
      createdAt: new Date(),
    };
    localStorage.setItem('post-preview', JSON.stringify(previewData));
    window.open('/preview', '_blank', 'noopener');
  };

  const generateArticle = async (): Promise<void> => {
    if (!title || !productSpecs) {
      toast.error('Please enter both a title and product specs.');
      return;
    }
    setIsGenerating(true);
    toast.info('Generating article…');
    try {
      const result = await generateArticleAction(title, productSpecs);
      if (result.error || !result.html) {
        toast.error('Failed to generate article.', { description: result.error });
        return;
      }
      editor?.commands.setContent(result.html);
      setContent(result.html);
      toast.success('Article generated!');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateDescription = async (): Promise<void> => {
    if (!content) {
      toast.error('Please add content first.');
      return;
    }
    toast.info('Generating SEO description…');
    const result = await generateMetaDescriptionAction(content);
    if (result.description) {
      setMetaDescription(result.description);
      toast.success('Description generated!');
    } else toast.error('Failed to generate description.', { description: result.error });
  };

  const handleSuggestTags = async (): Promise<void> => {
    if (!content) {
      toast.error('Please add content first.');
      return;
    }
    toast.info('Suggesting tags…');
    const result = await suggestTagsAction(content);
    if (!result.tags) {
      toast.error('Failed to suggest tags.', { description: result.error });
      return;
    }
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
  };

  return (
    <form action={formAction} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-3xl font-bold tracking-wide md:text-4xl">Create New Post</h1>
        <div className="flex items-center gap-4">
          <RetroButton type="button" onClick={handlePreview}>
            Preview
          </RetroButton>
          <Button
            type="submit"
            disabled={isSaving}
            className="rounded-md bg-foreground text-amber-50 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none"
          >
            {isSaving ? 'Saving…' : 'Save Post'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className={card}>
            <CardHeader>
              <CardTitle className="font-serif tracking-wide">Post Content</CardTitle>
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
                <Label className="font-mono font-semibold">Content</Label>
                <TiptapEditor defaultValue={content} onChange={setContent} onEditorInstance={setEditor} />
                {/* Single source of truth for the submitted body (covers AI-inserted content too). */}
                <input type="hidden" name="content" value={content} />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-1">
          <Card className={card}>
            <CardHeader>
              <CardTitle className="font-serif tracking-wide">AI Article Generator</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="product-specs" className="font-mono font-semibold">
                  Product Specifications
                </Label>
                <Textarea
                  id="product-specs"
                  value={productSpecs}
                  onChange={(e) => setProductSpecs(e.target.value)}
                  placeholder="Paste details for the AI…"
                  rows={6}
                  className="font-mono"
                />
              </div>
              <Button
                type="button"
                onClick={generateArticle}
                disabled={isGenerating}
                className="w-full rounded-md bg-foreground text-amber-50"
              >
                {isGenerating ? 'Generating…' : 'Generate Article'}
              </Button>
            </CardContent>
          </Card>

          <Card className={card}>
            <CardHeader>
              <CardTitle className="font-serif tracking-wide">Details &amp; SEO</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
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
                  <div className="relative mt-2 h-40 w-full">
                    <Image
                      src={imageUrl}
                      alt="Featured image preview"
                      fill
                      sizes="320px"
                      className="rounded-md border-2 border-foreground object-cover"
                    />
                  </div>
                )}
                <input type="hidden" name="imageUrl" value={imageUrl} />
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
                  <RetroButton type="button" size="sm" onClick={handleSuggestTags} aria-label="Suggest tags with AI">
                    AI
                  </RetroButton>
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="metaDescription" className="font-mono font-semibold">
                  Meta Description
                </Label>
                <div className="flex gap-2">
                  <Textarea
                    id="metaDescription"
                    name="metaDescription"
                    value={metaDescription}
                    onChange={(e) => setMetaDescription(e.target.value)}
                    rows={3}
                    maxLength={300}
                    className="flex-grow font-mono"
                  />
                  <RetroButton
                    type="button"
                    size="sm"
                    onClick={handleGenerateDescription}
                    aria-label="Generate meta description with AI"
                  >
                    AI
                  </RetroButton>
                </div>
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
                  Publish
                </Label>
              </div>
            </CardContent>
          </Card>

          <AffiliateHelper editor={editor} />
        </div>
      </div>
    </form>
  );
}
