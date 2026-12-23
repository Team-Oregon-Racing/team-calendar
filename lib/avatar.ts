/** Where the site serves a member's photo, or null to show their initials. */
export function avatarUrl(path: string | null | undefined): string | null {
  return path ? `/avatars/${path}` : null;
}
