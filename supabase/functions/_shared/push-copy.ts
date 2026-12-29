// Push notification wording per language. Pure functions, unit tested.
// Twi, Ga, Fante and Ewe fall back to English line by line until a translation exists.

export type Lang = 'en' | 'tw' | 'ga' | 'fat' | 'ee';
export type Outbox = { kind: string; data: Record<string, unknown> };
export type PushCopy = { title: string; body: string; url: string; channel: 'alerts' | 'messages' | 'account' };

type Template = (d: Record<string, unknown>, h: Helpers) => { title: string; body: string };
type Helpers = { money: (v: unknown) => string; place: (d: Record<string, unknown>) => string; when: (v: unknown) => string };

const TYPE_EN: Record<string, string> = {
  single_room: 'Single room',
  single_room_sc: 'Single room self-contained',
  chamber_hall: 'Chamber and hall',
  chamber_hall_sc: 'Chamber and hall self-contained',
  apartment: 'Apartment',
  house: 'House',
};

const EN: Record<string, Template> = {
  message: (d) => ({ title: String(d.sender_name || 'New message'), body: String(d.preview ?? '') }),
  viewing_requested: (d, h) => ({ title: 'New viewing request', body: `Someone wants to see your place ${h.when(d.proposed_for)}.` }),
  viewing_confirmed: (d, h) => ({ title: 'Viewing confirmed', body: `See you ${h.when(d.proposed_for)}. Tap for directions.` }),
  viewing_declined: () => ({ title: 'Viewing declined', body: 'The landlord could not make that time. Try another day.' }),
  viewing_cancelled: (d, h) => ({ title: 'Viewing cancelled', body: `The viewing ${h.when(d.proposed_for)} was cancelled.` }),
  viewing_rescheduled: (d, h) => ({ title: 'New time for a viewing', body: `Now ${h.when(d.proposed_for)}.` }),
  verification_approved: () => ({ title: 'You are verified', body: 'You can now publish places on Rent Alert.' }),
  verification_rejected: (d) => ({
    title: 'Your verification needs another look',
    body: d.notes ? String(d.notes) : 'Open Rent Alert to see what to fix.',
  }),
  listing_approved: (d, h) => ({ title: 'Your place is live', body: `${h.place(d)} is now on the map.` }),
  listing_rejected: (d, h) => ({
    title: 'Your listing needs changes',
    body: d.notes ? String(d.notes) : `Open Rent Alert to update ${h.place(d)}.`,
  }),
  listing_hidden: (d, h) => ({ title: 'Your listing is being checked', body: `${h.place(d)} was reported and is hidden while we look.` }),
  listing_expiring: (d, h) => ({ title: 'Your listing ends soon', body: `Renew ${h.place(d)} to keep it on the map.` }),
  listing_expired: (d, h) => ({ title: 'Your listing has ended', body: `Renew ${h.place(d)} if it is still available.` }),
  saved_search_match: (d, h) => ({
    title: `${h.money(d.rent_ghs)}/mo · ${TYPE_EN[String(d.type)] ?? 'New place'}`,
    body: `New in "${String(d.search_name ?? '')}": ${String(d.town ?? '')}. Tap for photos.`,
  }),
  favorite_price_changed: (d, h) => ({
    title: 'Rent changed on a saved place',
    body: `${h.place(d)}: now ${h.money(d.rent_ghs)} a month (was ${h.money(d.old_rent_ghs)}).`,
  }),
  favorite_unavailable: (d, h) => ({ title: 'A saved place is gone', body: `${h.place(d)} is no longer available.` }),
  payment_success: (d) => ({
    title: 'Payment received',
    body: d.kind === 'boost' ? `Your place is featured for ${d.days} days.` : `Premium is on for ${d.days} days.`,
  }),
};

// Asante Twi. DRAFT: check with a native speaker before launch.
const TYPE_TW: Record<string, string> = {
  single_room: 'Dan baako',
  single_room_sc: 'Dan baako (self-contained)',
  chamber_hall: 'Chamber ne hall',
  chamber_hall_sc: 'Chamber ne hall (self-contained)',
  apartment: 'Apartment',
  house: 'Efie mũ',
};

