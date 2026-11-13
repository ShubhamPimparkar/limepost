import { describe, expect, it } from "vitest";
import { isEditorRole, isStaffRole, safeNextPath } from "./roles";

describe("roles", () => {
  it("knows who is staff and who can publish", () => {
    expect(isStaffRole("reader")).toBe(false);
    expect(isStaffRole("author")).toBe(true);
    expect(isEditorRole("author")).toBe(false);
    expect(isEditorRole("admin")).toBe(true);
  });
});

describe("safeNextPath", () => {
  it("keeps same-site paths", () => {
    expect(safeNextPath("/admin/posts?x=1")).toBe("/admin/posts?x=1");
  });

  it("rejects other sites and junk", () => {
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
    expect(safeNextPath(null, "/admin")).toBe("/admin");
  });
});
