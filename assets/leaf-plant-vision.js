/* LEAFerservice Pflanzenanalyse camera widget (standalone). */
(() => {
  if (customElements.get('leaf-plant-vision')) return;

  const SESSION_KEY = 'leaf-plant-vision-session-v1';
  const IDS_KEY = 'leaf-plant-vision-ids-v1';
  const MAX_EDGE = 1280;
  const TARGET_BYTES = 800 * 1024;
  const MAX_DATA_URL = 1200000;
  const CATEGORIES = ['pest', 'nutrient_deficiency', 'disease', 'environment'];

  const randomToken = () => {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  };
  const readStore = (key, fallback) => {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
  };
  const writeStore = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } };

  const loadImage = (file) => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('invalid')); };
    img.src = url;
  });

  const dataUrlBytes = (dataUrl) => Math.floor((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);

  async function compress(file) {
    if (!file || !/^image\//.test(file.type || '')) throw new Error('invalid');
    let source;
    let width;
    let height;
    let release = () => {};
    if (typeof createImageBitmap === 'function') {
      try {
        source = await createImageBitmap(file, { imageOrientation: 'from-image' });
        width = source.width; height = source.height;
        release = () => source.close && source.close();
      } catch { source = null; }
    }
    if (!source) {
      const loaded = await loadImage(file);
      source = loaded.img; width = source.naturalWidth; height = source.naturalHeight;
      release = () => URL.revokeObjectURL(loaded.url);
    }
    try {
      if (!width || !height) throw new Error('invalid');
      let scale = Math.min(1, MAX_EDGE / Math.max(width, height));
      let quality = 0.82;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      let dataUrl = '';
      for (let attempt = 0; attempt < 8; attempt++) {
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
        dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrlBytes(dataUrl) <= TARGET_BYTES) break;
        if (quality > 0.6) quality -= 0.1; else scale *= 0.8;
      }
      if (!dataUrl.startsWith('data:image/jpeg;base64,')) throw new Error('invalid');
      if (dataUrl.length > MAX_DATA_URL) throw new Error('tooLarge');
      return dataUrl;
    } finally { release(); }
  }

  class LeafPlantVision extends HTMLElement {
    connectedCallback() {
      if (this.ready) return;
      this.ready = true;
      this.t = JSON.parse(this.querySelector('[data-pv-strings]').textContent);
      this.locale = this.dataset.locale === 'en' ? 'en' : 'de';
      this.root = this.dataset.root || '/';
      this.endpoint = this.dataset.endpoint;
      this.trigger = this.querySelector('[data-pv-open]');
      this.dialog = this.querySelector('[data-pv-dialog]');
      this.form = this.querySelector('[data-pv-form]');
      this.drop = this.querySelector('[data-pv-drop]');
      this.pick = this.querySelector('[data-pv-pick]');
      this.preview = this.querySelector('[data-pv-preview]');
      this.previewImg = this.querySelector('[data-pv-preview-img]');
      this.submit = this.querySelector('[data-pv-submit]');
      this.status = this.querySelector('[data-pv-status]');
      this.result = this.querySelector('[data-pv-result]');
      this.history = this.querySelector('[data-pv-history]');
      this.historyList = this.querySelector('[data-pv-history-list]');
      this.note = this.querySelector('[data-pv-note]');
      this.imageDataUrl = '';

      this.trigger.addEventListener('click', () => this.open());
      this.querySelector('[data-pv-close]').addEventListener('click', () => this.close());
      this.dialog.addEventListener('close', () => { this.trigger.setAttribute('aria-expanded', 'false'); this.trigger.focus({ preventScroll: true }); });
      this.dialog.addEventListener('click', (event) => { if (event.target === this.dialog) this.close(); });
      for (const input of this.querySelectorAll('input[type="file"]')) {
        input.addEventListener('change', () => { if (input.files && input.files[0]) this.selectFile(input.files[0]); input.value = ''; });
      }
      this.querySelector('[data-pv-remove]').addEventListener('click', () => this.clearImage());
      ['dragenter', 'dragover'].forEach((type) => this.drop.addEventListener(type, (e) => { e.preventDefault(); this.drop.classList.add('is-dragover'); }));
      ['dragleave', 'drop'].forEach((type) => this.drop.addEventListener(type, (e) => { e.preventDefault(); this.drop.classList.remove('is-dragover'); }));
      this.drop.addEventListener('drop', (e) => { const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (file) this.selectFile(file); });
      this.form.addEventListener('submit', (e) => { e.preventDefault(); this.analyze(); });
    }

    sessionToken() {
      let token = readStore(SESSION_KEY, '');
      if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(token)) { token = randomToken(); writeStore(SESSION_KEY, token); }
      return token;
    }

    open() {
      if (typeof this.dialog.showModal === 'function') this.dialog.showModal(); else this.dialog.setAttribute('open', '');
      this.trigger.setAttribute('aria-expanded', 'true');
      this.loadHistory();
    }

    close() { if (this.dialog.open) this.dialog.close(); }

    setStatus(message, isError) {
      this.status.textContent = message || '';
      this.status.classList.toggle('is-error', Boolean(isError));
    }

    async selectFile(file) {
      this.setStatus(this.t.preparing);
      try {
        this.imageDataUrl = await compress(file);
        this.previewImg.src = this.imageDataUrl;
        this.preview.hidden = false;
        this.pick.hidden = true;
        this.submit.disabled = false;
        this.setStatus('');
      } catch (error) {
        this.clearImage();
        this.setStatus(error && error.message === 'tooLarge' ? this.t.tooLarge : this.t.invalid, true);
      }
    }

    clearImage() {
      this.imageDataUrl = '';
      this.previewImg.removeAttribute('src');
      this.preview.hidden = true;
      this.pick.hidden = false;
      this.submit.disabled = true;
    }

    async call(payload) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 60000);
      try {
        const response = await fetch(this.endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...payload, locale: this.locale, sessionToken: this.sessionToken() }),
          signal: controller.signal,
        });
        let body = null;
        try { body = await response.json(); } catch { body = null; }
        return { status: response.status, body };
      } finally { clearTimeout(timer); }
    }

    async analyze() {
      if (!this.imageDataUrl || this.busy) return;
      this.busy = true;
      this.submit.disabled = true;
      this.result.hidden = true;
      this.setStatus(this.t.loading);
      try {
        const { status, body } = await this.call({ action: 'analyze', imageDataUrl: this.imageDataUrl, note: (this.note.value || '').slice(0, 400) });
        if (status === 429) { this.setStatus(this.t.rate, true); return; }
        if (!body || status >= 400) { this.setStatus(this.t.network, true); return; }
        this.setStatus('');
        if (body.id) {
          const ids = readStore(IDS_KEY, []).filter((id) => id !== body.id);
          ids.unshift(body.id);
          writeStore(IDS_KEY, ids.slice(0, 20));
        }
        this.renderResult(body);
        this.loadHistory();
      } catch { this.setStatus(this.t.network, true); }
      finally { this.busy = false; this.submit.disabled = !this.imageDataUrl; }
    }

    el(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined && text !== null) node.textContent = String(text);
      return node;
    }

    localPath(path) {
      if (typeof path !== 'string' || !/^\/(collections|pages)\/[a-z0-9-]+$/.test(path)) return null;
      const base = this.root.endsWith('/') ? this.root.slice(0, -1) : this.root;
      return base + path;
    }

    renderResult(data) {
      const out = this.result;
      out.replaceChildren();
      out.hidden = false;
      if (data.mode === 'awaiting_openai_key' || data.mode === 'analysis_unavailable') {
        out.append(this.el('p', 'leaf-plant-vision__notice', data.message || this.t.network));
        return;
      }
      const card = (title) => { const c = this.el('div', 'leaf-plant-vision__card'); if (title) c.append(this.el('h3', '', title)); out.append(c); return c; };

      const species = card(this.t.species);
      const row = this.el('div', 'leaf-plant-vision__species-row');
      const names = this.el('div');
      names.append(this.el('p', '', data.plant_common_name || this.t.unknownSpecies));
      if (data.plant_botanical_name) names.append(this.el('p', 'leaf-plant-vision__botanical', data.plant_botanical_name));
      if (typeof data.species_confidence === 'number') names.append(this.el('p', 'leaf-plant-vision__label', this.t.confidence + ': ' + Math.round(data.species_confidence * 100) + ' %'));
      const health = ['healthy', 'attention', 'critical', 'uncertain'].includes(data.health_status) ? data.health_status : 'uncertain';
      const badge = this.el('span', 'leaf-plant-vision__badge leaf-plant-vision__badge--' + health, this.t[health]);
      badge.setAttribute('aria-label', this.t.health + ': ' + this.t[health]);
      row.append(names, badge);
      species.append(row);

      if (data.summary) { const s = card(); s.append(this.el('p', '', data.summary)); s.append(this.el('p', 'leaf-plant-vision__disclaimer', this.t.disclaimer)); }

      if (Array.isArray(data.observations) && data.observations.length) {
        const obs = card(this.t.observations);
        const ul = this.el('ul', 'leaf-plant-vision__list');
        data.observations.forEach((o) => ul.append(this.el('li', '', o)));
        obs.append(ul);
      }

      const issues = Array.isArray(data.issues) ? data.issues : [];
      const problems = card(this.t.problems);
      if (!issues.length) problems.append(this.el('p', '', this.t.none));
      const severityLabel = { low: this.t.severityLow, medium: this.t.severityMedium, high: this.t.severityHigh };
      for (const category of CATEGORIES) {
        const group = issues.filter((i) => i && i.category === category);
        if (!group.length) continue;
        const wrap = this.el('div', 'leaf-plant-vision__group');
        wrap.append(this.el('h4', '', this.t[category]));
        for (const issue of group) {
          const head = this.el('p', '');
          head.append(this.el('strong', '', issue.title || ''));
          if (severityLabel[issue.severity]) head.append(this.el('span', 'leaf-plant-vision__severity', ' · ' + severityLabel[issue.severity]));
          wrap.append(head);
          for (const [label, list] of [[this.t.evidence, issue.visible_evidence], [this.t.actions, issue.immediate_actions]]) {
            if (!Array.isArray(list) || !list.length) continue;
            wrap.append(this.el('span', 'leaf-plant-vision__label', label));
            const ul = this.el('ul');
            list.forEach((item) => ul.append(this.el('li', '', item)));
            wrap.append(ul);
          }
        }
        problems.append(wrap);
      }

      const links = (Array.isArray(data.recommended_links) ? data.recommended_links : []).map((l) => ({ href: this.localPath(l && l.path), label: l && l.label })).filter((l) => l.href && l.label);
      if (links.length) {
        const lc = card(this.t.links);
        const wrap = this.el('div', 'leaf-plant-vision__links');
        links.forEach((l) => { const a = this.el('a', '', l.label); a.href = l.href; wrap.append(a); });
        lc.append(wrap);
      }

      const again = this.el('button', 'leaf-plant-vision__btn', this.t.again);
      again.type = 'button';
      again.addEventListener('click', () => { out.hidden = true; this.clearImage(); this.setStatus(''); });
      out.append(again);
      out.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    async loadHistory() {
      const ids = readStore(IDS_KEY, []).filter((id) => typeof id === 'string').slice(0, 20);
      if (!ids.length) { this.history.hidden = true; return; }
      try {
        const { status, body } = await this.call({ action: 'list_recent', ids });
        if (status !== 200 || !body || !Array.isArray(body.analyses)) return;
        this.historyList.replaceChildren();
        const order = new Map(ids.map((id, i) => [id, i]));
        const items = body.analyses.slice().sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99));
        for (const item of items) {
          const li = this.el('li');
          const btn = this.el('button');
          btn.type = 'button';
          const date = item.created_at ? new Date(item.created_at).toLocaleDateString(this.locale === 'en' ? 'en-GB' : 'de-DE') : '';
          btn.append(this.el('span', '', item.plant_common_name || item.plant_botanical_name || this.t.unknownSpecies), this.el('span', 'leaf-plant-vision__label', date));
          btn.addEventListener('click', async () => {
            const res = await this.call({ action: 'get_analysis', id: item.id });
            if (res.status === 200 && res.body) this.renderResult(res.body);
          });
          li.append(btn);
          this.historyList.append(li);
        }
        this.history.hidden = !items.length;
      } catch { /* history is optional */ }
    }
  }

  customElements.define('leaf-plant-vision', LeafPlantVision);
})();
