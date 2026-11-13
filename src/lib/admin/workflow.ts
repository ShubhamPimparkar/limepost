import { isEditorRole, isStaffRole, type Role } from "@/lib/auth/roles";

export type PostStatus = "draft" | "in_review" | "scheduled" | "published" | "archived";
export type Intent = "save" | "submit" | "publish" | "schedule" | "request_changes" | "unpublish";

export const statusLabels: Record<PostStatus, string> = {
  draft: "Draft",
  in_review: "In review",
  scheduled: "Scheduled",
  published: "Published",
  archived: "Archived",
};

type Input = {
  role: Role;
  intent: Intent;
  /** Current status, or null for a new post. */
  current: PostStatus | null;
  currentPublishedAt: string | null;
  scheduledAt?: string | null;
  now?: Date;
};

export type Transition = { status: PostStatus; publishedAt: string | null } | { error: string };

/**
 * The editorial workflow in one place. The database RLS enforces the same rules,
 * so a bug here can never let an author publish — it would only be refused.
 */
export function nextState({
  role,
  intent,
  current,
  currentPublishedAt,
  scheduledAt,
  now = new Date(),
}: Input): Transition {
  if (!isStaffRole(role)) return { error: "You don't have permission to write posts." };
  const editor = isEditorRole(role);
  const status = current ?? "draft";

  if (!editor && (status === "published" || status === "scheduled" || status === "archived")) {
    return { error: "This post is live. Ask an editor to make changes." };
  }

  switch (intent) {
    case "save":
      return { status, publishedAt: currentPublishedAt };
    case "submit":
      if (status !== "draft") return { error: "Only drafts can be submitted for review." };
      return { status: "in_review", publishedAt: currentPublishedAt };
    case "publish": {
      if (!editor) return { error: "Only editors can publish." };
      const keepDate = status === "published" && currentPublishedAt;
      return {
        status: "published",
        publishedAt: keepDate ? currentPublishedAt : now.toISOString(),
      };
    }
    case "schedule": {
      if (!editor) return { error: "Only editors can schedule posts." };
      const at = scheduledAt ? new Date(scheduledAt) : null;
      if (!at || Number.isNaN(at.getTime())) return { error: "Pick a date and time to publish." };
      if (at.getTime() <= now.getTime() + 60_000)
        return { error: "Choose a time at least a minute from now." };
      return { status: "scheduled", publishedAt: at.toISOString() };
    }
    case "request_changes":
      if (!editor) return { error: "Only editors can request changes." };
      if (status !== "in_review") return { error: "Only posts in review can be sent back." };
      return { status: "draft", publishedAt: currentPublishedAt };
    case "unpublish":
      if (!editor) return { error: "Only editors can unpublish." };
      if (status !== "published" && status !== "scheduled")
        return { error: "This post isn't live." };
      return { status: "draft", publishedAt: currentPublishedAt };
  }
}

/** Buttons offered in the editor for a given role and status. */
export function availableIntents(role: Role, current: PostStatus | null): Intent[] {
  const status = current ?? "draft";
  if (!isEditorRole(role)) {
    if (status === "draft") return ["save", "submit"];
    if (status === "in_review") return ["save"];
    return [];
  }
  switch (status) {
    case "draft":
      return ["save", "submit", "publish", "schedule"];
    case "in_review":
      return ["save", "publish", "schedule", "request_changes"];
    case "scheduled":
      return ["save", "publish", "schedule", "unpublish"];
    case "published":
      return ["save", "unpublish"];
    case "archived":
      return ["save", "publish"];
  }
}
