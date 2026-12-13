import { showcaseKindForSlug } from '../data/showcase.ts';

export function searchResultKind(url: string): 'App' | 'Research' | 'Website' | 'Experiment' | 'Page' {
  const path = new URL(url, 'https://hideouts.io').pathname;
  if (/^\/apps\/[^/]+\/$/.test(path)) return 'App';
  if (/^\/research\/[^/]+\/$/.test(path)) return 'Research';
  const showcase = /^\/projects\/([^/]+)\/$/.exec(path);
  if (showcase) {
    const kind = showcaseKindForSlug(showcase[1]);
    if (kind === 'app') return 'App';
    if (kind === 'website') return 'Website';
    if (kind === 'experiment') return 'Experiment';
  }
  return 'Page';
}
