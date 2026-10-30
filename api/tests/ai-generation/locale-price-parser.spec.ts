import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { formatPriceForLocale, parseIndianPrice } from '@shared/locale';
import { CreatePropertyDto } from '../../src/modules/properties/dto/create-property.dto';
import { UpdatePropertyDto } from '../../src/modules/properties/dto/update-property.dto';
import { GenerateFromChatDto } from '../../src/modules/infographics/dto/generate-from-chat.dto';

describe('US-PROP-002 — parseIndianPrice', () => {
  // Contract: AC2 amounts, original currency token and canonical periodHint are
  // returned at the parser result for each supported complete price string.
  it.each([
    ['4.2 Cr', { amount: 42_000_000, currency: null, periodHint: null }],
    ['50 Lakh', { amount: 5_000_000, currency: null, periodHint: null }],
    ['₹50,000 / month', { amount: 50_000, currency: '₹', periodHint: 'month' }],
    ['50,000', { amount: 50_000, currency: null, periodHint: null }],
    ['1231231', { amount: 1_231_231, currency: null, periodHint: null }],
    ['2 Crore', { amount: 20_000_000, currency: null, periodHint: null }],
    ['3 Lac', { amount: 300_000, currency: null, periodHint: null }],
    ['3 L', { amount: 300_000, currency: null, periodHint: null }],
    ['50 K', { amount: 50_000, currency: null, periodHint: null }],
    ['Rs. 50,000 per week', { amount: 50_000, currency: 'Rs.', periodHint: 'week' }],
    ['INR 50,000 a day', { amount: 50_000, currency: 'INR', periodHint: 'day' }],
    ['₹50,000 monthly', { amount: 50_000, currency: '₹', periodHint: 'month' }],
    ['₹50,000 annually', { amount: 50_000, currency: '₹', periodHint: 'year' }],
  ])('parses %s into its exact structured fields', (raw, expected) => {
    expect(parseIndianPrice(raw)).toEqual(expected);
  });

  // Contract: malformed or zero prices return exactly null; digits embedded in
  // arbitrary text are not accepted as an amount (AC2 and task T1).
  it.each(['abc', '', 'xyz123', '0', '₹0', '4.2 Cr extra'])('rejects %j', raw => {
    expect(parseIndianPrice(raw)).toBeNull();
  });

  // Contract: AC2 formats the parsed amount at the existing en-IN formatter,
  // preserving its established Cr/Lakh spelling and Indian digit grouping.
  it.each([
    ['4.2 Cr', '₹4.2 Cr'],
    ['50 Lakh', '₹50 Lakh'],
    ['₹50,000 / month', '₹50,000'],
    ['50,000', '₹50,000'],
    ['1231231', '₹12.3 Lakh'],
  ])('formats parsed %s as %s', (raw, printed) => {
    const parsed = parseIndianPrice(raw);
    expect(parsed).not.toBeNull();
    expect(formatPriceForLocale(parsed!.amount, 'en-IN', null)).toBe(printed);
  });
});

const propertyValues = { amount: 50_000, currency: 'INR', transaction: 'rent', rentalPeriod: 'month' };
const invalidPropertyFields = [
  ['amount', -1], ['amount', '50000'], ['amount', null],
  ['currency', 'TOO-LONG-CODE'], ['currency', 1], ['currency', null],
  ['transaction', 'lease'], ['transaction', null],
  ['rentalPeriod', 'fortnight'], ['rentalPeriod', null],
] as const;

describe.each([CreatePropertyDto, UpdatePropertyDto])('US-PROP-002 — %s validation', Dto => {
  // Contract: AC1/AC7 whitelisting accepts the four supported optional fields on
  // both create/update DTOs, including the nonnegative amount boundary zero.
  it.each([{}, propertyValues, { ...propertyValues, amount: 0 }])('accepts %j', async body => {
    expect(await validate(plainToInstance(Dto, body), { whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
  });

  // Contract: AC7 errors point at the exact invalid Property field, including
  // explicit null; optional means omitted rather than nullable.
  it.each(invalidPropertyFields)('rejects %s = %j', async (field, value) => {
    const errors = await validate(plainToInstance(Dto, { ...propertyValues, [field]: value }), {
      whitelist: true, forbidNonWhitelisted: true,
    });
    expect(errors.map(error => error.property)).toEqual([field]);
  });
});

describe('US-PROP-002 — generation DTO listing fields', () => {
  // Contract: AC3 allows transaction/rentalPeriod through the real global
  // whitelist configuration, whether provided together or omitted.
  it.each([
    { prompt: 'A listing' },
    { prompt: 'A rental', transaction: 'rent', rentalPeriod: 'month' },
    { prompt: 'A sale', transaction: 'sale' },
  ])('accepts %j', async body => {
    expect(await validate(plainToInstance(GenerateFromChatDto, body), {
      whitelist: true, forbidNonWhitelisted: true,
    })).toEqual([]);
  });

  // Contract: AC3's enum validation rejects unsupported listing values at the
  // named DTO field instead of accepting them as generation intent.
  it.each([['transaction', 'lease'], ['rentalPeriod', 'fortnight']])('rejects %s = %s', async (field, value) => {
    const errors = await validate(plainToInstance(GenerateFromChatDto, { prompt: 'A listing', [field]: value }));
    expect(errors.map(error => error.property)).toEqual([field]);
  });
});
