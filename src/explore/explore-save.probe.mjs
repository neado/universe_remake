import assert from 'node:assert/strict';
import { InMemoryStorage, FaultInjectingStorage, SAVE_FUSION_SAMPLES as samples } from '../../tools/fixtures/save-fusion-samples.mjs';
import { EXPLORE_ARCHIVE_KEY, SIGHTSEEING_STAMPS_KEY, buildUnifiedSaveSummary } from '../save-bridge.js';
import { LEDGER_DEFAULT_KEY } from '../expedition-ledger.js';
import { createExploreLedger } from './explore-save.js';
import { ExploreArchiveStore } from './resonance-beacons.js';
import { SightseeingArchive } from './sightseeing-manager.js';

function boot(storage) {
  const { ledger, migration } = createExploreLedger({ storage, initialSystemId: 'imperial-core' });
  const archive = new ExploreArchiveStore(undefined, null, ledger);
  const album = new SightseeingArchive({ ledger });
  return { ledger, migration, archive, album, summary: () => buildUnifiedSaveSummary(ledger) };
}
function exercise(storage, total) {
  let run = boot(storage);
  for (let i = 1; i <= total; i++) {
    if (!run.summary().hasActiveOrder) assert.equal(run.archive.serviceDock('twin-arc').action, 'loaded');
    run = boot(storage);
    assert.equal(run.archive.serviceDock('twin-arc'), null);
    assert.equal(run.archive.serviceDock('homeport').action, 'delivered');
    assert.equal(run.archive.serviceDock('homeport'), null);
    run = boot(storage);
    assert.equal(run.summary().suppliesCompleted, i);
    assert.equal(run.summary().credits, 250 * i);
    assert.equal(run.migration.importedDelivery, null);
  }
  const legacy = JSON.parse(storage.getItem(EXPLORE_ARCHIVE_KEY));
  assert.deepEqual(Object.keys(legacy).sort(), ['delivery', 'discoveredWonderIds', 'resonatedBeaconIds']);
  assert.equal(legacy.delivery, 'delivered');
  return run;
}
const fresh = new InMemoryStorage();
assert.equal(exercise(fresh, 66).summary().colonyReputation, 66 * 40);
const old = new InMemoryStorage(samples.combinedLegacyLoaded);
const { ledger, archive, album } = exercise(old, 5);
assert.equal(ledger.snapshot().names.mars, '赤焰港');
assert.equal(ledger.snapshot().inventory.gold, 12);
assert.equal(archive.markBeaconResonated('berth-bay'), false);
assert.equal(archive.markWonderDiscovered('new-id','恒星'), true);
assert.equal(archive.markBeaconResonated('beta-spire'), true);
assert.equal(album.unlockStamp('coriolis-condenser').newlyUnlocked, true);
assert.equal(album.unlockStamp('weather-tower').newlyUnlocked, false);
const saved = buildUnifiedSaveSummary(ledger);
old.removeItem(EXPLORE_ARCHIVE_KEY);
old.removeItem(SIGHTSEEING_STAMPS_KEY);
const restored = boot(old);
assert.equal(restored.album.getStats().unlockedCount, 4);
assert.equal(restored.archive.hasResonatedBeacon('beta-spire'), true);
assert(restored.archive.getDiscoveredWonders().includes('new-id'));
assert.equal(boot(old).summary().colonyReputation, saved.colonyReputation);
const dirty = boot(new InMemoryStorage(samples.dirtyLegacyExploreAndStamps));
assert.deepEqual(dirty.archive.getDiscoveredWonders(), ['imp-station','dys-array']);
assert.equal(dirty.album.getStats().unlockedCount, 2);
assert.equal(dirty.summary().credits, 0);
const broken = boot(new InMemoryStorage(samples.partialCorruptV2));
assert.equal(broken.ledger.snapshot().names.titan, '琥珀迷雾星');
assert.equal(broken.album.getStats().unlockedCount, 1);
const truncated = new InMemoryStorage(samples.truncatedCorruptJson);
const repaired = boot(truncated);
assert.equal(repaired.summary().persistent, true);
assert.equal(JSON.parse(truncated.getItem(EXPLORE_ARCHIVE_KEY)).delivery, 'available');
assert.deepEqual(JSON.parse(truncated.getItem(SIGHTSEEING_STAMPS_KEY)), {});
assert.deepEqual(boot(truncated).migration.repairedSources, []);
const blocked = new FaultInjectingStorage(samples.combinedLegacyLoaded, { failWrites: true });
const volatile = boot(blocked);
assert.equal(volatile.archive.serviceDock('homeport').saved, false);
assert.equal(volatile.summary().credits, 250);
volatile.album.unlockStamp('weather-tower');
assert.equal(volatile.album.persistent, false);
assert.equal(boot(blocked).summary().credits, 0);
const denied = boot(null);
assert.equal(denied.archive.serviceDock('twin-arc').saved, false);
assert.equal(denied.archive.getSummary().delivery, 'loaded');
const failedMirror = new FaultInjectingStorage({}, { failWriteOnKeys: [EXPLORE_ARCHIVE_KEY] });
assert.equal(boot(failedMirror).archive.serviceDock('twin-arc').saved, true);
assert.equal(boot(failedMirror).archive.getSummary().delivery, 'loaded');
assert(failedMirror.getItem(LEDGER_DEFAULT_KEY));
console.log('PASS exploration save, 66 fresh and 5 migrated deliveries, v2 restore, repair, storage failures');
