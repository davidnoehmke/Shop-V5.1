export type CommerceAdapterName = 'shopify' | 'stripe';

export type CheckoutLineInput = {
  variant_id?: string | null;
  sku?: string | null;
  handle?: string | null;
  variant_title?: string | null;
  quantity: number;
};

type CartMerchandise = {
  sku?: string | null;
  title?: string | null;
  product?: {handle?: string | null} | null;
};

type CartLineLike = {
  quantity?: number | null;
  merchandise?: CartMerchandise | null;
  parentRelationship?: {parent?: {id?: string} | null} | null;
};

type CartLike = {
  lines?: {nodes?: CartLineLike[] | null} | null;
} | null;

export function resolveCommerceAdapter(value: unknown): CommerceAdapterName {
  return value === 'stripe' ? 'stripe' : 'shopify';
}

export function checkoutPath(locale: 'de' | 'en', adapter: CommerceAdapterName) {
  if (adapter === 'stripe') return locale === 'en' ? '/en/checkout' : '/checkout';
  return null;
}

export function cartLinesToCheckoutItems(cart: CartLike): CheckoutLineInput[] {
  const nodes = cart?.lines?.nodes ?? [];
  return nodes.flatMap((line) => {
    if (line.parentRelationship?.parent?.id) return [];
    const quantity = Number(line.quantity);
    const handle = line.merchandise?.product?.handle?.trim() || '';
    const sku = line.merchandise?.sku?.trim() || '';
    const variantTitle = line.merchandise?.title?.trim() || '';
    if (!Number.isInteger(quantity) || quantity < 1 || (!sku && !handle)) return [];
    return [{
      sku: sku || null,
      handle: handle || null,
      variant_title: variantTitle || null,
      quantity,
    }];
  });
}

export function checkoutCopy(locale: 'de' | 'en') {
  if (locale === 'en') {
    return {
      handoffTitle: 'Continue to payment',
      handoffBody:
        'You will continue to our secure payment page. We check prices and availability first, then you can enter your shipping details.',
      handoffAction: 'Continue to secure payment',
      handoffBack: 'Back to cart',
      successTitle: 'Thank you',
      successBody:
        'We received your payment and are confirming it now. Your order counts as paid only after that confirmation is complete.',
      successHint: 'You can close this page. We will keep you posted by email.',
      cancelTitle: 'Payment cancelled',
      cancelBody:
        'No payment was taken. Your cart is still here, and you can try again whenever you are ready.',
      cancelAction: 'Return to cart',
      errorBody: 'Checkout is temporarily unavailable. Please try again in a moment.',
    };
  }
  return {
    handoffTitle: 'Weiter zur Zahlung',
    handoffBody:
      'Du kommst gleich zur sicheren Zahlung. Preise und Verfügbarkeit prüfen wir vorher. Danach kannst du deine Lieferadresse angeben.',
    handoffAction: 'Weiter zur sicheren Zahlung',
    handoffBack: 'Zurück zum Warenkorb',
    successTitle: 'Danke dir',
    successBody:
      'Wir haben deine Zahlung erhalten und bestätigen sie gerade. Deine Bestellung gilt erst als bezahlt, wenn diese Prüfung abgeschlossen ist.',
    successHint: 'Du kannst diese Seite schließen. Wir halten dich per E-Mail auf dem Laufenden.',
    cancelTitle: 'Zahlung abgebrochen',
    cancelBody:
      'Es wurde nichts abgebucht. Dein Warenkorb bleibt erhalten. Du kannst es jederzeit noch einmal versuchen.',
    cancelAction: 'Zurück zum Warenkorb',
    errorBody: 'Die Zahlung ist gerade nicht erreichbar. Bitte versuche es in einem Moment erneut.',
  };
}
