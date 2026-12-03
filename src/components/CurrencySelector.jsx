import { BCRD_URL, formatRate, formatRateDate } from '../lib/currency';

const COPY = {
  es: { currency: 'Moneda', rate: 'Tasa de compra del BCRD', unavailable: 'Tasa USD no disponible ahora' },
  en: { currency: 'Currency', rate: 'BCRD purchase rate', unavailable: 'USD rate temporarily unavailable' },
};

export default function CurrencySelector({ locale, currency, setCurrency, quote }) {
  const copy = COPY[locale] || COPY.es;

  return (
    <div className="currency-selector">
      <div className="currency-options" role="group" aria-label={copy.currency}>
        <span>{copy.currency}</span>
        <button type="button" aria-pressed={currency === 'DOP'} onClick={() => setCurrency('DOP')}>RD$</button>
        <button type="button" aria-pressed={currency === 'USD'} onClick={() => setCurrency('USD')} disabled={!quote}>US$</button>
      </div>
      <div className="currency-rate" aria-live="polite">
        {quote && currency === 'USD' && (
          <>
            <span>{formatRate(quote, locale)} · </span>
            <a href={BCRD_URL} target="_blank" rel="noreferrer">{copy.rate}</a>
            <span> · {formatRateDate(quote, locale)}</span>
          </>
        )}
        {quote === null && copy.unavailable}
      </div>
    </div>
  );
}
