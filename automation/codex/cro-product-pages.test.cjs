const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const read = (path) => fs.readFileSync(path, 'utf8');

test('both product templates keep a sticky mobile add-to-cart and buy-box trust line', () => {
  const lighting = read('sections/leaferservice-product.liquid');
  const standard = read('sections/main-product.liquid');

  assert.match(lighting, /class="ls-product__mobile-buy" data-mobile-buy>/);
  assert.doesNotMatch(lighting, /data-mobile-buy hidden/);
  assert.match(lighting, /ls-product__buy-trust/);
  assert.match(lighting, /product\.trust\.shipping/);
  assert.match(standard, /class="main-product__dock"/);
  assert.match(standard, /main-product__reassurance/);
  assert.match(standard, /product\.trust\.shipping/);
});

test('product buy boxes and cart expose shipping costs, payment icons and express checkout', () => {
  const lighting = read('sections/leaferservice-product.liquid');
  const standard = read('sections/main-product.liquid');
  const cart = read('sections/main-cart.liquid');
  const footer = read('sections/footer.liquid');
  const shipping = read('snippets/leaf-shipping-notice.liquid');
  const icons = read('snippets/leaf-payment-icons.liquid');

  for (const source of [lighting, standard]) {
    assert.match(source, /\{\{\s*form\s*\|\s*payment_button\s*\}\}/);
    assert.match(source, /render 'leaf-shipping-notice'/);
    assert.match(source, /render 'leaf-payment-icons'/);
  }

  assert.match(cart, /render 'leaf-shipping-notice', cart_mode: true/);
  assert.match(cart, /render 'leaf-payment-icons'/);
  assert.match(cart, /render 'leaf-christmas-cart-hint'/);
  assert.match(footer, /render 'leaf-payment-icons'/);
  assert.match(shipping, /shipping_notice\.cost/);
  assert.match(shipping, /assign shipping_policy_url = '\/pages\/versandrichtlinie'/);
  assert.match(shipping, /render 'leaf-localized-url', url: shipping_policy_url/);
  assert.doesNotMatch(shipping, /shop\.shipping_policy\.url|\/policies\/shipping-policy/);
  assert.match(icons, /shop\.enabled_payment_types/);
  assert.match(icons, /payment_type_svg_tag/);
});

test('loyalty placeholder guard and date-gated Christmas cart hint stay defensive', () => {
  const layout = read('layout/theme.liquid');
  const guard = read('assets/leaf-cro-quick-wins.js');
  const hint = read('snippets/leaf-christmas-cart-hint.liquid');
  const de = JSON.parse(read('locales/de.default.json').replace(/^\s*\/\*[\s\S]*?\*\//, ''));
  const en = JSON.parse(read('locales/en.json').replace(/^\s*\/\*[\s\S]*?\*\//, ''));

  assert.match(layout, /leaf-cro-quick-wins\.css/);
  assert.match(layout, /leaf-cro-quick-wins\.js/);
  assert.match(guard, /\{points\}/);
  assert.match(guard, /data-leaf-untranslated-points/);
  assert.match(guard, /document\.querySelectorAll\('\[data-leaf-untranslated-points\]'\)/);
  assert.match(guard, /characterData: true/);
  assert.match(guard, /syncPointsGuard\(\);/);
  assert.match(guard, /script, style, noscript, template/);
  assert.match(hint, /2026-12-24/);
  assert.match(hint, /2026-12-26/);
  assert.match(hint, /cart\.christmas_hint/);
  assert.equal(de.shipping_notice.cost, 'Versandkosten richten sich nach Lieferland und Versandgewicht. Die Preise für deinen Warenkorb werden vor dem Kauf im Checkout angezeigt.');
  assert.equal(en.shipping_notice.cost, 'Shipping costs depend on the destination and shipping weight. The shipping costs for your cart are shown at checkout before you purchase.');
  assert.match(de.cart.christmas_hint, /WEIHNACHTEN20/);
  assert.equal(de.product.trust.shipping.includes('Arnsberg'), true);
  assert.equal(en.product.trust.payment.toLowerCase().includes('shopify'), true);
});
