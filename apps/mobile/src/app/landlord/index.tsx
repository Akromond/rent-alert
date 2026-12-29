import { Redirect } from 'expo-router';

/** rentalert://landlord opens the landlord home. */
export default function LandlordIndex() {
  return <Redirect href="/dashboard" />;
}
