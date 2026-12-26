/**
 * Pure orchestration for the Empire Core vertical slice.
 * No DOM, rendering, or Three.js dependencies.
 */
const STAGES = ['discovery', 'warp', 'arrival', 'takeover', 'scan', 'reward', 'next'];
const LABELS = Object.freeze({
  discovery: '发现', warp: '跃迁', arrival: '抵达', takeover: '接管',
  scan: '扫描', reward: '奖励', next: '下一站',
});

const copy = (value) => {
  if (value === undefined) return undefined;
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};

export function createEmpireCoreLoop({ ledger = {}, getNextStation = () => null, rewardResolver = () => null } = {}) {
  if (typeof getNextStation !== 'function') throw new TypeError('getNextStation must be a function');
  if (typeof rewardResolver !== 'function') throw new TypeError('rewardResolver must be a function');
  let stageIndex = 0;
  let payload = {};
  let rewardSettled = false;
  const processed = new Set();

  const state = () => ({
    stage: STAGES[stageIndex], label: LABELS[STAGES[stageIndex]],
    stageIndex, stages: STAGES.slice(), labels: { ...LABELS },
    ...copy(payload), rewardSettled, processedEvents: [...processed],
  });

  function dispatch(input, data = {}) {
    const event = typeof input === 'string' ? input : input?.type;
    const detail = typeof input === 'string' ? data : (input?.data ?? input?.payload ?? {});
    if (!STAGES.includes(event)) return { ok: false, status: 'rejected', reason: 'unknown-event', state: state() };
    if (processed.has(event)) return { ok: true, status: 'duplicate', event, state: state() };
    if (STAGES[stageIndex] !== event) {
      return { ok: false, status: 'rejected', reason: 'out-of-order', expected: STAGES[stageIndex], event, state: state() };
    }
    const nextPayload = copy(detail) || {};
    if (event === 'reward') {
      if (rewardSettled) return { ok: true, status: 'duplicate', event, state: state() };
      const reward = rewardResolver({ ...state(), ...nextPayload, ledger });
      nextPayload.reward = reward;
      rewardSettled = true;
      if (typeof ledger.settleReward === 'function') ledger.settleReward(reward);
      else if (typeof ledger.recordReward === 'function') ledger.recordReward(reward);
      else if (typeof ledger.addReward === 'function') ledger.addReward(reward);
      else ledger.rewards = (Number(ledger.rewards) || 0) + 1;
    }
    if (event === 'next') nextPayload.nextStation = getNextStation({ ...state(), ...nextPayload, ledger });
    // Keep both convenient flat fields and per-stage records for callbacks.
    payload = { ...payload, ...nextPayload, [event]: { ...nextPayload } };
    processed.add(event);
    if (stageIndex < STAGES.length - 1) stageIndex += 1;
    return { ok: true, status: 'advanced', event, state: state() };
  }

  return { dispatch, getState: state, snapshot: state, stages: STAGES.slice(), labels: { ...LABELS } };
}

export { STAGES as EMPIRE_CORE_STAGES, LABELS as EMPIRE_CORE_LABELS };
