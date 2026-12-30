'use strict';

/*
 * PoliConvert conversion engine.
 * Pure functions with no DOM access, so the same file runs in the
 * browser (as window.PoliConvert) and in Node (via module.exports).
 *
 * Every linear category converts through a base unit:
 *   result = value * factor(from) / factor(to)
 * Factors are exact where an exact definition exists, e.g.
 *   inch = 25.4 mm, pound = 0.45359237 kg, mile = 1609.344 m,
 *   US gallon = 3.785411784 L.
 * Temperature is affine (offset + scale) and handled separately.
 * Data units distinguish decimal (KB = 1000 B) from binary
 * (KiB = 1024 B) prefixes, per IEC 80000-13.
 */

var CATEGORIES = {
  length: {
    label: 'Length',
    base: 'm',
    units: {
      mm: { label: 'Millimetre (mm)', factor: 0.001 },
      cm: { label: 'Centimetre (cm)', factor: 0.01 },
      m: { label: 'Metre (m)', factor: 1 },
      km: { label: 'Kilometre (km)', factor: 1000 },
      in: { label: 'Inch (in)', factor: 0.0254 },
      ft: { label: 'Foot (ft)', factor: 0.3048 },
      yd: { label: 'Yard (yd)', factor: 0.9144 },
      mi: { label: 'Mile (mi)', factor: 1609.344 },
      nmi: { label: 'Nautical mile (nmi)', factor: 1852 }
    }
  },
  mass: {
    label: 'Mass',
    base: 'kg',
    units: {
      mg: { label: 'Milligram (mg)', factor: 0.000001 },
      g: { label: 'Gram (g)', factor: 0.001 },
      kg: { label: 'Kilogram (kg)', factor: 1 },
      t: { label: 'Tonne (t)', factor: 1000 },
      oz: { label: 'Ounce (oz)', factor: 0.028349523125 },
      lb: { label: 'Pound (lb)', factor: 0.45359237 },
      st: { label: 'Stone (st)', factor: 6.35029318 }
    }
  },
  temperature: {
    label: 'Temperature',
    base: 'C',
    units: {
      C: { label: 'Celsius (°C)' },
      F: { label: 'Fahrenheit (°F)' },
      K: { label: 'Kelvin (K)' }
    }
  },
  volume: {
    label: 'Volume',
    base: 'L',
    units: {
      mL: { label: 'Millilitre (mL)', factor: 0.001 },
      L: { label: 'Litre (L)', factor: 1 },
      m3: { label: 'Cubic metre (m³)', factor: 1000 },
      galUS: { label: 'US gallon (gal)', factor: 3.785411784 },
      qtUS: { label: 'US quart (qt)', factor: 0.946352946 },
      ptUS: { label: 'US pint (pt)', factor: 0.473176473 },
      cupUS: { label: 'US cup', factor: 0.2365882365 },
      flozUS: { label: 'US fluid ounce (fl oz)', factor: 0.0295735295625 },
      galImp: { label: 'Imperial gallon (gal)', factor: 4.54609 }
    }
  },
  speed: {
    label: 'Speed',
    base: 'mps',
    units: {
      mps: { label: 'Metres per second (m/s)', factor: 1 },
      kmh: { label: 'Kilometres per hour (km/h)', factor: 1000 / 3600 },
      mph: { label: 'Miles per hour (mph)', factor: 0.44704 },
      kn: { label: 'Knot (kn)', factor: 1852 / 3600 },
      fps: { label: 'Feet per second (ft/s)', factor: 0.3048 }
    }
  },
  data: {
    label: 'Data storage',
    base: 'B',
    units: {
      bit: { label: 'Bit (bit)', factor: 0.125 },
      B: { label: 'Byte (B)', factor: 1 },
      KB: { label: 'Kilobyte (KB = 1,000 B)', factor: 1000 },
      MB: { label: 'Megabyte (MB = 1,000 KB)', factor: 1000000 },
      GB: { label: 'Gigabyte (GB = 1,000 MB)', factor: 1000000000 },
      TB: { label: 'Terabyte (TB = 1,000 GB)', factor: 1000000000000 },
      KiB: { label: 'Kibibyte (KiB = 1,024 B)', factor: 1024 },
      MiB: { label: 'Mebibyte (MiB = 1,024 KiB)', factor: 1048576 },
      GiB: { label: 'Gibibyte (GiB = 1,024 MiB)', factor: 1073741824 },
      TiB: { label: 'Tebibyte (TiB = 1,024 GiB)', factor: 1099511627776 }
    }
  },
  time: {
    label: 'Time',
    base: 's',
    units: {
      ms: { label: 'Millisecond (ms)', factor: 0.001 },
      s: { label: 'Second (s)', factor: 1 },
      min: { label: 'Minute (min)', factor: 60 },
      h: { label: 'Hour (h)', factor: 3600 },
      d: { label: 'Day (d)', factor: 86400 },
      wk: { label: 'Week (wk)', factor: 604800 },
      yr: { label: 'Year (365.25 days)', factor: 31557600 }
    }
  }
};

