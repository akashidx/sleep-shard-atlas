(() => {
  'use strict';
  const panel = document.getElementById('explore');
  const btn = document.getElementById('expandchart');
  const label = btn.querySelector('span');
  const siblings = [];
  let scrollBack = 0;
  let on = false;

  // The fixed-panel fallback also needs a keyboard boundary in browsers
  // without element fullscreen support.
  function isolate() {
    for (let el = panel; el && el !== document.body; el = el.parentElement) {
      for (const child of el.parentElement.children) {
        if (child !== el && !child.inert && !child.matches('script,style')) {
          siblings.push(child);
          child.inert = true;
        }
      }
    }
  }
  function paint(next) {
    if (next === on) return;
    on = next;
    panel.classList.toggle('focuschart', on);
    document.body.classList.toggle('chart-open', on);
    btn.setAttribute('aria-pressed', String(on));
    label.textContent = on ? '退出放大' : '放大图表';
    if (on) {
      isolate();
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.scrollTop = 0;
    } else {
      siblings.splice(0).forEach(el => { el.inert = false; });
      panel.removeAttribute('role');
      panel.removeAttribute('aria-modal');
      requestAnimationFrame(() => {
        if (!on && panel.getClientRects().length) window.scrollTo({ top: scrollBack, behavior: 'instant' });
      });
    }
    btn.focus({preventScroll:true});
    window.dispatchEvent(new Event('resize'));
  }
  function closeView() {
    paint(false);
    if (document.fullscreenElement === panel) document.exitFullscreen().catch(() => {});
  }
  btn.addEventListener('click', () => {
    if (on) return closeView();
    scrollBack = window.scrollY;
    paint(true);
    if (panel.requestFullscreen) panel.requestFullscreen().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && on) paint(false);
    else if (document.fullscreenElement === panel && !on) closeView();
  });
  document.addEventListener('keydown', e => {
    if (!on) return;
    if (e.key === 'Escape') { e.preventDefault(); closeView(); }
    if (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    if (e.key === 'Tab') {
      const items = [...panel.querySelectorAll('button, select, [tabindex]')]
        .filter(el => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length);
      const first = items[0], last = items.at(-1);
      if (document.activeElement === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    }
  }, true);
  new MutationObserver(() => { if (on && panel.hidden) closeView(); })
    .observe(panel, {attributes:true, attributeFilter:['hidden']});
})();
