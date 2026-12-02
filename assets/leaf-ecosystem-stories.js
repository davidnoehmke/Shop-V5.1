(() => {
  'use strict';

  function setup(root) {
    if (root.dataset.bound) return;
    root.dataset.bound = 'yes';
    const stops = [...root.querySelectorAll('[data-leaf-region]')];
    const previous = root.querySelector('[data-leaf-prev]');
    const next = root.querySelector('[data-leaf-next]');
    const progress = root.querySelector('[data-leaf-progress]');
    const english = root.lang === 'en';
    const globe = document.getElementById('leaf-nature-explorer');
    let index = 0;

    function selectStop(id, syncGlobe = true) {
      const match = stops.findIndex(button => button.dataset.leafRegion === id);
      if (match < 0) return;
      index = match;
      stops.forEach((button, position) => button.setAttribute('aria-pressed', String(position === index)));
      root.querySelectorAll('[data-leaf-story]').forEach(panel => {
        panel.hidden = panel.dataset.leafStory !== id;
      });
      root.querySelectorAll('[data-leaf-photo]').forEach(photo => {
        photo.hidden = photo.dataset.leafPhoto !== id;
      });
      previous.disabled = index === 0;
      next.disabled = index === stops.length - 1;
      progress.textContent = english ? `Stop ${index + 1} of ${stops.length}` : `Station ${index + 1} von ${stops.length}`;
      if (syncGlobe && globe) {
        globe.dataset.selectedRegion = id;
        globe.shadowRoot?.querySelector('#regions button[data-id="' + id + '"]')?.click();
      }
    }

    function selectLayer(id) {
      root.querySelectorAll('[data-leaf-layer]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.leafLayer === id));
      });
      root.querySelectorAll('[data-leaf-text]').forEach(panel => {
        panel.hidden = panel.dataset.leafText !== id;
      });
    }

    stops.forEach(button => button.addEventListener('click', () => selectStop(button.dataset.leafRegion)));
    root.querySelectorAll('[data-leaf-layer]').forEach(button => {
      button.addEventListener('click', () => selectLayer(button.dataset.leafLayer));
    });
    previous.addEventListener('click', () => {
      selectStop(stops[index - 1].dataset.leafRegion);
      if (previous.disabled) stops[index].focus();
    });
    next.addEventListener('click', () => {
      selectStop(stops[index + 1].dataset.leafRegion);
      if (next.disabled) stops[index].focus();
    });
    root.querySelector('[data-leaf-on-globe]').addEventListener('click', () => selectStop(stops[index].dataset.leafRegion));
    globe?.addEventListener('leaf:nature-region-change', event => selectStop(event.detail.regionId, false));
    const requested = new URLSearchParams(location.search).get('habitat');
    const deepLink = stops.some(button => button.dataset.leafRegion === requested);
    selectStop(deepLink ? requested : stops[0].dataset.leafRegion, deepLink);
  }

  function init() {
    document.querySelectorAll('[data-leaf-ecosystems]').forEach(setup);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, {once: true});
  } else {
    init();
  }
  document.addEventListener('shopify:section:load', init);
})();
