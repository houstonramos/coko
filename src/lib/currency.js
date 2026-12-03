export const CURRENCY_ENDPOINT = '/.netlify/functions/currency';
export const BCRD_URL = 'https://www.bancentral.gov.do/';

export function isExchangeRate(quote) {
  return Number.isFinite(quote?.rate) && quote.rate > 0 && /^\d{4}-\d{2}-\d{2}$/.test(quote.date);
}

export async function fetchExchangeRate(signal) {
  const response = await fetch(CURRENCY_ENDPOINT, { signal });
  if (!response.ok) return null;
  const quote = await response.json();
  return isExchangeRate(quote) ? quote : null;
}

export function formatRate(quote, locale) {
  const regionalLocale = locale === 'en' ? 'en-US' : 'es-DO';
  const rate = quote.rate.toLocaleString(regionalLocale, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  return 'US$1 = RD$' + rate;
}

export function formatRateDate(quote, locale) {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-DO', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(quote.date + 'T00:00:00Z'));
}
