import { createEmptyListing, type ListingRecord } from '@shared/listingWorkflow';
import type { MarketId } from '@shared/locale';

const SAMPLES: Record<MarketId, { currency: string; country: string; unit: string; homes: [string, string, string][] }> = {
  IN: { country: 'IN', currency: 'INR', unit: 'sq ft', homes: [['Banyan Court', 'Satellite, Ahmedabad', '18500000'], ['Lakeside Terrace', 'Powai, Mumbai', '32000000'], ['Green Acres Villa', 'Whitefield, Bengaluru', '27500000']] },
  US: { country: 'US', currency: 'USD', unit: 'sq ft', homes: [['Maple Court', 'Austin, Texas', '725000'], ['Harbor View', 'San Diego, California', '1150000'], ['Cedar Lane', 'Denver, Colorado', '640000']] },
  GB: { country: 'GB', currency: 'GBP', unit: 'sq ft', homes: [['Ashdown House', 'Richmond, London', '895000'], ['Mill Cottage', 'Bath, Somerset', '525000'], ['Park Terrace', 'Didsbury, Manchester', '460000']] },
  CA: { country: 'CA', currency: 'CAD', unit: 'sq ft', homes: [['Birch Hollow', 'Oakville, Ontario', '1250000'], ['Harbour Row', 'Halifax, Nova Scotia', '615000'], ['Summit Place', 'Calgary, Alberta', '780000']] },
  AE: { country: 'AE', currency: 'AED', unit: 'sq ft', homes: [['Palm Residence', 'Jumeirah, Dubai', '4200000'], ['Marina Heights', 'Dubai Marina, Dubai', '2650000'], ['Saadiyat Villa', 'Saadiyat, Abu Dhabi', '7800000']] },
  EU: { country: 'IE', currency: 'EUR', unit: 'sq m', homes: [['Linden House', 'Ranelagh, Dublin', '685000'], ['Canal View', 'Portobello, Dublin', '540000'], ['Garden Court', 'Salthill, Galway', '425000']] },
};
/** One template always shows the same home, so the editor opens what the gallery and the Studio wall showed. */
export const sampleIndex = (templateId: string): number => [...templateId].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 3;
export const isRentOnly = (transactions?: readonly string[]): boolean => transactions?.length === 1 && transactions[0] === 'rent';
/** Made-up homes that fill a template until it has a listing. The editor marks them as samples (`V3ListingSnapshot.samples`). */
export function sampleListing(market: MarketId | null, index: number, rent: boolean): ListingRecord {
  const sample = SAMPLES[market ?? 'IN'];
  const [name, address, amount] = sample.homes[index % sample.homes.length];
  const record = createEmptyListing();
  Object.assign(record.property, { name, address, country: sample.country, currency: sample.currency, amount: rent ? String(Math.round(Number(amount) / 400 / 100) * 100) : amount,
    transaction: rent ? 'rent' : 'sale', status: rent ? 'For rent' : 'For sale', beds: '3', baths: '2', area: sample.unit === 'sq m' ? '140' : '1650', areaUnit: sample.unit,
    features: ['Private garden', 'Modular kitchen', 'Covered parking', 'Power backup', 'Gated community', 'Close to schools'] });
  Object.assign(record.agent, { name: 'Your name', phone: 'Your phone', email: 'Your email', license: 'Your number' });
  record.brand.name = 'Your brand';
  return record;
}
