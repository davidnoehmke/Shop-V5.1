import {useLocation} from 'react-router';
import type {Route} from './+types/checkout_.cancel';
import {CheckoutStatus} from '~/components/CheckoutStatus';

export const meta: Route.MetaFunction = ({location}) => {
  const english = location.pathname.startsWith('/en/');
  return [{title: `${english ? 'Payment cancelled' : 'Zahlung abgebrochen'} | LEAFerservice`}];
};

export default function CheckoutCancelRoute() {
  const locale = useLocation().pathname.startsWith('/en/') ? 'en' : 'de';
  return <CheckoutStatus locale={locale} kind="cancel" />;
}
