/**
 * Rough in-hand salary for an Indian CTC (new tax regime, FY 2025-26): income tax with the ₹75k standard deduction,
 * the ₹12L rebate and 4% cess, the employee PF share (12% of an assumed basic of 40% of fixed pay, capped at ₹15k/month
 * basic) and ₹2,400 professional tax. It is an estimate for comparing offers, not a payslip.
 */
const SLABS: Array<[number, number]> = [[400000, 0], [800000, 0.05], [1200000, 0.1], [1600000, 0.15], [2000000, 0.2], [2400000, 0.25], [Infinity, 0.3]];

export function incomeTaxNewRegime(taxable: number): number {
    if (taxable <= 1200000) return 0; // section 87A rebate
    let tax = 0; let prev = 0;
    for (const [limit, rate] of SLABS) {
        if (taxable > prev) tax += (Math.min(taxable, limit) - prev) * rate;
        prev = limit;
    }
    // marginal relief just above the rebate threshold
    tax = Math.min(tax, taxable - 1200000);
    return tax * 1.04;
}

export function estimateMonthlyInHand(fixedAnnual: number, variableAnnual = 0): number {
    const gross = fixedAnnual + variableAnnual;
    const basicMonthly = (fixedAnnual * 0.4) / 12;
    const pf = Math.min(basicMonthly, 15000) * 0.12 * 12;
    const tax = incomeTaxNewRegime(Math.max(0, gross - 75000));
    return Math.max(0, Math.round((gross - pf - tax - 2400) / 12));
}

/** Fixed pay falls back to 80% of CTC when the breakdown wasn't entered. */
export function inHandForCtc(ctc: number, fixed?: number, variable?: number): number {
    const f = fixed && fixed > 0 ? fixed : ctc * 0.8;
    const v = variable && variable > 0 ? variable : Math.max(0, ctc - f);
    return estimateMonthlyInHand(f, v);
}
