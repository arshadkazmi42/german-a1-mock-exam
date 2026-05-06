(function (global) {
  // Strict countdown timer. Cannot be paused or reset by the candidate.
  // onTick(remainingMs), onFinish() called when reaching 0.
  function start(durationMs, onTick, onFinish) {
    const endsAt = Date.now() + durationMs;
    let stopped = false;

    function tick() {
      if (stopped) return;
      const remaining = Math.max(0, endsAt - Date.now());
      onTick && onTick(remaining);
      if (remaining <= 0) {
        stopped = true;
        onFinish && onFinish();
        return;
      }
      setTimeout(tick, 250);
    }
    tick();

    return { cancel: () => { stopped = true; } };
  }

  function format(ms) {
    const total = Math.ceil(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  global.Timer = { start, format };
})(window);
