import { describe, expect, it } from "vitest";
import { can, PLAN_ROLES, type PlanPermission } from "./roles";

describe("can", () => {
  const table = (permission: PlanPermission) => PLAN_ROLES.filter((role) => can(role, permission));

  it("lets every member view", () => expect(table("view")).toEqual(["owner", "editor", "viewer"]));
  it("lets owners and editors edit, settings included", () => {
    expect(table("edit")).toEqual(["owner", "editor"]);
    expect(table("settings")).toEqual(["owner", "editor"]);
  });
  it("leaves sharing and deleting to the owner", () => {
    expect(table("share")).toEqual(["owner"]);
    expect(table("delete")).toEqual(["owner"]);
  });
});
