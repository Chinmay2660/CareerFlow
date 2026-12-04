export type HrCompanyType =
    | 'product_no_dsa' | 'product_medium_dsa' | 'product_heavy_dsa'
    | 'service_based' | 'service_high_ctc'
    | 'hr_consultancy' | 'third_party_payroll'
    | 'big_tech' | 'gcc' | 'startup' | 'fintech_bfsi'
    | 'product_based' | 'consultancy'; // the last two are older values from before the split

/** What you pick when adding a contact. */
export const HR_COMPANY_TYPE_OPTIONS: { value: HrCompanyType; label: string; hint: string }[] = [
    { value: 'product_no_dsa', label: 'Product based (without DSA)', hint: 'Product company, no DSA rounds' },
    { value: 'product_medium_dsa', label: 'Product based (medium DSA)', hint: 'Some DSA, mostly practical rounds' },
    { value: 'product_heavy_dsa', label: 'Product based (heavy DSA)', hint: 'Tough DSA and system design' },
    { value: 'service_based', label: 'Service based', hint: 'IT services and outsourcing' },
    { value: 'service_high_ctc', label: 'Service based (high CTC)', hint: 'Services firm paying product-level pay' },
    { value: 'hr_consultancy', label: 'HR consultancy', hint: 'Recruiting agency placing you at a client' },
    { value: 'third_party_payroll', label: 'Third-party payroll', hint: 'You work for a client but are on the agency\'s payroll' },
    { value: 'big_tech', label: 'Big tech (FAANG-level)', hint: 'Top-tier pay and a very high interview bar' },
    { value: 'gcc', label: 'GCC (global capability centre)', hint: 'A global company\'s India centre' },
    { value: 'startup', label: 'Startup (early stage)', hint: 'Small team, more equity, more risk' },
    { value: 'fintech_bfsi', label: 'Fintech / BFSI', hint: 'Banks, payments and finance, often domain rounds' },
];

const LEGACY: Record<string, string> = { product_based: 'Product based', consultancy: 'HR consultancy' };

export function hrCompanyTypeLabel(type?: string | null): string {
    if (!type) return '';
    return HR_COMPANY_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? LEGACY[type] ?? '';
}

/** Consultancies and payroll agencies place you at a client company, so those contacts also carry the client's name. */
export const needsClientName = (type?: string | null) => type === 'hr_consultancy' || type === 'third_party_payroll' || type === 'consultancy';
