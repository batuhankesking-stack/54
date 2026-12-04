// Mobile-First Multi-Touch Joystick + Look + PC Fallback Controls
window.BackroomsControls = (function () {
  const state = {
    moveX: 0,
    moveZ: 0,
    yaw: 0,
    pitch: 0,
    crouch: false,
    sprint: false,
    jumpPressed: false,
    sensitivity: 1.2
  };

  const keys = {};
  let joyTouchId = null;
  let lookTouchId = null;
  let joyOrigin = { x: 0, y: 0 };
  let lookLast = { x: 0, y: 0 };

  let joyBaseEl, joyStickEl, crouchBtn, sprintBtn, jumpBtn;

  function init(canvasContainer) {
    const joyZone = document.getElementById('joystick-zone');
    const lookZone = document.getElementById('look-zone');
    joyBaseEl = document.getElementById('joystick-base');
    joyStickEl = document.getElementById('joystick-stick');
    crouchBtn = document.getElementById('btn-crouch');
    sprintBtn = document.getElementById('btn-sprint');
    jumpBtn = document.getElementById('btn-jump');

    // Touch Joystick (Left)
    joyZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      window.BackroomsAudio.ensure();
      if (joyTouchId !== null) return;
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      const rect = joyBaseEl.getBoundingClientRect();
      joyOrigin.x = rect.left + rect.width / 2;
      joyOrigin.y = rect.top + rect.height / 2;
      updateJoy(t.clientX, t.clientY);
    }, { passive: false });

    joyZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) {
          updateJoy(t.clientX, t.clientY);
        }
      }
    }, { passive: false });

    const endJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) {
          joyTouchId = null;
          state.moveX = 0;
          state.moveZ = 0;
          joyStickEl.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    joyZone.addEventListener('touchend', endJoy);
    joyZone.addEventListener('touchcancel', endJoy);

    // Touch Look (Right)
    lookZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      window.BackroomsAudio.ensure();
      if (lookTouchId !== null) return;
      const t = e.changedTouches[0];
      lookTouchId = t.identifier;
      lookLast.x = t.clientX;
      lookLast.y = t.clientY;
    }, { passive: false });

    lookZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouchId) {
          const dx = t.clientX - lookLast.x;
          const dy = t.clientY - lookLast.y;
          lookLast.x = t.clientX;
          lookLast.y = t.clientY;
          const sens = 0.0042 * state.sensitivity;
          state.yaw -= dx * sens;
          state.pitch = Math.max(-1.25, Math.min(1.25, state.pitch - dy * sens));
        }
      }
    }, { passive: false });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouchId) {
          lookTouchId = null;
        }
      }
    };
    lookZone.addEventListener('touchend', endLook);
    lookZone.addEventListener('touchcancel', endLook);

    // Mobile Action Buttons
    crouchBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      window.BackroomsAudio.ensure();
      toggleCrouch();
    });

    sprintBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      state.sprint = true;
      sprintBtn.classList.add('active');
    }, { passive: false });
    const endSprint = (e) => {
      e.preventDefault();
      state.sprint = false;
      sprintBtn.classList.remove('active');
    };
    sprintBtn.addEventListener('touchend', endSprint);
    sprintBtn.addEventListener('touchcancel', endSprint);
    sprintBtn.addEventListener('mousedown', () => { state.sprint = true; sprintBtn.classList.add('active'); });
    sprintBtn.addEventListener('mouseup', () => { state.sprint = false; sprintBtn.classList.remove('active'); });

    jumpBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      state.jumpPressed = true;
    }, { passive: false });
    jumpBtn.addEventListener('click', () => { state.jumpPressed = true; });

    // PC PointerLock & Mouse Look
    lookZone.addEventListener('click', () => {
      window.BackroomsAudio.ensure();
      if (document.pointerLockElement !== canvasContainer && !('ontouchstart' in window)) {
        canvasContainer.requestPointerLock?.();
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === canvasContainer) {
        const sens = 0.0022 * state.sensitivity;
        state.yaw -= e.movementX * sens;
        state.pitch = Math.max(-1.25, Math.min(1.25, state.pitch - e.movementY * sens));
      }
    });

    // PC Keyboard
    window.addEventListener('keydown', (e) => {
      keys[e.code] = true;
      if (e.code === 'KeyC' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
        toggleCrouch();
      }
      if (e.code === 'Space') {
        state.jumpPressed = true;
      }
    });
    window.addEventListener('keyup', (e) => {
      keys[e.code] = false;
    });
  }

  function updateJoy(cx, cy) {
    const maxR = 44;
    let dx = cx - joyOrigin.x;
    let dy = cy - joyOrigin.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joyStickEl.style.transform = `translate(${dx}px, ${dy}px)`;
    state.moveX = dx / maxR;
    state.moveZ = dy / maxR;
  }

  function toggleCrouch() {
    state.crouch = !state.crouch;
    crouchBtn.classList.toggle('active', state.crouch);
    window.BackroomsAudio.playHideToggle(state.crouch);
  }

  function setSensitivity(v) {
    state.sensitivity = v;
  }

  function sampleInput() {
    let kx = 0;
    let kz = 0;
    if (keys['KeyW'] || keys['ArrowUp']) kz -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) kz += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) kx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) kx += 1;

    const mx = Math.abs(kx) > 0.05 ? kx : state.moveX;
    const mz = Math.abs(kz) > 0.05 ? kz : state.moveZ;
    const sprint = state.sprint || !!keys['ShiftLeft'] || !!keys['ShiftRight'];
    const jump = state.jumpPressed;
    state.jumpPressed = false;

    return {
      moveX: mx,
      moveZ: mz,
      yaw: state.yaw,
      pitch: state.pitch,
      crouch: state.crouch,
      sprint,
      jump
    };
  }

  return {
    init,
    toggleCrouch,
    setSensitivity,
    sampleInput
  };
})();
