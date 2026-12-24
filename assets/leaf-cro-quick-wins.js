(() => {
  const PLACEHOLDER = '{points}';
  const HINT_KEY = 'leaf-christmas-cart-hint-dismissed';

  const hideUntranslatedPoints = (root = document.body) => {
    if (!root) return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const hosts = new Set();

    while (walker.nextNode()) {
      const value = walker.currentNode.nodeValue || '';
      if (!value.includes(PLACEHOLDER)) continue;
      const host = walker.currentNode.parentElement;
      if (!host || host.closest('script, style, noscript, template')) continue;
      hosts.add(host);
    }

    hosts.forEach((host) => {
      const widget = host.closest('.honeypop-pp, .honeypop-cp, .honeypop-pp-text, [data-el-preview]') || host;
      widget.setAttribute('data-leaf-untranslated-points', 'true');
      widget.setAttribute('hidden', '');
    });
  };

  const restoreTranslatedPoints = () => {
    document.querySelectorAll('[data-leaf-untranslated-points]').forEach((node) => {
      if ((node.textContent || '').includes(PLACEHOLDER)) return;
      node.removeAttribute('data-leaf-untranslated-points');
      node.removeAttribute('hidden');
    });
  };

  const syncPointsGuard = () => {
    restoreTranslatedPoints();
    hideUntranslatedPoints(document.body);
  };

  const bindChristmasHint = () => {
    const hint = document.querySelector('[data-christmas-cart-hint]');
    if (!hint) return;

    try {
      if (sessionStorage.getItem(HINT_KEY) === '1') {
        hint.hidden = true;
        return;
      }
    } catch (error) {
      /* Keep the hint visible if storage is unavailable. */
    }

    hint.querySelector('[data-christmas-cart-hint-dismiss]')?.addEventListener('click', () => {
      hint.hidden = true;
      try {
        sessionStorage.setItem(HINT_KEY, '1');
      } catch (error) {
        /* Dismissal still hides the hint for this page view. */
      }
    });
  };

  const start = () => {
    syncPointsGuard();
    bindChristmasHint();

    const observer = new MutationObserver(() => {
      syncPointsGuard();
    });

    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
