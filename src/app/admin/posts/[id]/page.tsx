import { PostEditor } from "@/components/admin/post-editor";
import { getEditablePost, requireStaff } from "@/lib/admin/queries";
import { categories } from "@/lib/categories";
import { imageProviders } from "@/lib/images/providers";

export const metadata = { title: "Edit post" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; error?: string; report?: string }>;
};

export default async function EditPostPage({ params, searchParams }: Props) {
  const { id } = await params;
  const viewer = await requireStaff(`/admin/posts/${id}`);
  const [post, sp] = await Promise.all([getEditablePost(id), searchParams]);

  return (
    <PostEditor
      key={post.id}
      role={viewer.profile.role}
      categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
      imageProviders={imageProviders()}
      post={post}
      notice={
        sp.created === "ai"
          ? `AI draft created from the news story${sp.report ? ` (${sp.report.slice(0, 200)})` : ""}. Check every fact and link against the original before publishing.`
          : sp.created
            ? "Draft created."
            : sp.error === "delete"
              ? "Couldn't delete this post."
              : undefined
      }
    />
  );
}
