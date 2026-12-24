export const levels = {
  view: "View only",
  scan: "Scan / limited edit",
  admin: "Admin-level edit",
} as const;
export type Level = keyof typeof levels;
export const states = ["pending", "active", "disabled", "rejected"] as const;
export type Status = typeof states[number];
export type Staff = {
  id: string; name: string; email: string; status: Status; revision: number;
  permission?: Level; createdAt: string; updatedAt?: string; changedBy?: string;
};

export const decisions = {
  approve: ["pending", "active", "Approve access"],
  reject: ["pending", "rejected", "Reject request"],
  reopen: ["rejected", "pending", "Reopen request"],
  change: ["active", "active", "Save permission change"],
  disable: ["active", "disabled", "Disable access"],
  enable: ["disabled", "active", "Re-enable access"],
} as const;
export type Decision = keyof typeof decisions;
export function validLevel(value: unknown): value is Level {
  return typeof value === "string" && Object.hasOwn(levels, value);
}

const grants = {
  view: ["read"],
  scan: ["read", "upload", "editIdentity", "reviewIdentity"],
  admin: ["read", "upload", "editIdentity", "reviewIdentity", "editClinical", "reviewClinical"],
} as const;
type Capability = typeof grants.admin[number] | "verify" | "manageStaff";
export function can(user: {role:string; status:string; permission?:unknown}, action: Capability) {
  if (user.status !== "active") return false;
  if (user.role === "doctor") return true;
  if (user.role !== "receptionist" || !validLevel(user.permission)) return false;
  return grants[user.permission].some(grant => grant === action);
}