const TW: Partial<Record<string, Template>> = {
  message: (d) => ({ title: String(d.sender_name || 'Nkra foforɔ'), body: String(d.preview ?? '') }),
  viewing_requested: (d, h) => ({ title: 'Obi pɛ sɛ ɔhwɛ wo dan', body: `Obi pɛ sɛ ɔba abɛhwɛ wo dan ${h.when(d.proposed_for)}.` }),
  viewing_confirmed: (d, h) => ({ title: 'Wɔapene dan nhwɛ no so', body: `Yɛbɛhyia ${h.when(d.proposed_for)}. Mia so hwɛ kwan.` }),
  viewing_declined: () => ({ title: 'Wɔampene dan nhwɛ no so', body: 'Efie wura no ntumi mma saa bere no. Paw da foforɔ.' }),
  saved_search_match: (d, h) => ({
    title: `${h.money(d.rent_ghs)}/ɔsram · ${TYPE_TW[String(d.type)] ?? 'Dan foforɔ'}`,
    body: `Foforɔ wɔ "${String(d.search_name ?? '')}": ${String(d.town ?? '')}. Mia so hwɛ mfonini.`,
  }),
  favorite_price_changed: (d, h) => ({
    title: 'Dan a wokoraeɛ no ka asesa',
    body: `${h.place(d)}: seesei ${h.money(d.rent_ghs)} ɔsram biara (kan no na ɛyɛ ${h.money(d.old_rent_ghs)}).`,
  }),
  favorite_unavailable: (d, h) => ({ title: 'Dan a wokoraeɛ no nni hɔ bio', body: `${h.place(d)} nni hɔ bio.` }),
  verification_approved: () => ({ title: 'Wɔahwɛ wo ho', body: 'Seesei wobɛtumi de dan ato Rent Alert so.' }),
  listing_approved: (d, h) => ({ title: 'Wo dan wɔ so seesei', body: `${h.place(d)} wɔ map no so seesei.` }),
  listing_expiring: (d, h) => ({ title: 'Wo listing reba awieeɛ', body: `Fa ${h.place(d)} ka ho na ɛntena map no so.` }),
};

/** Missing kinds and languages fall back to English, line by line. */
export const TEMPLATES: Record<Lang, Partial<Record<string, Template>>> = { en: EN, tw: TW, ga: {}, fat: {}, ee: {} };
export const TYPE_NAMES: Record<Lang, Record<string, string>> = { en: TYPE_EN, tw: TYPE_TW, ga: {}, fat: {}, ee: {} };

function helpers(lang: Lang): Helpers {
  const money = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) ? `₵${n.toLocaleString('en-GH', { maximumFractionDigits: 0 })}` : '';
  };
  const type = (d: Record<string, unknown>) => TYPE_NAMES[lang][String(d.type)] ?? TYPE_EN[String(d.type)] ?? '';
  const place = (d: Record<string, unknown>) => [type(d), d.town ? String(d.town) : ''].filter(Boolean).join(', ');
  const when = (v: unknown) => {
    const date = new Date(String(v));
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' });
  };
  return { money, place, when };
}

function deepLink(o: Outbox): { url: string; channel: PushCopy['channel'] } {
  const d = o.data;
  if (o.kind === 'message') return { url: `rentalert://chat/${d.conversation_id}`, channel: 'messages' };
  if (o.kind.startsWith('viewing_')) return { url: `rentalert://viewings`, channel: 'messages' };
  if (o.kind === 'saved_search_match' || o.kind.startsWith('favorite_')) {
    return { url: `rentalert://listing/${d.listing_id}`, channel: 'alerts' };
  }
  if (o.kind.startsWith('listing_') || o.kind === 'payment_success') {
    return { url: d.listing_id ? `rentalert://landlord/listing/${d.listing_id}` : 'rentalert://landlord', channel: 'account' };
  }
  return { url: 'rentalert://', channel: 'account' };
}

export function renderPush(o: Outbox, lang: Lang): PushCopy | null {
  const template = TEMPLATES[lang][o.kind] ?? EN[o.kind];
  if (!template) return null;
  const { title, body } = template(o.data, helpers(lang));
  return { title, body, ...deepLink(o) };
}
