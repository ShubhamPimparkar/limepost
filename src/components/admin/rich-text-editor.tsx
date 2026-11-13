"use client";

import Image from "@tiptap/extension-image";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { EmbedNode } from "./embed-node";
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  SquarePlay,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
  initialHtml: string;
  onChange: (html: string, json: unknown) => void;
  onUploadImage: (file: File) => Promise<string>;
  invalid?: boolean;
  /** Bump `version` to replace the whole document with `html` (e.g. an AI draft). */
  replace?: { html: string; version: number };
};

export function RichTextEditor({ initialHtml, onChange, onUploadImage, invalid, replace }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const editor = useEditor({
    immediatelyRender: false, // required with server rendering
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      Image.configure({ inline: false }),
      EmbedNode,
    ],
    content: initialHtml,
    editorProps: {
      attributes: {
        class: "article-body min-h-[420px] px-5 py-4 outline-none sm:px-8",
        "aria-label": "Story body",
        role: "textbox",
        "aria-multiline": "true",
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getHTML(), e.getJSON()),
  });

  // Swap in new content when the parent bumps the version.
  const replaceVersion = replace?.version ?? 0;
  const replaceHtml = replace?.html;
  useEffect(() => {
    if (!editor || !replaceVersion || replaceHtml === undefined) return;
    editor.commands.setContent(replaceHtml);
    onChange(editor.getHTML(), editor.getJSON());
    // Only a new version should trigger a replace; onChange is a fresh closure every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, replaceVersion]);

  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive("bold") ?? false,
      italic: e?.isActive("italic") ?? false,
      h2: e?.isActive("heading", { level: 2 }) ?? false,
      h3: e?.isActive("heading", { level: 3 }) ?? false,
      bullet: e?.isActive("bulletList") ?? false,
      ordered: e?.isActive("orderedList") ?? false,
      quote: e?.isActive("blockquote") ?? false,
      link: e?.isActive("link") ?? false,
      canUndo: e?.can().undo() ?? false,
      canRedo: e?.can().redo() ?? false,
    }),
  });

  const insertEmbed = (e: Editor) => {
    const url = window.prompt("Paste a YouTube video, X post or Instagram post link");
    if (!url?.trim()) return;
    setUploadError(null);
    if (!e.chain().focus().setEmbed(url.trim()).run()) {
      setUploadError("That link isn't a YouTube video, X (Twitter) post or Instagram post.");
    }
  };

  const setLink = (e: Editor) => {
    const previous = (e.getAttributes("link").href as string | undefined) ?? "";
    const url = window.prompt("Link URL (leave empty to remove)", previous);
    if (url === null) return;
    if (url.trim() === "") e.chain().focus().extendMarkRange("link").unsetLink().run();
    else e.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  const onPickImage = async (file: File | undefined) => {
    if (!file || !editor) return;
    setUploadError(null);
    setUploading(true);
    try {
      const src = await onUploadImage(file);
      const alt =
        window.prompt("Describe this image for readers who can't see it (alt text)") ?? "";
      editor.chain().focus().setImage({ src, alt: alt.trim() }).run();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const tools: {
    label: string;
    icon: LucideIcon;
    pressed?: boolean;
    disabled?: boolean;
    run: (e: Editor) => void;
  }[] = [
    {
      label: "Bold",
      icon: Bold,
      pressed: active?.bold,
      run: (e) => e.chain().focus().toggleBold().run(),
    },
    {
      label: "Italic",
      icon: Italic,
      pressed: active?.italic,
      run: (e) => e.chain().focus().toggleItalic().run(),
    },
    {
      label: "Heading",
      icon: Heading2,
      pressed: active?.h2,
      run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: "Subheading",
      icon: Heading3,
      pressed: active?.h3,
      run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      label: "Bulleted list",
      icon: List,
      pressed: active?.bullet,
      run: (e) => e.chain().focus().toggleBulletList().run(),
    },
    {
      label: "Numbered list",
      icon: ListOrdered,
      pressed: active?.ordered,
      run: (e) => e.chain().focus().toggleOrderedList().run(),
    },
    {
      label: "Quote",
      icon: Quote,
      pressed: active?.quote,
      run: (e) => e.chain().focus().toggleBlockquote().run(),
    },
    { label: "Divider", icon: Minus, run: (e) => e.chain().focus().setHorizontalRule().run() },
    { label: "Link", icon: Link2, pressed: active?.link, run: setLink },
    { label: "Embed YouTube, X or Instagram", icon: SquarePlay, run: insertEmbed },
    {
      label: "Undo",
      icon: Undo2,
      disabled: !active?.canUndo,
      run: (e) => e.chain().focus().undo().run(),
    },
    {
      label: "Redo",
      icon: Redo2,
      disabled: !active?.canRedo,
      run: (e) => e.chain().focus().redo().run(),
    },
  ];

  return (
    <div
      className={cn(
        "bg-surface relative rounded-[var(--radius-card)] border",
        invalid ? "border-[var(--topic-news)]" : "border-border",
      )}
    >
      <div
        role="toolbar"
        aria-label="Formatting"
        className="border-border bg-surface-2 sticky top-0 z-10 flex flex-wrap gap-1 rounded-t-[var(--radius-card)] border-b p-2"
      >
        {tools.map((t) => (
          <button
            key={t.label}
            type="button"
            title={t.label}
            aria-label={t.label}
            aria-pressed={t.pressed === undefined ? undefined : t.pressed}
            disabled={!editor || t.disabled}
            onClick={() => editor && t.run(editor)}
            className={cn(
              "text-muted hover:bg-surface hover:text-foreground grid size-10 place-items-center rounded-lg disabled:opacity-40",
              t.pressed && "bg-surface text-foreground",
            )}
          >
            <t.icon aria-hidden className="size-[18px]" />
          </button>
        ))}
        <button
          type="button"
          title="Insert image"
          aria-label={uploading ? "Uploading image…" : "Insert image"}
          disabled={!editor || uploading}
          onClick={() => fileInput.current?.click()}
          className="text-muted hover:bg-surface hover:text-foreground grid size-10 place-items-center rounded-lg disabled:opacity-40"
        >
          <ImagePlus aria-hidden className="size-[18px]" />
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
          className="hidden"
          onChange={(e) => void onPickImage(e.target.files?.[0])}
        />
      </div>
      {uploadError ? (
        <p role="alert" className="px-4 pt-3 text-sm text-[var(--topic-news)]">
          {uploadError}
        </p>
      ) : null}
      <EditorContent editor={editor} />
    </div>
  );
}
