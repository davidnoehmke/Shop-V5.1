import {useLocation} from 'react-router';
import type {Route} from './+types/checkout_.success';
import {CheckoutStatus} from '~/components/CheckoutStatus';

export const meta: Route.MetaFunction = ({location}) => {
  const english = location.pathname.startsWith('/en/');
  return [{title: `${english ? 'Thank you' : 'Danke'} | LEAFerservice`}];
};

export default function CheckoutSuccessRoute() {
  const locale = useLocation().pathname.startsWith('/en/') ? 'en' : 'de';
  return <CheckoutStatus locale={locale} kind="success" />;
}
