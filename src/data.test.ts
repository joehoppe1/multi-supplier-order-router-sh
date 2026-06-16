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

test('an unrated supplier yields rating null, a rated one a number', () => {
  expect(byId('SUP-003').rating).toBeNull();
  expect(byId('SUP-001').rating).toBe(7);
});

test('a product code resolves to its normalized category', () => {
  const p = productsByCode.get('CP-STD-031')!;
  expect(p.category).toBe('CPAP');
  expect(p.categoryNormalized).toBe('cpap');
});
