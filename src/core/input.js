/**
 * Girdi toplama. Klavye, dokunmatik ve gamepad aynı soyut duruma yazar:
 * oyun mantığı girdinin nereden geldiğini bilmez.
 *
 * "Edge" (kenar) kavramı önemli: zıplama tuşa basılı tutulmakla değil,
 * basıldığı ilk kare ile tetiklenir. Aksi halde yere değer değmez
 * otomatik zıplama olur.
 */

export const input = {
  left: false,
  right: false,
  jump: false,
  jumpEdge: false,
  down: false,
  downEdge: false,
  anyEdge: false,
  pauseEdge: false,
};

const held = { left: false, right: false, jump: false, down: false };

function set(key, on) {
  if (key === "jump" && on && !held.jump) input.jumpEdge = true;
  if (key === "down" && on && !held.down) input.downEdge = true;
  if (on && !held[key]) input.anyEdge = true;
  held[key] = on;
  input[key] = on;
}

/** Her kareden sonra çağrılır — kenar bayrakları tek kare yaşar. */
export function consumeEdges() {
  input.jumpEdge = false;
  input.downEdge = false;
  input.anyEdge = false;
  input.pauseEdge = false;
}

export const isTouch =
  matchMedia("(hover:none)").matches || "ontouchstart" in window;

export function initKeyboard(onUnlock) {
  window.addEventListener("keydown", (e) => {
    const c = e.code;
    if (e.repeat) return;
    if (c === "ArrowLeft" || c === "KeyA") set("left", true);
    if (c === "ArrowRight" || c === "KeyD") set("right", true);
    if (c === "Space" || c === "ArrowUp" || c === "KeyW") {
      set("jump", true);
      e.preventDefault();
    }
    if (c === "ArrowDown" || c === "KeyS") {
      set("down", true);
      e.preventDefault();
    }
    if (c === "Escape" || c === "KeyP") input.pauseEdge = true;
    if (c === "Enter") input.anyEdge = true;
    onUnlock?.();
  });

  window.addEventListener("keyup", (e) => {
    const c = e.code;
    if (c === "ArrowLeft" || c === "KeyA") set("left", false);
    if (c === "ArrowRight" || c === "KeyD") set("right", false);
    if (c === "Space" || c === "ArrowUp" || c === "KeyW") set("jump", false);
    if (c === "ArrowDown" || c === "KeyS") set("down", false);
  });

  // Pencere odağı giderse basılı tuşlar takılı kalmasın
  window.addEventListener("blur", () => {
    set("left", false);
    set("right", false);
    set("jump", false);
    set("down", false);
  });
}

export function initTouch(onUnlock) {
  const bind = (el, key) => {
    if (!el) return;
    const on = (e) => {
      e.preventDefault();
      set(key, true);
      el.classList.add("on");
      onUnlock?.();
    };
    const off = (e) => {
      e.preventDefault();
      set(key, false);
      el.classList.remove("on");
    };
    el.addEventListener("touchstart", on, { passive: false });
    el.addEventListener("touchend", off, { passive: false });
    el.addEventListener("touchcancel", off, { passive: false });
    el.addEventListener("pointerdown", on);
    el.addEventListener("pointerup", off);
    el.addEventListener("pointerleave", off);
  };

  bind(document.getElementById("btn-left"), "left");
  bind(document.getElementById("btn-right"), "right");
  bind(document.getElementById("btn-jump"), "jump");

  // Mobil akıllı hareket: ekranda veya ZIPLA üstünde hızlı aşağı kaydırma = Buz Dalışı (0 ek tuş!)
  let swipeStartY = 0;
  let swipeStartT = 0;
  const onStart = (e) => {
    const t = e.touches?.[0];
    if (!t) return;
    swipeStartY = t.clientY;
    swipeStartT = performance.now();
  };
  const onMove = (e) => {
    if (!swipeStartT) return;
    const t = e.touches?.[0];
    if (!t) return;
    if (t.clientY - swipeStartY >= 36 && performance.now() - swipeStartT < 280) {
      input.downEdge = true;
      swipeStartT = 0;
    }
  };
  const onEnd = () => {
    swipeStartT = 0;
  };
  const cabinet = document.getElementById("cabinet");
  cabinet?.addEventListener("touchstart", onStart, { passive: true });
  cabinet?.addEventListener("touchmove", onMove, { passive: true });
  cabinet?.addEventListener("touchend", onEnd, { passive: true });
}

/**
 * Gamepad tarayıcıda olay yayınlamaz, her kare yoklanır.
 * Sol çubuk + D-pad yön, A/X zıplama, Start duraklatma.
 *
 * Gamepad durumu klavye/dokunmatikten AYRI tutulur ve sonunda OR'lanır.
 * Aynı bayrağa yazsalardı, kol takılıyken klavye her karede sıfırlanırdı.
 */
const padState = { left: false, right: false, jump: false, down: false };
let padJumpHeld = false;
let padDownHeld = false;
let padPauseHeld = false;

export function pollGamepad() {
  if (!navigator.getGamepads) return;

  let pad = null;
  for (const p of navigator.getGamepads()) {
    if (p && p.connected) {
      pad = p;
      break;
    }
  }

  if (!pad) {
    padState.left = padState.right = padState.jump = padState.down = false;
    padJumpHeld = padDownHeld = padPauseHeld = false;
  } else {
    const ax = pad.axes[0] || 0;
    const ay = pad.axes[1] || 0;
    padState.left = ax < -0.35 || !!pad.buttons[14]?.pressed;
    padState.right = ax > 0.35 || !!pad.buttons[15]?.pressed;

    const jump = !!(pad.buttons[0]?.pressed || pad.buttons[2]?.pressed);
    if (jump && !padJumpHeld) {
      input.jumpEdge = true;
      input.anyEdge = true;
    }
    padJumpHeld = jump;
    padState.jump = jump;

    const down = ay > 0.45 || !!pad.buttons[13]?.pressed;
    if (down && !padDownHeld) input.downEdge = true;
    padDownHeld = down;
    padState.down = down;

    const start = !!pad.buttons[9]?.pressed;
    if (start && !padPauseHeld) input.pauseEdge = true;
    padPauseHeld = start;
  }

  // Kaynakları birleştir: herhangi biri basılıysa yön basılıdır.
  input.left = held.left || padState.left;
  input.right = held.right || padState.right;
  input.jump = held.jump || padState.jump;
  input.down = held.down || padState.down;
}
