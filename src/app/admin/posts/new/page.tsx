import { PostEditor } from "@/components/admin/post-editor";
import { requireStaff } from "@/lib/admin/queries";
import { categories } from "@/lib/categories";
import { imageProviders } from "@/lib/images/providers";

export const metadata = { title: "New post" };

export default async function NewPostPage() {
  const viewer = await requireStaff("/admin/posts/new");
  return (
    <PostEditor
      role={viewer.profile.role}
      categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
      imageProviders={imageProviders()}
      post={null}
    />
  );
}
