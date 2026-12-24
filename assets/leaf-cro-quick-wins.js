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
      if (host) hosts.add(host);
    }

    hosts.forEach((host) => {
      const widget = host.closest('.honeypop-pp, .honeypop-cp, .honeypop-pp-text, [data-el-preview]') || host;
      widget.setAttribute('data-leaf-untranslated-points', 'true');
      widget.setAttribute('hidden', '');
    });
  };

  const restoreTranslatedPoints = (root = document.body) => {
    if (!root?.querySelectorAll) return;
    root.querySelectorAll('[data-leaf-untranslated-points]').forEach((node) => {
      if ((node.textContent || '').includes(PLACEHOLDER)) return;
      node.removeAttribute('data-leaf-untranslated-points');
      node.removeAttribute('hidden');
    });
  };

  const syncPointsGuard = (root = document.body) => {
    restoreTranslatedPoints(root);
    hideUntranslatedPoints(root);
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

    const observer = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (node.nodeType === Node.TEXT_NODE && (node.nodeValue || '').includes(PLACEHOLDER)) {
            syncPointsGuard(node.parentElement || document.body);
          } else if (node.nodeType === Node.ELEMENT_NODE) {
            syncPointsGuard(node);
          }
        });
        if (record.type === 'characterData' && (record.target.nodeValue || '').includes(PLACEHOLDER) === false) {
          syncPointsGuard(record.target.parentElement || document.body);
        }
      }
    });

    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
