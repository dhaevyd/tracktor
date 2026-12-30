/** `owner` is the account an install had before roles existed. It cannot be given to anyone. */
export const ROLES = ['owner', 'admin', 'member', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

export const ASSIGNABLE_ROLES = ['admin', 'member', 'viewer'] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export const isManager = (role: Role | undefined): boolean => role === 'owner' || role === 'admin';
