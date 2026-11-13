import { redirect } from "next/navigation";
import { PostsTable } from "@/components/admin/posts-table";
import { listAdminPosts, requireStaff } from "@/lib/admin/queries";
import { isEditorRole } from "@/lib/auth/roles";

export const metadata = { title: "Review queue" };

export default async function ReviewPage() {
  const viewer = await requireStaff("/admin/review");
  if (!isEditorRole(viewer.profile.role)) redirect("/admin");
  const { rows } = await listAdminPosts({ status: "in_review", pageSize: 100 });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Review queue</h1>
        <p className="text-muted mt-1 text-sm">
          Open a post to publish it, schedule it, or send it back with a note.
        </p>
      </div>
      <section className="border-border bg-surface rounded-[var(--radius-card)] border p-5">
        <PostsTable rows={rows} empty="Nothing is waiting for review." />
      </section>
    </div>
  );
}
