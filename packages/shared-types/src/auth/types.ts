export type PlatformRole = "USER" | "ADMIN";

/** Public, non-sensitive view of a user. Never include password hashes. */
export interface PublicUser {
  id: string;
  email: string;
  username: string;
  role: PlatformRole;
}
