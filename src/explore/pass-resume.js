/**
 * Restore a freshly planned passage after a successful earlier sampling.
 * `seen` is the exact prior progress mask for this session (1 or 3).
 * The previous sample is the departure point; this function never samples
 * the next point itself.
 */
export function resumePass(pass, seen) {
  if (!pass || (seen !== 1 && seen !== 3) || !Number.isInteger(seen)) return pass;
  if (!Number.isInteger(pass.mask) || (pass.mask & seen) !== seen) return pass;

  const index = seen === 1 ? 1 : 2;
  const previousSample = pass.at(index - 1);
  const nextSample = pass.at(index);
  pass.seen = seen;
  pass.index = index;
  pass.startedAt = previousSample.clone();
  pass.aim = nextSample.sub(previousSample).normalize();
  return pass;
}
