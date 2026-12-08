// Who can do what with a plan. The server checks these (lib/plan-store.ts, the actions, Claude's tools);
// the UI reads them only to hide what a member can't do.
//
// The runner owns the plan and a coach is an editor (PLAN.md, "Sharing"): editors can change anything in the
// plan, settings included, but only the owner can share it, change who has access, or delete it.

export const PLAN_ROLES = ["owner", "editor", "viewer"] as const;
export type PlanRole = (typeof PLAN_ROLES)[number];

export type PlanPermission =
  | "view"
  | "edit" // activities, logging, blocks, prior weeks, generating weeks
  | "settings" // name, start date and length
  | "share" // invite, change roles, remove members
  | "delete";

const PERMISSIONS: Record<PlanRole, readonly PlanPermission[]> = {
  owner: ["view", "edit", "settings", "share", "delete"],
  editor: ["view", "edit", "settings"],
  viewer: ["view"],
};

export function can(role: PlanRole, permission: PlanPermission): boolean {
  return PERMISSIONS[role].includes(permission);
}
