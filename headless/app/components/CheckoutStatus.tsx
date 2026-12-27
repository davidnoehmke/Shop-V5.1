import {Link} from 'react-router';
import {checkoutCopy} from '~/lib/commerce/adapter';

export function CheckoutStatus({
  locale,
  kind,
  error,
}: {
  locale: 'de' | 'en';
  kind: 'handoff' | 'success' | 'cancel';
  error?: string | null;
}) {
  const copy = checkoutCopy(locale);
  const cartPath = locale === 'en' ? '/en/cart' : '/cart';
  const title =
    kind === 'success' ? copy.successTitle : kind === 'cancel' ? copy.cancelTitle : copy.handoffTitle;
  const body =
    kind === 'success' ? copy.successBody : kind === 'cancel' ? copy.cancelBody : copy.handoffBody;

  return (
    <div className="checkout-status page-shell">
      <h1>{title}</h1>
      <p>{error ? copy.errorBody : body}</p>
      {kind === 'success' && !error ? <p>{copy.successHint}</p> : null}
      {kind === 'handoff' && !error ? (
        <form method="post">
          <button type="submit">{copy.handoffAction}</button>
        </form>
      ) : null}
      <p>
        <Link to={cartPath}>{kind === 'handoff' ? copy.handoffBack : copy.cancelAction}</Link>
      </p>
    </div>
  );
}
