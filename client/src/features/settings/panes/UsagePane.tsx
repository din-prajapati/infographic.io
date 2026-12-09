import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Download } from 'lucide-react';
import { usageAnalyticsApi } from '@/lib/api';
import { SettingRow, SettingSection, UsageMeter } from '../SettingsPrimitives';
import { creditsLeftLabel, refillDate, useCredits } from '@/hooks/useAssistantQuota';
import { selectSettingsTab } from '../settingsRoute';

/**
 * Settings → Usage, simplified: this cycle's credits (granted, used, left) and when they refill, the last six months,
 * and the export. US-PAY-129: credits replace the design and editable allowances.
 * Plan and price live in Billing. Customers never see model names or our AI cost (BL-02, Critical Rule #5).
 */
export default function UsagePane() {
  const credits = useCredits();
  const monthly = useQuery({ queryKey: ['/api/v1/payments/usage/monthly', 6], queryFn: () => usageAnalyticsApi.getMonthlyUsage(6) });
  const [exportError, setExportError] = useState<string | null>(null);

  // Credits refill at the end of the organization's cycle (its billing month); until the balance loads, the 1st of
  // next month (Free's cycle) is shown.
  const resets = credits ? refillDate(credits.cycleEnd) : creditsResetDate(new Date(), 'en-IN');
  const nearLimit = credits && !credits.unlimited && credits.granted > 0 && credits.used / credits.granted >= 0.8;
  const rows = monthly.data?.data ?? [];
  const maxCount = Math.max(1, ...rows.map(row => row.count));

  const download = async (format: 'csv' | 'json') => {
    setExportError(null);
    try {
      const data = await usageAnalyticsApi.exportUsageData(format);
      const blob = new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type: format === 'csv' ? 'text/csv' : 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = `buildographic-usage.${format}`; anchor.click();
      URL.revokeObjectURL(url);
    } catch { setExportError('The report could not be downloaded. Try again.'); }
  };

  return (
    <>
      {nearLimit && (
        <div className="ws-alert ws-alert-warn st-banner" role="status">
          <span>{credits.used >= credits.granted ? `You’ve used all ${credits.granted}` : `You’ve used ${credits.used} of ${credits.granted}`} credits this cycle.</span>
          <Link href="/pricing" className="ws-btn ws-btn-small ws-btn-primary">Upgrade plan</Link>
        </div>
      )}

      <SettingSection title="This cycle" description={`Credits refill on ${resets}.`}
        action={<button type="button" className="ws-text-button" onClick={() => selectSettingsTab('billing', 'current-plan')}>Plan &amp; billing</button>}>
        <SettingRow id="credits" title="Credits" description={credits ? `${creditsLeftLabel(credits)} · an AI design uses 10` : 'An AI design uses 10.'}>
          <UsageMeter label="Credits used" used={credits ? credits.used : null} limit={credits ? credits.granted : null} />
        </SettingRow>
      </SettingSection>

      <SettingSection title="Last 6 months">
        <SettingRow id="monthly-usage" stacked title="Designs generated">
          {monthly.isLoading ? <div className="ws-skeleton st-chart-skeleton" /> : rows.length === 0 ? <p className="st-muted">No designs yet.</p> : (
            <ul className="st-bars" aria-label="Designs generated per month">
              {rows.map(row => (
                <li key={row.month}>
                  <span className="st-bar-label">{row.month}</span>
                  <span className="st-bar-track"><span className="st-bar-fill" style={{ width: `${(row.count / maxCount) * 100}%` }} /></span>
                  <span className="st-bar-value">{row.count}</span>
                </li>
              ))}
            </ul>
          )}
        </SettingRow>
        <SettingRow id="export-usage" title="Download usage report" description={exportError ? <span className="ws-field-error" role="alert">{exportError}</span> : 'Every generation on your account, as CSV or JSON.'}>
          <button type="button" className="ws-btn ws-btn-small" onClick={() => void download('csv')}><Download aria-hidden="true" />CSV</button>
          <button type="button" className="ws-btn ws-btn-small" onClick={() => void download('json')}><Download aria-hidden="true" />JSON</button>
        </SettingRow>
      </SettingSection>
    </>
  );
}

/** First day of next calendar month — Free's credit refill, shown until the balance loads. */
export function creditsResetDate(now = new Date(), locale?: string): string {
  return new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** FREE → Free, API_STARTER → API Starter. */
export function planName(tier: string): string {
  return tier.toLowerCase().split('_').map(part => part === 'api' ? 'API' : part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}
