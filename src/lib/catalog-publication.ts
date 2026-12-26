import { PUBLIC_SHOWCASE_SOURCES } from '../data/showcase.ts';

/** Product-name publication does not authorize a private repository reference or source fetch. */
export function isPublicMarketingName(name: string): boolean {
  return ['finswimla', 'priority-board', 'decision-continuity', 'sensordesk'].includes(name.toLowerCase());
}

/** Curated public-source links are separate from the GitHub README ingestion allowlist. */
export function isCuratedPublicRepository(name: string): boolean {
  return Object.values(PUBLIC_SHOWCASE_SOURCES).some(
    (url) => new URL(url).pathname.split('/').at(-1)?.toLowerCase() === name.toLowerCase(),
  );
}
