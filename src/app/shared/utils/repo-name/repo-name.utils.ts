/**
 * Short repository name shown to the user: the last two path segments of its URL
 * without the ".git" suffix, e.g. "https://github.com/owner/repo.git" → "owner/repo".
 */
export function repoNameFromUrl(url: string): string {
  return url
    .split('/')
    .slice(-2)
    .join('/')
    .replace(/\.git$/, '');
}
