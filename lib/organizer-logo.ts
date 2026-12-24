/** An organizer's logo, and its version for dark mode if it has one. Both are addresses on this site. */
export type OrganizerLogo = { light: string; dark: string | null };

const url = (path: string) => `/organizer-logos/${path}`;

/** Where the site serves an organizer's logo, or null to show only the name. */
export function organizerLogo(o: { logo_path: string | null; logo_dark_path: string | null } | null | undefined): OrganizerLogo | null {
  if (!o?.logo_path) return null;
  return { light: url(o.logo_path), dark: o.logo_dark_path && url(o.logo_dark_path) };
}
