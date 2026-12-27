import assert from 'node:assert/strict';
import { isCuratedPublicRepository, isPublicMarketingName } from '../src/lib/catalog-publication.ts';
import { ALLOWED_REPOS } from '../src/data/projects.ts';
import { SENSOR_DESK, SHOWCASE_PROJECTS } from '../src/data/showcase.ts';

for (const name of ['FinSwimLA', 'priority-board', 'decision-continuity', 'SensorDesk']) {
  assert.equal(isPublicMarketingName(name), true);
  assert.equal(isPublicMarketingName(`${name}-private`), false);
  assert.equal(isCuratedPublicRepository(name), false);
  assert.equal(ALLOWED_REPOS.has(name.toLowerCase()), false);
  assert.equal(
    [...ALLOWED_REPOS].some((repo) => repo.toLowerCase() === name.toLowerCase()),
    false,
  );
}
assert.equal(isPublicMarketingName('FinSwimLA-private'), false);
for (const name of ['private-application', 'internal-project', 'kali-ssh']) {
  assert.equal(isPublicMarketingName(name), false);
  assert.equal(isCuratedPublicRepository(name), false);
}
assert.equal(isCuratedPublicRepository('finswimla'), false);
assert.equal(isCuratedPublicRepository('Qia-Backup'), true);
assert.equal(isCuratedPublicRepository('Qia-Backup-private'), false);
assert.equal(ALLOWED_REPOS.has('Qia-Backup'), false);
assert.equal(ALLOWED_REPOS.has('finswimla'), false);
assert.equal(SENSOR_DESK.source.availability, 'closed-source');
for (const project of [...SHOWCASE_PROJECTS, SENSOR_DESK]) {
  if (project.source.availability !== 'public') assert.equal('sourceUrl' in project.source, false);
}
console.log('✓ Curated marketing names, public links and private-source boundaries verified');
