// A pointer owns one key. Two thumbs on the same control share its lifetime.
export function createScreenKeys(onChange) {
  const pointers = new Map();
  const keys = new Set();
  function release(id) {
    const code = pointers.get(id);
    if (!pointers.delete(id)) return;
    for (const other of pointers.values()) if (other === code) return;
    keys.delete(code);
    onChange(code, false);
  }
  function press(id, code) {
    if (pointers.get(id) === code) return;
    release(id);
    pointers.set(id, code);
    if (keys.has(code)) return;
    keys.add(code);
    onChange(code, true);
  }
  function clear() {
    for (const id of pointers.keys()) release(id);
  }
  return { keys, press, release, clear };
}
