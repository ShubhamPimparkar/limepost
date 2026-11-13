import Link from "next/link";
import { StatusBadge } from "@/components/admin/status-badge";
import { ArticleView } from "@/components/views/article-view";
import { getEditablePost, getPreviewPost, requireStaff } from "@/lib/admin/queries";

export const metadata = { title: "Preview" };

type Props = { params: Promise<{ id: string }> };

export default async function PreviewPage({ params }: Props) {
  const { id } = await params;
  await requireStaff(`/admin/posts/${id}/preview`);
  const [post, editable] = await Promise.all([getPreviewPost(id), getEditablePost(id)]);

  return (
    <div className="-m-4 sm:-m-8">
      <ArticleView
        post={post}
        related={[]}
        interactive={false}
        banner={
          <div className="border-border bg-surface mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-sm">
            <span className="flex items-center gap-2">
              Preview <StatusBadge status={editable.status} /> — readers can&apos;t see this page.
            </span>
            <Link
              href={`/admin/posts/${id}`}
              className="text-accent-ink font-semibold hover:underline"
            >
              Back to editing
            </Link>
          </div>
        }
      />
    </div>
  );
}
