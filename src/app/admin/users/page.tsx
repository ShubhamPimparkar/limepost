import { redirect } from "next/navigation";
import { updateUserRole } from "@/app/admin/actions";
import { listUsers, requireStaff } from "@/lib/admin/queries";
import { isAdminRole, roleLabels, type Role } from "@/lib/auth/roles";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Users & roles" };

const ROLES = Object.keys(roleLabels) as Role[];

type Props = { searchParams: Promise<{ saved?: string; error?: string }> };

export default async function UsersPage({ searchParams }: Props) {
  const viewer = await requireStaff("/admin/users");
  if (!isAdminRole(viewer.profile.role)) redirect("/admin");
  const [users, params] = await Promise.all([listUsers(), searchParams]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Users &amp; roles</h1>
        <p className="text-muted mt-1 text-sm">
          Readers can comment. Authors write and submit drafts. Editors review and publish. Admins
          also manage roles.
        </p>
      </div>
      {params.saved ? (
        <p role="status" className="bg-surface-2 rounded-xl p-3 text-sm">
          Role updated.
        </p>
      ) : null}
      {params.error ? (
        <p role="alert" className="bg-surface-2 rounded-xl p-3 text-sm">
          {params.error === "self"
            ? "You can't remove your own admin role."
            : "Couldn't update that role."}
        </p>
      ) : null}
      <section className="border-border bg-surface overflow-x-auto rounded-[var(--radius-card)] border p-5">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-muted text-left text-xs tracking-wide uppercase">
              <th scope="col" className="px-3 py-3 font-semibold">
                Person
              </th>
              <th scope="col" className="px-3 py-3 font-semibold">
                Joined
              </th>
              <th scope="col" className="px-3 py-3 font-semibold">
                Role
              </th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-border border-t">
                <td className="px-3 py-3">
                  <span className="font-semibold">{u.displayName}</span>
                  <span className="text-muted block text-xs">@{u.username}</span>
                </td>
                <td className="text-muted px-3 py-3">{formatDate(u.createdAt)}</td>
                <td className="px-3 py-3">
                  <form action={updateUserRole} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={u.id} />
                    <label htmlFor={`role-${u.id}`} className="sr-only">
                      Role for {u.displayName}
                    </label>
                    <select
                      id={`role-${u.id}`}
                      name="role"
                      defaultValue={u.role}
                      className="border-border bg-background h-10 rounded-lg border px-3"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {roleLabels[r]}
                        </option>
                      ))}
                    </select>
                    <button className="border-border hover:bg-surface-2 h-10 rounded-lg border px-3 font-semibold">
                      Save
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