function assertFiniteNumber(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(name + ' must be a finite number.');
  }
}

function getCategory(category) {
  var cat = CATEGORIES[category];
  if (!cat) {
    throw new Error('Unknown category: ' + category);
  }
  return cat;
}

function getUnit(category, unit) {
  var cat = getCategory(category);
  var found = cat.units[unit];
  if (!found) {
    throw new Error('Unknown unit "' + unit + '" for category "' + category + '".');
  }
  return found;
}

function listCategories() {
  return Object.keys(CATEGORIES).map(function (key) {
    return { key: key, label: CATEGORIES[key].label };
  });
}

function listUnits(category) {
  var cat = getCategory(category);
  return Object.keys(cat.units).map(function (key) {
    return { key: key, label: cat.units[key].label };
  });
}

var ABSOLUTE_ZERO_C = -273.15;

function temperatureToCelsius(value, from) {
  if (from === 'C') return value;
  if (from === 'F') return (value - 32) * 5 / 9;
  if (from === 'K') return value + ABSOLUTE_ZERO_C;
  throw new Error('Unknown temperature unit: ' + from);
}

function celsiusToTemperature(celsius, to) {
  if (to === 'C') return celsius;
  if (to === 'F') return celsius * 9 / 5 + 32;
  if (to === 'K') return celsius - ABSOLUTE_ZERO_C;
  throw new Error('Unknown temperature unit: ' + to);
}

function convertTemperature(value, from, to) {
  getUnit('temperature', from);
  getUnit('temperature', to);
  var celsius = temperatureToCelsius(value, from);
  // A tiny epsilon absorbs floating-point noise exactly at absolute zero.
  if (celsius < ABSOLUTE_ZERO_C - 1e-9) {
    throw new Error('Temperature is below absolute zero (-273.15 °C).');
  }
  if (celsius < ABSOLUTE_ZERO_C) celsius = ABSOLUTE_ZERO_C;
  return celsiusToTemperature(celsius, to);
}

/**
 * Convert `value` from one unit to another within a category.
 * Throws on unknown category/unit, non-finite value, or a
 * temperature below absolute zero.
 */
function convert(category, value, from, to) {
  assertFiniteNumber(value, 'Value');
  getCategory(category);
  if (category === 'temperature') {
    return convertTemperature(value, from, to);
  }
  var fromUnit = getUnit(category, from);
  var toUnit = getUnit(category, to);
  return value * fromUnit.factor / toUnit.factor;
}

/**
 * Manual-rate currency conversion. The rate is supplied by the user
 * (1 unit of the source currency = `rate` units of the target);
 * PoliConvert never fetches live exchange rates.
 */
function convertCurrency(amount, rate) {
  assertFiniteNumber(amount, 'Amount');
  assertFiniteNumber(rate, 'Exchange rate');
  if (rate <= 0) {
    throw new Error('Exchange rate must be greater than zero.');
  }
  return amount * rate;
}

/**
 * Format a number with sensible significant figures: up to 10
 * significant figures, trailing zeros trimmed, thousands grouped,
 * and scientific notation for very large or very small magnitudes.
 */
function formatNumber(value) {
  assertFiniteNumber(value, 'Value');
  if (value === 0) return '0';
  var abs = Math.abs(value);
  if (abs >= 1e15 || abs < 1e-7) {
    var exp = value.toExponential(6);
    // Trim trailing zeros in the mantissa: 1.500000e+21 -> 1.5e+21
    exp = exp.replace(/(\.\d*?)0+e/, '$1e').replace(/\.e/, 'e');
    return exp;
  }
  var rounded = Number(value.toPrecision(10));
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 10 });
}

var PoliConvert = {
  CATEGORIES: CATEGORIES,
  listCategories: listCategories,
  listUnits: listUnits,
  convert: convert,
  convertCurrency: convertCurrency,
  formatNumber: formatNumber
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = PoliConvert;
}
if (typeof window !== 'undefined') {
  window.PoliConvert = PoliConvert;
}
