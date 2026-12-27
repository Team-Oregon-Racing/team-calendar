// Links to a member's own Strava activity. Safe to use in browser code.

/**
 * The activity's link, tidied up, or null if there isn't one. The Strava app
 * shares a sentence with a short link in it, so this finds the link in there.
 */
export function stravaActivity(text: string): string | null {
  const id = text.match(/(?:^|[\s/.])strava\.com\/activities\/(\d{1,20})(?!\d)/i)?.[1];
  if (id) return `https://www.strava.com/activities/${id}`;
  const short = text.match(/(?:^|[\s/])strava\.app\.link\/([A-Za-z0-9]{1,40})(?![A-Za-z0-9])/i)?.[1];
  return short ? `https://strava.app.link/${short}` : null;
}
