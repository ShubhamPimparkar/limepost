import Link from "next/link";
import { getCategory, topicColor } from "@/lib/categories";
import type { AdminPostRow } from "@/lib/admin/queries";
import { formatCount, formatDate } from "@/lib/format";
import { StatusBadge } from "./status-badge";

export function PostsTable({ rows, empty }: { rows: AdminPostRow[]; empty: string }) {
  if (rows.length === 0) return <p className="text-muted py-10 text-center">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="text-muted text-left text-xs tracking-wide uppercase">
            <th scope="col" className="px-3 py-3 font-semibold">
              Title
            </th>
            <th scope="col" className="px-3 py-3 font-semibold">
              Topic
            </th>
            <th scope="col" className="px-3 py-3 font-semibold">
              Status
            </th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">
              Reads
            </th>
            <th scope="col" className="px-3 py-3 font-semibold">
              Updated
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-border border-t">
              <td className="px-3 py-3.5">
                <Link href={`/admin/posts/${row.id}`} className="font-semibold hover:underline">
                  {row.title}
                </Link>
                <div className="text-muted mt-1 text-xs">{row.authorName}</div>
              </td>
              <td
                className="px-3 py-3.5 text-xs font-semibold uppercase"
                style={{ color: topicColor(row.categorySlug) }}
              >
                {getCategory(row.categorySlug)?.name ?? row.categorySlug}
              </td>
              <td className="px-3 py-3.5">
                <StatusBadge status={row.status} />
                {row.status === "scheduled" && row.publishedAt ? (
                  <div className="text-muted mt-1 text-xs">{formatDate(row.publishedAt)}</div>
                ) : null}
              </td>
              <td className="px-3 py-3.5 text-right tabular-nums">
                {row.status === "published" || row.status === "scheduled" ? (
                  <span title={`${row.views.toLocaleString("en-IN")} reads`}>
                    {formatCount(row.views)}
                  </span>
                ) : (
                  <span className="text-muted">—</span>
                )}
              </td>
              <td className="text-muted px-3 py-3.5">
                <time dateTime={row.updatedAt}>{formatDate(row.updatedAt)}</time>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
