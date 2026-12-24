(() => {
  const root = document.querySelector("[data-leaf-plant-substrate-advisor]");
  if (!root) return;

  const form = root.querySelector("[data-psa-form]");
  const chat = root.querySelector("[data-psa-chat]");
  const status = root.querySelector("[data-psa-status]");
  const result = root.querySelector("[data-psa-result]");
  const answerEl = root.querySelector("[data-psa-answer]");
  const followups = root.querySelector("[data-psa-followups]");
  const recs = root.querySelector("[data-psa-recs]");
  const cards = root.querySelector("[data-psa-cards]");
  const soil = root.querySelector("[data-psa-soil]");
  const locale = root.dataset.locale === "en" ? "en" : "de";
  const shopRoot = window.Shopify?.routes?.root || root.dataset.root || "/";
  const shopPrefix = shopRoot.endsWith("/") ? shopRoot : `${shopRoot}/`;
  const history = [];
  let profile = {};

  const money = (cents) => new Intl.NumberFormat(locale === "en" ? "en-IE" : "de-DE", {
    style: "currency",
    currency: "EUR"
  }).format((Number(cents) || 0) / 100);

  const productUrl = (handle) => `${shopPrefix}products/${encodeURIComponent(handle)}`;
  const productJs = (handle) => `${productUrl(handle)}.js`;
  const cartAdd = () => new URL(`${shopPrefix}cart/add.js`, window.location.origin);

  function setStatus(text) {
    status.textContent = text || "";
  }

  function readProfile() {
    const data = new FormData(form);
    return {
      plant: String(data.get("plant") || "").trim(),
      light: String(data.get("light") || "").trim(),
      potSize: String(data.get("potSize") || "").trim(),
      watering: String(data.get("watering") || "").trim(),
      issueOrGoal: String(data.get("issueOrGoal") || "").trim()
    };
  }

  async function consult(nextMessage) {
    const payload = {
      locale,
      profile,
      messages: history.slice()
    };
    if (nextMessage) {
      payload.messages.push({ role: "user", content: nextMessage });
    } else if (profile.issueOrGoal) {
      payload.messages.push({ role: "user", content: profile.issueOrGoal });
    }
    setStatus(root.dataset.labelLoading);
    const response = await fetch(root.dataset.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.answer) throw new Error(data.error || "advisor_failed");
    history.splice(0, history.length, ...payload.messages, { role: "assistant", content: data.answer });
    render(data);
    setStatus("");
  }

  function render(data) {
    result.hidden = false;
    answerEl.textContent = data.answer || "";
    followups.replaceChildren();
    (data.follow_up_questions || []).slice(0, 3).forEach((question) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = question;
      button.addEventListener("click", () => {
        chat.followUp.value = question;
        chat.followUp.focus();
      });
      followups.append(button);
    });
    renderSoil(data.soil_insight);
    renderRecommendations(data.recommendations || []);
  }

  function renderSoil(insight) {
    if (!insight || !insight.title) {
      soil.hidden = true;
      return;
    }
    soil.hidden = false;
    root.querySelector("[data-psa-soil-title]").textContent = insight.title;
    root.querySelector("[data-psa-soil-summary]").textContent = insight.summary || "";
    const link = root.querySelector("[data-psa-soil-link]");
    const slug = String(insight.nature_explorer_slug || "").replace(/[^a-z0-9-]/g, "");
    link.href = slug ? `${root.dataset.natureHref}#nature-lesson-${slug}` : root.dataset.natureHref;
  }

  async function renderRecommendations(items) {
    cards.replaceChildren();
    recs.hidden = items.length === 0;
    for (const item of items.slice(0, 4)) {
      const card = document.createElement("article");
      card.className = "leaf-psa__card";
      card.innerHTML = `<div class="leaf-psa__card-body"><p>${escapeHtml(item.title || item.handle)}</p></div>`;
      cards.append(card);
      try {
        const response = await fetch(productJs(item.handle), { headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error("missing");
        const product = await response.json();
        const variant = (product.variants || []).find((entry) => entry.available) || product.variants?.[0];
        const available = Boolean(product.available && variant?.available);
        const rawImage = product.featured_image || product.images?.[0] || "";
        const image = rawImage.startsWith("//") ? `https:${rawImage}` : rawImage;
        card.replaceChildren();
        if (image) {
          const img = document.createElement("img");
          img.src = image;
          img.alt = product.title || item.title || item.handle;
          img.loading = "lazy";
          img.addEventListener("error", () => img.remove());
          card.append(img);
        }
        const body = document.createElement("div");
        body.className = "leaf-psa__card-body";
        body.innerHTML = `
          <span class="leaf-psa__badge" data-available="${available}">${available ? root.dataset.labelAvailable : root.dataset.labelUnavailable}</span>
          <h3>${escapeHtml(product.title || item.title)}</h3>
          <p>${money(product.price)}</p>
          <p>${escapeHtml(item.reason || "")}</p>
          <p>${escapeHtml(item.usage_tip || "")}</p>
        `;
        const link = document.createElement("a");
        link.href = productUrl(item.handle);
        link.textContent = root.dataset.labelView;
        body.append(link);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "leaf-psa__submit";
        button.textContent = root.dataset.labelAdd;
        button.disabled = !available || !variant?.id;
        button.addEventListener("click", () => addToCart(variant.id, button));
        body.append(button);
        card.append(body);
      } catch {
        card.querySelector(".leaf-psa__card-body").innerHTML = `
          <h3>${escapeHtml(item.title || item.handle)}</h3>
          <p>${escapeHtml(item.reason || "")}</p>
          <p>${root.dataset.labelMissing}</p>
        `;
      }
    }
  }

  async function addToCart(variantId, button) {
    button.disabled = true;
    try {
      const response = await fetch(cartAdd(), {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        credentials: "same-origin",
        body: JSON.stringify({ id: variantId, quantity: 1 })
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.description || "cart_failed");
      button.textContent = root.dataset.labelAdded;
      document.dispatchEvent(new CustomEvent("leaf:cart-add-success", { detail: { variantId } }));
    } catch {
      button.disabled = false;
      setStatus(root.dataset.labelError);
    }
  }

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));
  }

  root.querySelectorAll("[data-psa-chip]").forEach((chip) => {
    chip.addEventListener("click", () => {
      form.plant.value = chip.dataset.value || "";
      root.querySelectorAll("[data-psa-chip]").forEach((item) => item.setAttribute("aria-pressed", String(item === chip)));
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    profile = readProfile();
    if (!profile.plant && !profile.issueOrGoal) {
      setStatus(root.dataset.labelError);
      return;
    }
    history.splice(0, history.length);
    form.querySelector("[type=submit]").disabled = true;
    try {
      await consult();
    } catch {
      setStatus(root.dataset.labelError);
    } finally {
      form.querySelector("[type=submit]").disabled = false;
    }
  });

  chat.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = String(chat.followUp.value || "").trim();
    if (!message) return;
    chat.querySelector("[type=submit]").disabled = true;
    try {
      await consult(message);
      chat.followUp.value = "";
    } catch {
      setStatus(root.dataset.labelError);
    } finally {
      chat.querySelector("[type=submit]").disabled = false;
    }
  });
})();
