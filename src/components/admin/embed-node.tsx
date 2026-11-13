"use client";

import {
  mergeAttributes,
  Node,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from "@tiptap/react";
import { Instagram, Trash2, Twitter, Youtube, type LucideIcon } from "lucide-react";
import { embedPlaceholder, parseEmbedUrl, providerLabels, type EmbedProvider } from "@/lib/embeds";

declare module "@tiptap/react" {
  interface Commands<ReturnType> {
    embed: {
      /** Inserts a YouTube / X / Instagram embed. Returns false for unsupported links. */
      setEmbed: (url: string) => ReturnType;
    };
  }
}

const icons: Record<EmbedProvider, LucideIcon> = {
  youtube: Youtube,
  x: Twitter,
  instagram: Instagram,
};
const tones: Record<EmbedProvider, string> = {
  youtube: "#ff3d3d",
  x: "var(--foreground)",
  instagram: "#e1306c",
};

/** How the embed looks while writing: a card with the provider, link and (for YouTube) a thumbnail. */
function EmbedCard({ node, deleteNode, selected }: ReactNodeViewProps) {
  const embed = parseEmbedUrl(node.attrs.src as string);
  if (!embed) return <NodeViewWrapper />;
  const Icon = icons[embed.provider];
  return (
    <NodeViewWrapper
      data-drag-handle
      className={`not-prose bg-background my-6 flex items-center gap-4 rounded-xl border p-3 font-sans ${
        selected
          ? "border-[var(--accent)] ring-2 ring-[color-mix(in_srgb,var(--accent)_30%,transparent)]"
          : "border-border"
      }`}
    >
      {embed.provider === "youtube" ? (
        // eslint-disable-next-line @next/next/no-img-element -- editor preview thumbnail
        <img
          src={`https://i.ytimg.com/vi/${embed.id}/mqdefault.jpg`}
          alt=""
          className="aspect-video w-36 shrink-0 rounded-lg object-cover"
          referrerPolicy="no-referrer"
        />
      ) : (
        <span
          aria-hidden
          className="bg-surface-2 grid size-14 shrink-0 place-items-center rounded-lg"
          style={{ color: tones[embed.provider] }}
        >
          <Icon className="size-6" />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className="flex items-center gap-1.5 text-sm font-semibold"
          style={{ color: tones[embed.provider] }}
        >
          <Icon aria-hidden className="size-4" /> {providerLabels[embed.provider]}
        </span>
        <a
          href={embed.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-muted truncate text-xs hover:underline"
        >
          {embed.url}
        </a>
        <span className="text-muted text-xs">
          Shows as the full {embed.provider === "youtube" ? "player" : "post"} on the article.
        </span>
      </span>
      <button
        type="button"
        onClick={deleteNode}
        aria-label={`Remove ${providerLabels[embed.provider]}`}
        className="text-muted hover:bg-surface-2 grid size-9 shrink-0 place-items-center rounded-lg hover:text-[var(--topic-news)]"
      >
        <Trash2 aria-hidden className="size-4" />
      </button>
    </NodeViewWrapper>
  );
}

/** Block node stored as <figure data-embed="…" data-src="…"> — see src/lib/embeds.ts. */
export const EmbedNode = Node.create({
  name: "embed",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      provider: { default: null },
      src: { default: null },
    };
  },

  parseHTML() {
    return [
      {
        tag: "figure[data-embed]",
        getAttrs: (el) => {
          const embed = parseEmbedUrl((el as HTMLElement).getAttribute("data-src"));
          return embed ? { provider: embed.provider, src: embed.url } : false;
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const embed = parseEmbedUrl(HTMLAttributes.src as string);
    if (!embed) return ["p", {}];
    // Same shape as embedPlaceholder(); a plain link remains if embeds are ever turned off.
    return [
      "figure",
      mergeAttributes({ "data-embed": embed.provider, "data-src": embed.url }),
      ["a", { href: embed.url }, embed.url],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(EmbedCard);
  },

  addCommands() {
    return {
      setEmbed:
        (url: string) =>
        ({ commands }) => {
          const embed = parseEmbedUrl(url);
          if (!embed) return false;
          return commands.insertContent({
            type: this.name,
            attrs: { provider: embed.provider, src: embed.url },
          });
        },
    };
  },
});

export { embedPlaceholder };
