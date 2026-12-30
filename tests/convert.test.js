'use strict';

/* Run with: node tests/convert.test.js */

const assert = require('node:assert/strict');
const { convert, convertCurrency, formatNumber, listCategories, listUnits } =
  require('../convert.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('ok ' + passed + ' - ' + name);
}
function close(actual, expected, tolerance) {
  const tol = tolerance === undefined ? 1e-9 : tolerance;
  assert.ok(
    Math.abs(actual - expected) <= tol * Math.max(1, Math.abs(expected)),
    'expected ' + actual + ' to be close to ' + expected
  );
}

// --- Exact definition factors -------------------------------------------
test('inch is exactly 25.4 mm', () => {
  close(convert('length', 1, 'in', 'mm'), 25.4, 1e-12);
});
test('foot is exactly 0.3048 m and 12 inches', () => {
  close(convert('length', 1, 'ft', 'm'), 0.3048, 1e-12);
  close(convert('length', 1, 'ft', 'in'), 12, 1e-12);
});
test('mile is exactly 1609.344 m', () => {
  close(convert('length', 1, 'mi', 'm'), 1609.344, 1e-12);
});
test('pound is exactly 0.45359237 kg', () => {
  close(convert('mass', 1, 'lb', 'kg'), 0.45359237, 1e-12);
});
test('ounce is exactly one sixteenth of a pound', () => {
  close(convert('mass', 16, 'oz', 'lb'), 1, 1e-12);
});
test('stone is exactly 14 pounds', () => {
  close(convert('mass', 1, 'st', 'lb'), 14, 1e-12);
});
test('US gallon is exactly 3.785411784 L', () => {
  close(convert('volume', 1, 'galUS', 'L'), 3.785411784, 1e-12);
});
test('US gallon is 4 quarts, 8 pints, 16 cups, 128 fl oz', () => {
  close(convert('volume', 1, 'galUS', 'qtUS'), 4, 1e-12);
  close(convert('volume', 1, 'galUS', 'ptUS'), 8, 1e-12);
  close(convert('volume', 1, 'galUS', 'cupUS'), 16, 1e-12);
  close(convert('volume', 1, 'galUS', 'flozUS'), 128, 1e-12);
});
test('imperial gallon is exactly 4.54609 L and larger than US gallon', () => {
  close(convert('volume', 1, 'galImp', 'L'), 4.54609, 1e-12);
  assert.ok(convert('volume', 1, 'galImp', 'L') > convert('volume', 1, 'galUS', 'L'));
});
test('mph is exactly 0.44704 m/s', () => {
  close(convert('speed', 1, 'mph', 'mps'), 0.44704, 1e-12);
});
test('60 mph is 96.56064 km/h', () => {
  close(convert('speed', 60, 'mph', 'kmh'), 96.56064, 1e-12);
});
test('knot is one nautical mile per hour', () => {
  close(convert('speed', 1, 'kn', 'kmh'), 1.852, 1e-12);
});

// --- Data: decimal vs binary --------------------------------------------
test('KB is 1000 bytes, KiB is 1024 bytes (they differ)', () => {
  assert.equal(convert('data', 1, 'KB', 'B'), 1000);
  assert.equal(convert('data', 1, 'KiB', 'B'), 1024);
  assert.notEqual(convert('data', 1, 'KB', 'B'), convert('data', 1, 'KiB', 'B'));
});
test('GB is 10^9 bytes, GiB is 2^30 bytes', () => {
  assert.equal(convert('data', 1, 'GB', 'B'), 1000000000);
  assert.equal(convert('data', 1, 'GiB', 'B'), 1073741824);
});
test('1 GiB is about 1.073741824 GB', () => {
  close(convert('data', 1, 'GiB', 'GB'), 1.073741824, 1e-12);
});
test('8 bits make one byte', () => {
  assert.equal(convert('data', 8, 'bit', 'B'), 1);
});

// --- Temperature (affine) ------------------------------------------------
test('0 °C is 32 °F and 273.15 K', () => {
  close(convert('temperature', 0, 'C', 'F'), 32, 1e-12);
  close(convert('temperature', 0, 'C', 'K'), 273.15, 1e-12);
});
test('100 °C is 212 °F (boiling point of water)', () => {
  close(convert('temperature', 100, 'C', 'F'), 212, 1e-12);
});
test('-40 is the Celsius/Fahrenheit crossover', () => {
  close(convert('temperature', -40, 'C', 'F'), -40, 1e-12);
  close(convert('temperature', -40, 'F', 'C'), -40, 1e-12);
});
test('37 °C body temperature is 98.6 °F', () => {
  close(convert('temperature', 37, 'C', 'F'), 98.6, 1e-12);
});
test('absolute zero: 0 K = -273.15 °C = -459.67 °F', () => {
  close(convert('temperature', 0, 'K', 'C'), -273.15, 1e-12);
  close(convert('temperature', 0, 'K', 'F'), -459.67, 1e-9);
});
test('temperature below absolute zero is rejected', () => {
  assert.throws(() => convert('temperature', -300, 'C', 'F'), /absolute zero/);
  assert.throws(() => convert('temperature', -1, 'K', 'C'), /absolute zero/);
  assert.throws(() => convert('temperature', -500, 'F', 'K'), /absolute zero/);
});

