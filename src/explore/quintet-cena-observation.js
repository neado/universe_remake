// Render-space centers of the five procedural nuclei and the gas ridge.
// The sky ID mapping follows the Webb release orientation; not a WCS solution.
export const QUINTET_LOCATORS = Object.freeze([
  {
    'key': 'front',
    'symbol': 'foreground',
    'label': 'NGC 7320 · 前景',
    'x': -0.45,
    'y': 0.19,
    'detail': '左侧散斑星盘是 NGC 7320，距地球约 4,000 万光年，只是在视线上与约 2.9 亿光年外的星系群重叠，并未参与碰撞。'
  },
  {
    'key': 'group7317',
    'symbol': 'group7317',
    'label': 'NGC 7317 · 群成员',
    'x': -0.12,
    'y': -0.56,
    'detail': '下方近圆的亮核是 NGC 7317，属于较远的紧凑星系群。它不在画面中间那条明亮的冲击脊上。'
  },
  {
    'key': 'group7318a',
    'symbol': 'group7318a',
    'label': 'NGC 7318A · 群成员',
    'x': 0.21,
    'y': -0.13,
    'detail': '中央近邻双核中，右下是 NGC 7318A。它和左上方的 NGC 7318B 是两个星系，不是同一星系的双核。'
  },
  {
    'key': 'intruder7318b',
    'symbol': 'intruder7318b',
    'label': 'NGC 7318B · 闯入星系',
    'x': 0.06,
    'y': 0.015,
    'detail': '中央近邻双核中，左上是 NGC 7318B。它高速掠过星系群内部的稀薄气体，在邻近区域激起冲击波。'
  },
  {
    'key': 'agn7319',
    'symbol': 'agn7319',
    'label': 'NGC 7319 · 活跃星系核',
    'x': 0.3,
    'y': 0.46,
    'detail': '上方的 NGC 7319 带有受吸积供能的活跃星系核。其亮核与下方 7318B 附近的延展冲击脊不是同一结构。'
  },
  {
    'key': 'shock',
    'symbol': 'shockAnchor',
    'label': '星系间冲击脊',
    'x': 0.16,
    'y': 0.21,
    'detail': '冲击脊位于中央星系对与 NGC 7319 之间。韦布在这里分辨出受激发的分子氢；弧形标记只是定位示意，不表示冲击范围。'
  }
].map(({ key, symbol, label, x, y, detail }, i) =>
  Object.freeze({ mode: i + 1, key, symbol, label, x, y, detail })));

export const CENA_MIRI_DESCRIPTION = '韦布 MIRI 中红外示意（假色）。沿原先的暗尘带寻找发亮的平行四边形边缘，再观察核心两侧较淡的 S 形尘丝。颜色与亮度不是实测通量。';

let active = null;

function clearObservation() {
  if (!active) return;
  const previous = active;
  active = null;
  previous.uniform.value = 0;
  previous.control.removeEventListener(previous.event, previous.onChange);
  previous.control.removeEventListener('keydown', keepNativeKeys);
  previous.control.remove();
}

function keepNativeKeys(event) {
  // The astronomy viewer also binds arrow and space to flight. Let native
  // select/keyboard activation work without moving the ship or the view.
  // Leave Escape available for the viewer when focused on the button.
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.code)) {
    event.stopPropagation();
  }
}

export function syncQuintetCenaObservation(targetId) {
  if (active && active.targetId !== targetId) clearObservation();
}

export function addQuintetCenaObservation(target, choices, description) {
  clearObservation();
  const isQuintet = target?.id === 'obs-stephan';
  const isCena = target?.id === 'obs-cena';
  if (!choices || !description || (!isQuintet && !isCena)) return;
  const uniform = target.mesh?.material?.uniforms?.[isQuintet ? 'uQuintetLocate' : 'uCenaBand'];
  if (!uniform) return;

  const doc = choices.ownerDocument;
  const control = doc.createElement(isQuintet ? 'select' : 'button');
  control.className = 'btn-ghost';
  control.setAttribute('aria-label', isQuintet ? '辨认五重星系的成员与冲击脊' : 'MIRI 中红外对照');
  control.dataset.galaxyProbe = isQuintet ? 'quintet' : 'cena';
  uniform.value = 0;
  let event, onChange;
  if (isQuintet) {
    for (const { mode, label } of [{ mode: 0, label: '辨认成员和冲击脊…' }, ...QUINTET_LOCATORS]) {
      const option = doc.createElement('option');
      option.value = String(mode);
      option.textContent = label;
      control.appendChild(option);
    }
    control.value = '0';
    event = 'change';
    onChange = () => {
      if (active?.control !== control) return;
      const locator = QUINTET_LOCATORS.find(({ mode }) => mode === Number(control.value));
      uniform.value = locator?.mode ?? 0;
      description.textContent = locator ? locator.detail : target.desc;
    };
  } else {
    control.type = 'button';
    control.textContent = 'MIRI 中红外对照';
    control.setAttribute('aria-pressed', 'false');
    event = 'click';
    onChange = () => {
      if (active?.control !== control) return;
      uniform.value = 1 - uniform.value;
      control.setAttribute('aria-pressed', String(uniform.value === 1));
      description.textContent = uniform.value ? CENA_MIRI_DESCRIPTION : target.desc;
    };
  }
  active = { targetId: target.id, control, uniform, event, onChange };
  control.addEventListener(event, onChange);
  control.addEventListener('keydown', keepNativeKeys);
  choices.appendChild(control);
}
