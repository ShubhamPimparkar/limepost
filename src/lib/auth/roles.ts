export type Role = "reader" | "author" | "editor" | "admin";

export const isStaffRole = (role: Role | null | undefined) =>
  role === "author" || role === "editor" || role === "admin";
export const isEditorRole = (role: Role | null | undefined) =>
  role === "editor" || role === "admin";
export const isAdminRole = (role: Role | null | undefined) => role === "admin";

export const roleLabels: Record<Role, string> = {
  reader: "Reader",
  author: "Author",
  editor: "Editor",
  admin: "Admin",
};

/** Only same-site relative paths, so `?next=` can't send people to another site. */
export function safeNextPath(value: unknown, fallback = "/"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
