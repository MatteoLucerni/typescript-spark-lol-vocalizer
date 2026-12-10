export const kRoles = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const;

export type Role = typeof kRoles[number];

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (kRoles as readonly string[]).includes(value);
}
