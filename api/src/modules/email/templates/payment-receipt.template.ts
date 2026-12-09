import { formatRupees } from '@shared/schema';
import { renderEmailLayout } from './layout';

/** US-PAY-130 AC3: amounts in paise; the receipt shows the before-tax price, GST 18% and the total, and the GSTIN. */
export interface PaymentReceiptData {
  userName: string;
  planTier: string;
  billingPeriod: string;
  basePaise: number;
  gstPaise: number;
  totalPaise: number;
  /** The business GSTIN (env BUSINESS_GSTIN); the line is left out when it is not configured. */
  gstin: string | null;
  paymentDate: string;
  paymentId: string;
  orgName: string;
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));

export function paymentReceiptTemplate(data: PaymentReceiptData): { subject: string; html: string } {
  return {
    subject: `Payment receipt — ${data.planTier} plan`,
    html: renderEmailLayout({
      bodyHtml: `<p>Dear ${data.userName},</p>
<p>Thank you for subscribing to Buildographic. Here are your payment details:</p>
<ul>
  <li><strong>Plan:</strong> ${data.planTier}</li>
  <li><strong>Billing period:</strong> ${data.billingPeriod}</li>
  <li><strong>Price:</strong> ${formatRupees(data.basePaise)}</li>
  <li><strong>GST 18%:</strong> ${formatRupees(data.gstPaise)}</li>
  <li><strong>Total paid:</strong> ${formatRupees(data.totalPaise)}</li>
  <li><strong>Date:</strong> ${data.paymentDate}</li>
  <li><strong>Payment ID:</strong> ${data.paymentId}</li>
  <li><strong>Organisation:</strong> ${data.orgName}</li>
${data.gstin ? `  <li><strong>GSTIN:</strong> ${escapeHtml(data.gstin)}</li>\n` : ''}</ul>
<p>If you have any questions, please contact our support team.</p>`,
    }),
  };
}
