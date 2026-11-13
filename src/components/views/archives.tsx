import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { ListingView } from "@/components/views/listing-view";
import { content, PAGE_SIZE } from "@/lib/content";
import { profilePageJsonLd } from "@/lib/seo/jsonld";

export async function TagArchive({ slug, page }: { slug: string; page: number }) {
  const tag = await content.getTag(slug);
  if (!tag) notFound();
  const result = await content.getPostsByTag(tag.slug, page, PAGE_SIZE);
  if (page > result.totalPages) notFound();
  return (
    <ListingView
      crumbs={[{ label: "Home", href: "/" }, { label: `#${tag.name}` }]}
      eyebrow="Tag"
      title={`#${tag.name}`}
      page={result}
      basePath={`/tag/${tag.slug}`}
      empty="No stories with this tag yet."
    />
  );
}

export async function AuthorArchive({ username, page }: { username: string; page: number }) {
  const author = await content.getAuthor(username);
  if (!author) notFound();
  const result = await content.getPostsByAuthor(author.username, page, PAGE_SIZE);
  if (page > result.totalPages) notFound();
  return (
    <>
      <JsonLd data={profilePageJsonLd(author)} />
      <ListingView
        crumbs={[{ label: "Home", href: "/" }, { label: author.displayName }]}
        eyebrow="Author"
        title={author.displayName}
        intro={
          author.bio ? (
            <p className="text-muted mt-4 max-w-2xl text-lg leading-relaxed">{author.bio}</p>
          ) : null
        }
        page={result}
        basePath={`/author/${author.username}`}
        empty="No published stories yet."
      />
    </>
  );
}