// --- Everyday conversions and round-trips --------------------------------
test('1 km is 1000 m, 1 tonne is 1000 kg, 1 m³ is 1000 L', () => {
  assert.equal(convert('length', 1, 'km', 'm'), 1000);
  assert.equal(convert('mass', 1, 't', 'kg'), 1000);
  assert.equal(convert('volume', 1, 'm3', 'L'), 1000);
});
test('time: day, week and Julian year in seconds', () => {
  assert.equal(convert('time', 1, 'd', 's'), 86400);
  assert.equal(convert('time', 1, 'wk', 'd'), 7);
  assert.equal(convert('time', 1, 'yr', 'd'), 365.25);
  assert.equal(convert('time', 90, 'min', 'h'), 1.5);
});
test('converting a unit to itself returns the value', () => {
  assert.equal(convert('length', 42.5, 'km', 'km'), 42.5);
  assert.equal(convert('temperature', 20, 'C', 'C'), 20);
});
test('zero converts to zero in linear categories', () => {
  assert.equal(convert('mass', 0, 'lb', 'kg'), 0);
  assert.equal(convert('data', 0, 'GB', 'MiB'), 0);
});
test('negative values convert linearly (length, mass)', () => {
  close(convert('length', -5, 'm', 'cm'), -500, 1e-12);
  close(convert('mass', -2, 'kg', 'g'), -2000, 1e-12);
});
test('round-trips return the original value', () => {
  const cases = [
    ['length', 123.456, 'mi', 'km'],
    ['mass', 78.9, 'kg', 'lb'],
    ['volume', 2.5, 'galUS', 'mL'],
    ['speed', 88, 'kmh', 'mph'],
    ['data', 3.75, 'GiB', 'MB'],
    ['time', 100000, 's', 'd'],
    ['temperature', 21.5, 'C', 'F']
  ];
  for (const [category, value, from, to] of cases) {
    const there = convert(category, value, from, to);
    const back = convert(category, there, to, from);
    close(back, value, 1e-12);
  }
});

// --- Invalid input --------------------------------------------------------
test('unknown category throws', () => {
  assert.throws(() => convert('area', 1, 'm', 'km'), /Unknown category/);
});
test('unknown unit throws', () => {
  assert.throws(() => convert('length', 1, 'm', 'furlong'), /Unknown unit/);
  assert.throws(() => convert('temperature', 1, 'C', 'R'), /Unknown unit/);
});
test('non-finite and non-numeric values throw', () => {
  assert.throws(() => convert('length', NaN, 'm', 'km'), /finite/);
  assert.throws(() => convert('length', Infinity, 'm', 'km'), /finite/);
  assert.throws(() => convert('length', '5', 'm', 'km'), /finite/);
  assert.throws(() => convert('length', undefined, 'm', 'km'), /finite/);
});

// --- Manual-rate currency -------------------------------------------------
test('currency: amount times the manual rate', () => {
  close(convertCurrency(100, 1550), 155000, 1e-12);
  close(convertCurrency(50, 0.92), 46, 1e-12);
  assert.equal(convertCurrency(0, 1550), 0);
});
test('currency: inverse rate converts back', () => {
  const rate = 1550;
  close(convertCurrency(convertCurrency(25, rate), 1 / rate), 25, 1e-12);
});
test('currency: zero, negative or non-finite rate throws', () => {
  assert.throws(() => convertCurrency(100, 0), /greater than zero/);
  assert.throws(() => convertCurrency(100, -1.5), /greater than zero/);
  assert.throws(() => convertCurrency(100, NaN), /finite/);
  assert.throws(() => convertCurrency('100', 2), /finite/);
});

// --- Formatting -----------------------------------------------------------
test('formatNumber trims to sensible significant figures', () => {
  assert.equal(formatNumber(0), '0');
  assert.equal(formatNumber(1.609344), '1.609344');
  assert.equal(formatNumber(0.30000000000000004), '0.3');
  assert.equal(formatNumber(98.60000000000001), '98.6');
  assert.equal(formatNumber(2.5), '2.5');
});
test('formatNumber groups thousands', () => {
  assert.equal(formatNumber(155000), '155,000');
  assert.equal(formatNumber(1234567.891), '1,234,567.891');
});
test('formatNumber keeps small decimals readable', () => {
  assert.equal(formatNumber(0.000001), '0.000001');
  assert.equal(formatNumber(0.45359237), '0.45359237');
});
test('formatNumber uses scientific notation at extremes', () => {
  assert.equal(formatNumber(1.5e21), '1.5e+21');
  assert.equal(formatNumber(3e-9), '3e-9');
});
test('formatNumber rejects non-finite values', () => {
  assert.throws(() => formatNumber(NaN), /finite/);
  assert.throws(() => formatNumber(Infinity), /finite/);
});

// --- Catalogue ------------------------------------------------------------
test('catalogue lists all seven categories with units', () => {
  const categories = listCategories().map((c) => c.key);
  assert.deepEqual(categories, [
    'length', 'mass', 'temperature', 'volume', 'speed', 'data', 'time'
  ]);
  for (const key of categories) {
    assert.ok(listUnits(key).length >= 3, key + ' should have at least 3 units');
  }
});

console.log('\n' + passed + ' tests passed.');
