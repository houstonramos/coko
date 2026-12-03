import { BCRD_URL, isExchangeRate } from '../../src/lib/currency.js';
import { BUSINESS_ENDPOINT } from '../../src/lib/backend.js';

const CACHE_SECONDS = 15 * 60;
const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

let cachedQuote;
let expiresAt = 0;

async function fetchOfficialRate() {
  if (cachedQuote && Date.now() < expiresAt) return cachedQuote;

  const response = await fetch(BCRD_URL, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('BCRD HTTP ' + response.status);

  const html = await response.text();
  const heading = /<a\b[^>]*\/a\/d\/2538-mercado-cambiario[^>]*>\s*<strong>\s*Tipo de cambio\s*<\/strong>/i.exec(html);
  if (!heading) throw new Error('No se encontró el cuadro de tipo de cambio del BCRD.');
  const table = html.slice(heading.index, html.indexOf('</table>', heading.index));
  const purchase = /<small\b[^>]*>\s*Compra\s*<\/small>\s*<h5\b[^>]*>\s*(\d{1,3}(?:[.,]\d{1,4})?)\s*<\/h5>/i.exec(table);
  const published = /<span\b[^>]*>\s*(\d{1,2})\s+de\s+([a-z]+)\s+(?:de\s+)?(\d{4})\s*<\/span>/i.exec(table);
  if (!purchase || !published) throw new Error('El BCRD no publicó una tasa de compra con fecha.');

  const month = MONTHS.indexOf(published[2].toLowerCase().replace('setiembre', 'septiembre')) + 1;
  const day = Number(published[1]);
  if (!month || day < 1 || day > 31) throw new Error('Fecha de publicación del BCRD inválida.');

  const date = published[3] + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  const rate = Number(purchase[1].replace(',', '.'));
  const quote = { rate, date };
  if (!isExchangeRate(quote)) throw new Error('Tasa de compra del BCRD inválida.');

  cachedQuote = quote;
  expiresAt = Date.now() + CACHE_SECONDS * 1000;
  return quote;
}

function json(body, status, headers) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  });
}

export default async function handler(request) {
  if (request.method === 'GET') {
    try {
      return json(await fetchOfficialRate(), 200, { 'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=900' });
    } catch (error) {
      console.error('Tasa de compra BCRD:', error.message);
      return json({ errorCode: 'rate_unavailable' }, 503);
    }
  }

  if (request.method !== 'POST') return json({}, 405, { Allow: 'GET, POST' });

  let order;
  try {
    order = await request.json();
  } catch {
    return json({ errorCode: 'invalid_order' }, 400);
  }
  if (order?.currency !== 'USD' || !Array.isArray(order.items) || !order.items.length || order.action) {
    return json({ errorCode: 'invalid_order' }, 400);
  }

  let quote;
  try {
    quote = await fetchOfficialRate();
  } catch (error) {
    console.error('Tasa de compra BCRD:', error.message);
    return json({ errorCode: 'rate_unavailable' }, 503);
  }
  if (order.exchangeRate?.rate !== quote.rate || order.exchangeRate?.date !== quote.date) {
    return json({ errorCode: 'rate_changed', exchangeRate: quote }, 409);
  }

  try {
    const response = await fetch(process.env.VITE_COKOA_ORDERS_ENDPOINT || BUSINESS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ ...order, exchangeRate: quote }),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error('Apps Script HTTP ' + response.status);
    return json(await response.json(), 200);
  } catch (error) {
    console.error('Pedidos Cokoa:', error.message);
    return json({ errorCode: 'order_unavailable' }, 502);
  }
}
