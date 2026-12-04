export function formatHrContactCompanyDisplay(row: { companyName?: string }): string {
    return row.companyName?.trim() || '—';
}
