export const CURRENCIES = [
    { code: 'INR', symbol: '₹', label: 'INR (₹)' },
    { code: 'USD', symbol: '$', label: 'USD ($)' },
    { code: 'EUR', symbol: '€', label: 'EUR (€)' },
    { code: 'GBP', symbol: '£', label: 'GBP (£)' },
    { code: 'AED', symbol: 'AED ', label: 'AED' },
    { code: 'SGD', symbol: 'S$', label: 'SGD (S$)' },
    { code: 'CAD', symbol: 'C$', label: 'CAD (C$)' },
    { code: 'AUD', symbol: 'A$', label: 'AUD (A$)' },
] as const;

export const currencySymbol = (code = 'INR') => CURRENCIES.find((c) => c.code === code)?.symbol ?? `${code} `;

/** ₹ yearly pay reads in lakhs (₹45.0L); everything else uses compact currency (e.g. $120K) or a monthly figure. */
export function formatPay(amount?: number, currency = 'INR', period: 'yearly' | 'monthly' = 'yearly'): string {
    if (!amount) return '—';
    const suffix = period === 'monthly' ? '/mo' : '';
    if (currency === 'INR' && period === 'yearly') return `₹${(amount / 100000).toFixed(1)}L`;
    if (period === 'monthly') return `${currencySymbol(currency)}${Math.round(amount).toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US')}${suffix}`;
    try {
        return new Intl.NumberFormat('en-US', { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(amount);
    }
    catch {
        return `${currencySymbol(currency)}${amount.toLocaleString()}`;
    }
}
