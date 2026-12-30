'use strict';

/* PoliConvert UI. All conversion maths lives in convert.js. */

(function () {
  var engine = window.PoliConvert;

  var DEFAULT_PAIRS = {
    length: ['km', 'mi'],
    mass: ['kg', 'lb'],
    temperature: ['C', 'F'],
    volume: ['L', 'galUS'],
    speed: ['kmh', 'mph'],
    data: ['GB', 'GiB'],
    time: ['h', 'min']
  };
  var FAVOURITES_KEY = 'policonvert-favourites';
  var HISTORY_KEY = 'policonvert-history';
  var THEME_KEY = 'policonvert-theme';
  var HISTORY_LIMIT = 30;

  function $(id) { return document.getElementById(id); }

  var categorySelect = $('category');
  var fromValue = $('from-value');
  var fromUnit = $('from-unit');
  var toValue = $('to-value');
  var toUnit = $('to-unit');
  var resultLine = $('result-line');
  var errorLine = $('error-line');
  var favouriteBtn = $('favourite-btn');
  var copyFeedback = $('copy-feedback');

  var currencyAmount = $('currency-amount');
  var currencyFrom = $('currency-from');
  var currencyRate = $('currency-rate');
  var currencyResult = $('currency-result');
  var currencyTo = $('currency-to');
  var currencyLine = $('currency-line');
  var currencyError = $('currency-error');
  var currencyFeedback = $('currency-feedback');

  function storageGet(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function storageSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* storage full or blocked: feature simply will not persist */ }
  }

  function unitLabel(category, unit) {
    var units = engine.listUnits(category);
    for (var i = 0; i < units.length; i++) {
      if (units[i].key === unit) return units[i].label;
    }
    return unit;
  }
  function shortUnit(category, unit) {
    // "Kilometre (km)" -> "km"; falls back to the full label.
    var label = unitLabel(category, unit);
    var match = label.match(/\(([^)]+)\)/);
    return match ? match[1].replace(/ = .*$/, '') : label;
  }

  function fillSelect(select, options, selected) {
    select.innerHTML = '';
    options.forEach(function (option) {
      var el = document.createElement('option');
      el.value = option.key;
      el.textContent = option.label;
      select.appendChild(el);
    });
    if (selected) select.value = selected;
  }

  function parseNumber(text) {
    var cleaned = String(text).trim().replace(/,/g, '');
    if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
    var value = Number(cleaned);
    return Number.isFinite(value) ? value : null;
  }

  // --- Favourites -------------------------------------------------------
  function loadFavourites() {
    var list = storageGet(FAVOURITES_KEY, []);
    return Array.isArray(list) ? list : [];
  }
  function isFavourite(category, from, to) {
    return loadFavourites().some(function (f) {
      return f.category === category && f.from === from && f.to === to;
    });
  }
  function renderFavourites() {
    var list = loadFavourites();
    var ul = $('favourites-list');
    ul.innerHTML = '';
    $('favourites-empty').hidden = list.length > 0;
    list.forEach(function (fav, index) {
      var li = document.createElement('li');
      li.className = 'chip';

      var apply = document.createElement('button');
      apply.type = 'button';
      apply.textContent =
        '★ ' + shortUnit(fav.category, fav.from) + ' → ' + shortUnit(fav.category, fav.to);
      apply.setAttribute('aria-label',
        'Use favourite: ' + unitLabel(fav.category, fav.from) +
        ' to ' + unitLabel(fav.category, fav.to));
      apply.addEventListener('click', function () {
        categorySelect.value = fav.category;
        populateUnits(fav.from, fav.to);
        updateConversion(false);
        fromValue.focus();
      });

      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'chip-remove';
      remove.textContent = '✕';
      remove.setAttribute('aria-label', 'Remove this favourite pair');
      remove.addEventListener('click', function () {
        var current = loadFavourites();
        current.splice(index, 1);
        storageSet(FAVOURITES_KEY, current);
        renderFavourites();
        syncFavouriteButton();
      });

      li.appendChild(apply);
      li.appendChild(remove);
      ul.appendChild(li);
    });
  }
  function syncFavouriteButton() {
    var active = isFavourite(categorySelect.value, fromUnit.value, toUnit.value);
    favouriteBtn.setAttribute('aria-pressed', String(active));
    favouriteBtn.innerHTML = active ? '★ Favourited' : '☆ Favourite pair';
  }
  favouriteBtn.addEventListener('click', function () {
    var category = categorySelect.value;
    var from = fromUnit.value;
    var to = toUnit.value;
    var list = loadFavourites();
    if (isFavourite(category, from, to)) {
      list = list.filter(function (f) {
        return !(f.category === category && f.from === from && f.to === to);
      });
    } else {
      list.push({ category: category, from: from, to: to });
    }
    storageSet(FAVOURITES_KEY, list);
    renderFavourites();
    syncFavouriteButton();
  });

  // --- History ----------------------------------------------------------
  function loadHistory() {
    var list = storageGet(HISTORY_KEY, []);
    return Array.isArray(list) ? list : [];
  }
  function addHistory(text) {
    var list = loadHistory();
    if (list.length && list[0].text === text) return;
    list.unshift({ text: text, at: new Date().toISOString() });
    storageSet(HISTORY_KEY, list.slice(0, HISTORY_LIMIT));
    renderHistory();
  }
  function renderHistory() {
    var list = loadHistory();
    var ul = $('history-list');
    ul.innerHTML = '';
    $('history-empty').hidden = list.length > 0;
    list.forEach(function (entry) {
      var li = document.createElement('li');
      var text = document.createElement('span');
      text.textContent = entry.text;
      var when = document.createElement('span');
      when.className = 'when';
      var date = new Date(entry.at);
      when.textContent = isNaN(date.getTime())
        ? ''
        : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) +
          ' ' + date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      li.appendChild(text);
      li.appendChild(when);
      ul.appendChild(li);
    });
  }
  $('history-clear').addEventListener('click', function () {
    storageSet(HISTORY_KEY, []);
    renderHistory();
  });

  // --- Unit converter ---------------------------------------------------
  function populateUnits(from, to) {
    var category = categorySelect.value;
    var units = engine.listUnits(category);
    var defaults = DEFAULT_PAIRS[category] || [units[0].key, units[1].key];
    fillSelect(fromUnit, units, from || defaults[0]);
    fillSelect(toUnit, units, to || defaults[1]);
    syncFavouriteButton();
  }

  function updateConversion(recordHistory) {
    var category = categorySelect.value;
    var value = parseNumber(fromValue.value);
    errorLine.hidden = true;
    if (value === null) {
      toValue.value = '';
      resultLine.textContent = 'Enter a number to convert.';
      return;
    }
    try {
      var result = engine.convert(category, value, fromUnit.value, toUnit.value);
      var formatted = engine.formatNumber(result);
      toValue.value = formatted;
      var line =
        engine.formatNumber(value) + ' ' + shortUnit(category, fromUnit.value) +
        ' = ' + formatted + ' ' + shortUnit(category, toUnit.value);
      resultLine.textContent = line;
      if (recordHistory) addHistory(line);
    } catch (err) {
      toValue.value = '';
      resultLine.textContent = '';
      errorLine.textContent = err.message;
      errorLine.hidden = false;
    }
  }

  categorySelect.addEventListener('change', function () {
    populateUnits();
    updateConversion(false);
  });
  [fromUnit, toUnit].forEach(function (select) {
    select.addEventListener('change', function () {
      syncFavouriteButton();
      updateConversion(false);
    });
  });
  fromValue.addEventListener('input', function () { updateConversion(false); });
  fromValue.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') updateConversion(true);
  });
  $('convert-btn').addEventListener('click', function () { updateConversion(true); });
  $('swap').addEventListener('click', function () {
    var from = fromUnit.value;
    fromUnit.value = toUnit.value;
    toUnit.value = from;
    if (toValue.value) fromValue.value = toValue.value.replace(/,/g, '');
    syncFavouriteButton();
    updateConversion(false);
  });
  $('copy-btn').addEventListener('click', function () {
    copyText(resultLine.textContent, copyFeedback);
  });

  // --- Currency (manual rate) -------------------------------------------
  function updateCurrency(recordHistory) {
    var amount = parseNumber(currencyAmount.value);
    var rate = parseNumber(currencyRate.value);
    var from = currencyFrom.value.trim().toUpperCase() || 'FROM';
    var to = currencyTo.value.trim().toUpperCase() || 'TO';
    currencyError.hidden = true;
    if (amount === null || rate === null) {
      currencyResult.value = '';
      currencyLine.textContent = rate === null
        ? 'Enter your exchange rate to convert (manual rate, not live).'
        : 'Enter an amount to convert.';
      return;
    }
    try {
      var result = engine.convertCurrency(amount, rate);
      var formatted = engine.formatNumber(result);
      currencyResult.value = formatted;
      var line =
        engine.formatNumber(amount) + ' ' + from + ' = ' + formatted + ' ' + to +
        ' (manual rate 1 ' + from + ' = ' + engine.formatNumber(rate) + ' ' + to + ')';
      currencyLine.textContent = line;
      if (recordHistory) addHistory(line);
    } catch (err) {
      currencyResult.value = '';
      currencyLine.textContent = '';
      currencyError.textContent = err.message;
      currencyError.hidden = false;
    }
  }
  [currencyAmount, currencyRate, currencyFrom, currencyTo].forEach(function (input) {
    input.addEventListener('input', function () { updateCurrency(false); });
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') updateCurrency(true);
    });
  });
  $('currency-convert-btn').addEventListener('click', function () {
    updateCurrency(true);
  });
  $('currency-swap-btn').addEventListener('click', function () {
    var rate = parseNumber(currencyRate.value);
    var from = currencyFrom.value;
    currencyFrom.value = currencyTo.value;
    currencyTo.value = from;
    if (rate !== null && rate > 0) {
      currencyRate.value = String(Number((1 / rate).toPrecision(10)));
    }
    if (currencyResult.value) {
      currencyAmount.value = currencyResult.value.replace(/,/g, '');
    }
    updateCurrency(false);
  });
  $('currency-copy-btn').addEventListener('click', function () {
    copyText(currencyLine.textContent, currencyFeedback);
  });

  function copyText(text, feedback) {
    if (!text) {
      feedback.textContent = 'Nothing to copy yet — run a conversion first.';
      return;
    }
    function done() { feedback.textContent = 'Copied: ' + text; }
    function failed() { feedback.textContent = 'Copy failed; select the result and copy it manually.'; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, failed);
    } else {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'absolute';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy') ? done() : failed();
      } catch (e) {
        failed();
      }
      document.body.removeChild(area);
    }
  }

  // --- Theme -------------------------------------------------------------
  var themeToggle = $('theme-toggle');
  function currentTheme() {
    var set = document.documentElement.getAttribute('data-theme');
    if (set === 'dark' || set === 'light') return set;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function syncThemeButton() {
    var dark = currentTheme() === 'dark';
    themeToggle.textContent = dark ? 'Light theme' : 'Dark theme';
    themeToggle.setAttribute('aria-pressed', String(dark));
  }
  themeToggle.addEventListener('click', function () {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
    syncThemeButton();
  });

  // --- Init ---------------------------------------------------------------
  fillSelect(categorySelect, engine.listCategories(), 'length');
  populateUnits();
  updateConversion(false);
  updateCurrency(false);
  renderFavourites();
  renderHistory();
  syncThemeButton();
})();
