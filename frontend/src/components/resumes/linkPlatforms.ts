// Original monochrome platform pictograms, shared by the editor and PDF renderer.
// No remote images, tracking requests or font glyph substitutions.
export const platformPaths = {
  LinkedIn: 'M4 9v11 M4 4v1 M9 20V9h5v2c4-5 7-1 7 3v6 M14 12v8',
  GitHub: 'M8 21v-4c-4 1-5-2-5-2 M16 21v-4c4-2 5-7 2-10l1-4-5 2h-4L5 3l1 4c-3 3-2 8 2 10',
  LeetCode: 'M16 3 5 14l7 7 5-5 M8 11l4-4 5 5 M10 14h11',
  HackerRank: 'M12 2 3 7v10l9 5 9-5V7z M8 7v10 M16 7v10 M8 12h8',
  Codeforces: 'M3 10h4v11H3z M10 3h4v18h-4z M17 7h4v14h-4z',
  CodeChef: 'M7 9C1 9 2 2 8 4c2-4 7-3 8 0 6-2 7 5 1 5 M7 9v11h10V9 M7 16h10',
  Kaggle: 'M7 2v20 M17 7l-8 7 9 8',
  'Stack Overflow': 'M4 16v6h16v-6 M7 18h10 M8 14l10 2 M10 10l9 4 M13 6l7 6 M17 2l5 8',
  GitLab: 'M12 21 2 12 5 2l3 10h8l3-10 3 10z M2 12h20 M8 12l4 9 4-9',
  Medium: 'M2 6h5v12H2z M10 6l4 8 4-8h4v12 M10 6v12 M18 6v12',
  'Dev.to': 'M2 4h20v16H2z M5 8h2l1 2v4H5z M11 8v8h3 M11 12h2 M16 8l2 8 2-8',
  'X / Twitter': 'M3 3h5l13 18h-5z M21 3l-8 8 M11 14l-8 7',
  YouTube: 'M3 5h18v14H3z M10 8l6 4-6 4z',
  Behance: 'M3 5h6c5 0 5 7 0 7H3 M3 12h6c6 0 6 7 0 7H3V5 M15 6h6 M15 14h7c0-6-8-6-8 0s7 6 8 2',
  Dribbble: 'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0 M6 4c7 6 10 13 11 17 M2 11c9 0 15-3 17-6 M5 20c2-7 9-10 17-7',
  'Google Scholar': 'M2 9l10-7 10 7-10 7z M6 12v6l6 4 6-4v-6 M22 9v10',
  ORCID: 'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0 M7 10v7 M7 6v1 M11 7h3c7 0 7 10 0 10h-3z',
  Website: 'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0 M2 12h20 M12 2c-5 5-5 15 0 20 M12 2c5 5 5 15 0 20',
} as const;
export function linkPlatform(url: string, label = ''): keyof typeof platformPaths {
  let host = '';
  try { host = new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch { /* Label fallback for an unfinished form. */ }
  const sites: [string, keyof typeof platformPaths][] = [
    ['linkedin.com', 'LinkedIn'], ['github.com', 'GitHub'], ['leetcode.com', 'LeetCode'],
    ['hackerrank.com', 'HackerRank'], ['codeforces.com', 'Codeforces'], ['codechef.com', 'CodeChef'],
    ['kaggle.com', 'Kaggle'], ['stackoverflow.com', 'Stack Overflow'], ['gitlab.com', 'GitLab'],
    ['medium.com', 'Medium'], ['dev.to', 'Dev.to'], ['x.com', 'X / Twitter'], ['twitter.com', 'X / Twitter'],
    ['youtube.com', 'YouTube'], ['youtu.be', 'YouTube'], ['behance.net', 'Behance'],
    ['dribbble.com', 'Dribbble'], ['scholar.google.com', 'Google Scholar'], ['orcid.org', 'ORCID'],
  ];
  const match = sites.find(([domain]) => host === domain || host.endsWith('.' + domain));
  if (match) return match[1];
  if (!host) return (Object.keys(platformPaths) as (keyof typeof platformPaths)[])
    .find(name => name.toLowerCase() === label.trim().toLowerCase()) ?? 'Website';
  return 'Website';
}
