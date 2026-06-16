import { loadData, Supplier } from './data';

const { productsByCode, suppliers } = loadData();
const byId = (id: string): Supplier =>
  suppliers.find((s) => s.id === id) as Supplier;

test('misspelled "suplier_name" header resolves to the supplier name', () => {
  expect(byId('SUP-001').name).toBe('Local Medical Supply Co');
});

test('a range supplier answers servesZip correctly', () => {
  // SUP-008 serves the range 11232-11305
  expect(byId('SUP-008').servesZip('11300')).toBe(true);
  expect(byId('SUP-008').servesZip('11306')).toBe(false);
});

test('a list supplier answers servesZip correctly', () => {
  // SUP-001 serves the explicit list 11410, 11419, 11438
  expect(byId('SUP-001').servesZip('11419')).toBe(true);
  expect(byId('SUP-001').servesZip('11420')).toBe(false);
});

test('a multi-range supplier answers servesZip across every range', () => {
  // SUP-016 serves "2164-2213, 2143-2193, 2154-2171" (padded to 0216x/0214x/0215x)
  expect(byId('SUP-016').servesZip('02200')).toBe(true); // in 02164-02213
  expect(byId('SUP-016').servesZip('02145')).toBe(true); // in 02143-02193
  expect(byId('SUP-016').servesZip('02250')).toBe(false); // outside all ranges
});

test('a range-plus-explicit supplier answers servesZip for both forms', () => {
  // SUP-0121 serves "10059-10103, 90117, 60699, 10229"
  expect(byId('SUP-0121').servesZip('10080')).toBe(true); // in 10059-10103
  expect(byId('SUP-0121').servesZip('90117')).toBe(true); // explicit
  expect(byId('SUP-0121').servesZip('10104')).toBe(false); // just past the range, not explicit
});

test('an unrated supplier yields rating null, a rated one a number', () => {
  expect(byId('SUP-003').rating).toBeNull();
  expect(byId('SUP-001').rating).toBe(7);
});

test('a product code resolves to its normalized category', () => {
  const p = productsByCode.get('CP-STD-031')!;
  expect(p.category).toBe('CPAP');
  expect(p.categoryNormalized).toBe('cpap');
});
