'use client';

import Image from '@tiptap/extension-image';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Strikethrough,
  Underline as UnderlineIcon,
} from 'lucide-react';
import { Toggle } from '@/components/ui/toggle';

interface TiptapEditorProps {
  defaultValue: string;
  onChange: (value: string) => void;
  onEditorInstance?: (editor: Editor) => void;
  /** Kept for backwards compatibility; the parent form owns the hidden input now. */
  name?: string;
}

/** Only allow link/image schemes the sanitiser will keep, so authors get immediate feedback. */
function promptForUrl(label: string, schemes: RegExp): string | null {
  const value = window.prompt(label)?.trim();
  if (!value) return null;
  if (!schemes.test(value)) {
    window.alert('Please enter a full https:// URL.');
    return null;
  }
  return value;
}

function EditorToolbar({ editor }: { editor: Editor | null }): React.JSX.Element | null {
  if (!editor) return null;
  const item = (label: string, active: boolean, run: () => void, icon: React.ReactNode): React.JSX.Element => (
    <Toggle size="sm" aria-label={label} title={label} pressed={active} onPressedChange={run}>
      {icon}
    </Toggle>
  );
  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex flex-wrap items-center gap-1 rounded-md border border-input bg-transparent p-1"
    >
      {item(
        'Heading 1',
        editor.isActive('heading', { level: 1 }),
        () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
        <Heading1 className="h-4 w-4" />,
      )}
      {item(
        'Heading 2',
        editor.isActive('heading', { level: 2 }),
        () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
        <Heading2 className="h-4 w-4" />,
      )}
      {item(
        'Heading 3',
        editor.isActive('heading', { level: 3 }),
        () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
        <Heading3 className="h-4 w-4" />,
      )}
      {item(
        'Heading 4',
        editor.isActive('heading', { level: 4 }),
        () => editor.chain().focus().toggleHeading({ level: 4 }).run(),
        <Heading4 className="h-4 w-4" />,
      )}
      {item(
        'Bold',
        editor.isActive('bold'),
        () => editor.chain().focus().toggleBold().run(),
        <Bold className="h-4 w-4" />,
      )}
      {item(
        'Italic',
        editor.isActive('italic'),
        () => editor.chain().focus().toggleItalic().run(),
        <Italic className="h-4 w-4" />,
      )}
      {item(
        'Underline',
        editor.isActive('underline'),
        () => editor.chain().focus().toggleUnderline().run(),
        <UnderlineIcon className="h-4 w-4" />,
      )}
      {item(
        'Strikethrough',
        editor.isActive('strike'),
        () => editor.chain().focus().toggleStrike().run(),
        <Strikethrough className="h-4 w-4" />,
      )}
      {item(
        'Bullet list',
        editor.isActive('bulletList'),
        () => editor.chain().focus().toggleBulletList().run(),
        <List className="h-4 w-4" />,
      )}
      {item(
        'Numbered list',
        editor.isActive('orderedList'),
        () => editor.chain().focus().toggleOrderedList().run(),
        <ListOrdered className="h-4 w-4" />,
      )}
      {item(
        'Link',
        editor.isActive('link'),
        () => {
          const url = promptForUrl('Link URL', /^(https?:\/\/|mailto:)/i);
          if (url) editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
        },
        <Link2 className="h-4 w-4" />,
      )}
      {item(
        'Image',
        false,
        () => {
          const url = promptForUrl('Image URL', /^https:\/\//i);
          if (url) editor.chain().focus().setImage({ src: url }).run();
        },
        <ImageIcon className="h-4 w-4" />,
      )}
    </div>
  );
}

/**
 * Rich-text editor. Loaded with next/dynamic({ ssr: false }) by the admin
 * forms, so ProseMirror never reaches public pages.
 *
 * StarterKit v3 already bundles Link and Underline; registering them again
 * (as before) produced "Duplicate extension names" warnings and two
 * competing configurations.
 */
export default function TiptapEditor({
  defaultValue,
  onChange,
  onEditorInstance,
}: TiptapEditorProps): React.JSX.Element {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
        link: { openOnClick: false, autolink: true, protocols: ['http', 'https', 'mailto'] },
      }),
      Image,
    ],
    content: defaultValue,
    editorProps: {
      attributes: {
        class: 'rounded-md border min-h-[150px] border-input bg-background p-3 text-sm prose max-w-none',
        'aria-label': 'Post content',
        role: 'textbox',
        'aria-multiline': 'true',
      },
    },
    onCreate: ({ editor: instance }) => onEditorInstance?.(instance),
    onUpdate: ({ editor: instance }) => onChange(instance.getHTML()),
    immediatelyRender: false,
  });

  return (
    <div className="flex flex-col gap-2">
      <EditorToolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
