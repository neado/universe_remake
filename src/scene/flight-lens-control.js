import { FLIGHT_LENSES } from './flight-lens.js';

// Both shells expose the same cameras without changing C, V or the bridge.
export function bindFlightLens(lens) {
  const select = document.getElementById('flight-lens');
  for (const [i,name] of FLIGHT_LENSES.entries()) select.add(new Option(name,String(i)));
  select.addEventListener('change',()=>{
    lens.setMode(select.selectedIndex);
    select.blur();
  });
  return {
    sync(available) {
      select.hidden=!available;
      if (select.selectedIndex!==lens.mode) select.selectedIndex=lens.mode;
    },
    key(event) {
      if (event.code!=='KeyC' || !event.shiftKey || event.ctrlKey || event.metaKey || event.altKey
          || event.isComposing || event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return false;
      event.preventDefault();
      if (!event.repeat) lens.setMode((lens.mode+1)%FLIGHT_LENSES.length);
      return true;
    },
  };
}
