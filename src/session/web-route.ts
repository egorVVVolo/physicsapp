/** Compare a real browser pathname with an Expo route on root or subpath hosts.
 * Static hosts can canonicalize the same page as "route", "route/" or "route.html". */
export function webRouteMatches(pathname: string, route: string, base = process.env.EXPO_BASE_URL ?? '') {
  const cleanPath = pathname.replace(/\/$/, '').replace(/(?:\/index)?\.html$/, '');
  const prefix = base.replace(/\/$/, '');
  return cleanPath === prefix + route;
}
