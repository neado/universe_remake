// Player-piloted hulls share the flight adapter but keep distinct silhouettes,
// roles and handling. The values are game-space tuning, not physical claims.
export const SHIP_CATALOG = Object.freeze([
  Object.freeze({
    id: 'elysanthem', label: 'ELYSANTHEM', role: '综合下降艇',
    profile: Object.freeze({ speed: 1.00, turn: 1.00, strafe: 1.00, climb: 1.00 }),
    silhouette: 'pearl-wing',
  }),
  Object.freeze({
    id: 'nightwing', label: 'NIGHTWING', role: '高速截击艇',
    profile: Object.freeze({ speed: 1.28, turn: 1.26, strafe: .88, climb: .92 }),
    silhouette: 'low-wing',
  }),
  Object.freeze({
    id: 'solaris', label: 'SOLARIS', role: '长航程太阳帆艇',
    profile: Object.freeze({ speed: .88, turn: .78, strafe: 1.18, climb: 1.24 }),
    silhouette: 'solar-blade',
  }),
]);

export const SHIP_BY_ID = Object.freeze(Object.fromEntries(SHIP_CATALOG.map(ship => [ship.id, ship])));
export const SHIP_IDS = Object.freeze(SHIP_CATALOG.map(ship => ship.id));
export const shipProfile = id => SHIP_BY_ID[id]?.profile ?? SHIP_BY_ID.elysanthem.profile;
