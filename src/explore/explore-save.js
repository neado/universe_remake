import { ExpeditionLedger } from '../expedition-ledger.js';
import {
  advanceSupplyRoute, HOMEPORT_COLONY_ID, importLegacyExploreToLedger,
  LEGACY_DELIVERY_MIGRATED_FLAG, LEGACY_DELIVERY_ORDER_ID, mirrorLedgerToLegacyExplore,
} from '../save-bridge.js';
import { STAMP_CATALOG } from './sightseeing-manager.js';

// The ledger owns progress. The three-field v1 projection remains readable
// by older builds, including when the user returns through a standalone page.
export function createExploreLedger({ initialSystemId, ...options } = {}) {
  const ledger = new ExpeditionLedger(options);
  const migration = importLegacyExploreToLedger(ledger, {
    allowedStampIds: STAMP_CATALOG.map(stamp => stamp.id),
  });
  // Establish v2 before projecting a damaged or completely empty v1 archive.
  if (initialSystemId) ledger.visit('explore-system:' + initialSystemId);
  return { ledger, migration };
}

export function projectExploreArchive(ledger, previous, exploreKey) {
  // Only publish a receipt after the ledger write succeeds. A quota error
  // must not turn an in-memory settlement into a second award on reload.
  const storage = {
    getItem: () => JSON.stringify(previous),
    setItem(key, json) {
      if (ledger.persistent && json !== ledger.storage.getItem(key)) ledger.storage.setItem(key, json);
    },
  };
  return mirrorLedgerToLegacyExplore(ledger, { storage, exploreKey }).payload;
}

export function serviceSupplyDock(ledger, port) {
  const { supplies, colonies } = ledger.state;
  // A new player's first mirrored "delivered" is not an unclaimed v1 order.
  // Reserve the same durable marker that a migrated v1 delivery receives.
  const nativeDelivery = port === 'homeport' && supplies.activeOrder && supplies.activeOrder.id !== LEGACY_DELIVERY_ORDER_ID;
  if (nativeDelivery &&
      !colonies[HOMEPORT_COLONY_ID]?.facilities.includes(LEGACY_DELIVERY_MIGRATED_FLAG)) {
    ledger.recordColonyProgress(HOMEPORT_COLONY_ID, { facilities: [LEGACY_DELIVERY_MIGRATED_FLAG] });
  }
  const result = advanceSupplyRoute(ledger, { port, mirrorStorage: null });
  return result.action === 'noop' ? null : result;
}
