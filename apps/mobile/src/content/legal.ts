/**
 * Terms of use and privacy notice. Plain-language drafts written for Ghana
 * (Data Protection Act, 2012 (Act 843)). Have a Ghanaian lawyer review both before launch,
 * and fill in the company details marked [COMPANY].
 */
export type LegalDoc = { title: string; updated: string; sections: { heading: string; body: string }[] };

export const TERMS: LegalDoc = {
  title: 'Terms of use',
  updated: '1 December 2026',
  sections: [
    {
      heading: 'What Rent Alert is',
      body: 'Rent Alert connects people looking for a place to rent with the landlords and authorised caretakers who own or manage those places. We are not a party to any tenancy and we do not collect rent.',
    },
    {
      heading: 'No agents',
      body: 'Only verified landlords and caretakers with the owner’s written permission may list. Agents, brokers and middlemen may not list, and nobody may charge tenants a commission or viewing fee for a place found on Rent Alert. Accounts that break this rule are removed.',
    },
    {
      heading: 'Landlords',
      body: 'You must pass a Ghana Card check with the National Identification Authority and show proof that you own or manage each property. Your listings must be true, current and your own: real photos, the real rent and advance, and the correct location. Mark a place as rented as soon as it is taken.',
    },
    {
      heading: 'Tenants',
      body: 'Inspect a place and meet the landlord before paying anything. Use your own judgement. We check identities and documents, but we cannot guarantee the condition of any property or the conduct of any person.',
    },
    {
      heading: 'Fair use',
      body: 'Do not harass anyone, post offensive content, copy listings, collect phone numbers in bulk or use the app for anything unlawful. We may limit, suspend or close accounts that do.',
    },
    {
      heading: 'Payments',
      body: 'Optional paid features, such as featuring a listing, are paid through Paystack. Prices are shown before you pay. Paid features are not refundable once they have started, unless the law requires otherwise.',
    },
    {
      heading: 'Liability',
      body: 'Rent Alert is provided as it is. To the extent the law allows, we are not liable for losses arising from agreements between landlords and tenants.',
    },
    {
      heading: 'Contact',
      body: '[COMPANY], Accra, Ghana. support@rentalert.app',
    },
  ],
};

export const PRIVACY: LegalDoc = {
  title: 'Privacy',
  updated: '1 December 2026',
  sections: [
    {
      heading: 'What we collect',
      body: 'Your phone number and name; for landlords, your Ghana Card number, a selfie used only for the identity check, the result of that check, and property documents; the listings, messages, saved places and searches you create; and your location while you use the app, plus in the background if you turn on Rent Alerts.',
    },
    {
      heading: 'Location',
      body: 'We use your location to show places near you and to alert you when you pass one. Matching happens mostly on your phone. We record which alerts you received and opened, never a trail of where you went. You can turn alerts off or remove location permission at any time.',
    },
    {
      heading: 'Ghana Card check',
      body: 'As the law requires, we check your Ghana Card number and a live selfie against the National Identity Register through a provider approved by the National Identification Authority. We never collect photos of your card. Your selfie is deleted as soon as the check is done. Your card number is encrypted and we keep only the result of the check. Property documents are seen only by our checking team. One Ghana Card can only verify one account.',
    },
    {
      heading: 'Who sees your details',
      body: 'Landlords see your name and messages when you contact them, and your number only if you call or WhatsApp them. Tenants see a landlord’s name, verified badge and listings; a landlord’s number is shown only to signed-in people who choose to contact them.',
    },
    {
      heading: 'Service providers',
      body: 'We use Supabase (database and storage), Google Maps, an SMS provider in Ghana for sign-in codes, Expo for notifications and Paystack for payments. They process data only to provide their service to us.',
    },
    {
      heading: 'Your rights',
      body: 'Under the Data Protection Act, 2012 (Act 843) you can ask to see, correct or delete your data. You can delete your account and everything in it from Profile at any time.',
    },
    {
      heading: 'Contact',
      body: '[COMPANY], registered with the Data Protection Commission of Ghana. support@rentalert.app',
    },
  ],
};
