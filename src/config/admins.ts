export const SUPER_ADMIN_EMAIL = "mosh36525@gmail.com";

export const INITIAL_ADMINS: {
  email: string;
  role: "SUPER_ADMIN" | "ADMIN";
  addedAt: string;
}[] = [
  {
    email: SUPER_ADMIN_EMAIL,
    role: "SUPER_ADMIN",
    addedAt: "2026-11-28",
  },
];

export function isSuperAdmin(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
}
