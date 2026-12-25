import {redirect, useActionData, useLoaderData, useLocation} from 'react-router';
import type {Route} from './+types/checkout';
import {CheckoutStatus} from '~/components/CheckoutStatus';
import {resolveCommerceAdapter} from '~/lib/commerce/adapter';
import {checkoutItemsFromCart, createStripeCheckoutSession} from '~/lib/commerce/stripe.server';
import {assertSameOriginPost} from '~/lib/supabase-auth.server';

function localeFromPath(pathname: string): 'de' | 'en' {
  return pathname.startsWith('/en/') ? 'en' : 'de';
}

export const meta: Route.MetaFunction = ({location}) => {
  const locale = localeFromPath(location.pathname);
  return [{title: `${locale === 'en' ? 'Checkout' : 'Kasse'} | LEAFerservice`}];
};

export async function loader({request, context}: Route.LoaderArgs) {
  const locale = localeFromPath(new URL(request.url).pathname);
  const adapter = resolveCommerceAdapter(context.env.COMMERCE_ADAPTER);
  if (adapter !== 'stripe') {
    const cart = await context.cart.get();
    if (cart?.checkoutUrl) return redirect(cart.checkoutUrl);
    return redirect(locale === 'en' ? '/en/cart' : '/cart');
  }
  return {locale, error: null as string | null};
}

export async function action({request, context}: Route.ActionArgs) {
  assertSameOriginPost(request);
  const locale = localeFromPath(new URL(request.url).pathname);
  const adapter = resolveCommerceAdapter(context.env.COMMERCE_ADAPTER);
  if (adapter !== 'stripe') {
    return redirect(locale === 'en' ? '/en/cart' : '/cart');
  }

  try {
    const cart = await context.cart.get();
    const session = await createStripeCheckoutSession({
      env: context.env,
      lines: checkoutItemsFromCart(cart),
      locale,
    });
    return redirect(session.url);
  } catch {
    return {locale, error: 'checkout_failed'};
  }
}

export default function CheckoutRoute() {
  const data = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const locale = useLocation().pathname.startsWith('/en/') ? 'en' : 'de';
  if (data instanceof Response) return null;
  return (
    <CheckoutStatus
      locale={data.locale ?? locale}
      kind="handoff"
      error={actionData && !(actionData instanceof Response) ? actionData.error : data.error}
    />
  );
}
