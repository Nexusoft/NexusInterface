import { matchesPair, readOrders } from './model';
import { orderLevel } from './marketData';

export function marketTokens(records, includeUnnamed = false) {
  const tokens = new Map();
  for (const record of records) {
    const token = String(record.token || record.address || '');
    if (!token || token === '0') continue;
    const ticker = String(record.ticker || record.token_name || record.name || '').trim();
    const name = ticker.replace(/^local:/i, '');
    // Hide address fallbacks and generated numeric names, while retaining
    // readable tickers that contain digits (for example, TOKEN2).
    if (!includeUnnamed && (!name || name === token || /^[1-9A-HJ-NP-Za-km-z]{40,}$/.test(name) ||
        (name.length >= 16 && /^\d+(?:[xX]\d+)*$/.test(name)))) continue;
    tokens.set(token, { token, ticker: ticker || token });
  }
  return [...tokens.values()];
}

export function sortMarkets(tokens, volumes, selectedToken) {
  const seen = new Set();
  const nameKey = (ticker) => ticker.replace(/^local:/i, '').trim().toLowerCase();
  const selected = tokens.find(({ token }) => token === selectedToken);
  return [...tokens].sort((a, b) => {
    const av = volumes[a.token], bv = volumes[b.token];
    if (av == null && bv != null) return 1;
    if (bv == null && av != null) return -1;
    return (bv ?? 0) - (av ?? 0) || a.ticker.localeCompare(b.ticker) || a.token.localeCompare(b.token);
  }).filter(({ token, ticker }) => {
    const name = nameKey(ticker);
    // Keep the exact market being traded if refreshed rankings change.
    if (selected && name === nameKey(selected.ticker) && token !== selectedToken) return false;
    if (seen.has(name)) return false;
    seen.add(name);
    return true;
  });
}

export async function loadTokens(api, active = () => true, includeUnnamed = false) {
  const records = [];
  const limit = 100;
  for (let page = 0; active(); page += 1) {
    const rows = await api('register/list/finance:token', { limit, page, sort: 'created', order: 'asc' });
    if (!Array.isArray(rows)) throw new Error('Token registry unavailable');
    records.push(...rows);
    if (rows.length < limit) return marketTokens(records, includeUnnamed);
  }
  return [];
}

// Sum both sides in NXS, not incomparable token units. The core timestamps
// describe order creation, so this is total indexed volume, not 24h volume.
export async function loadVolume(api, token, active = () => true) {
  let volume = 0;
  const limit = 100;
  for (let offset = 0; active(); offset += limit) {
    const result = await api('market/list/executed', { market: `0/${token}`, limit, offset, sort: 'timestamp', order: 'asc' });
    const rows = readOrders(result);
    for (const row of rows) {
      if (!matchesPair(row, token)) continue;
      const level = orderLevel(row);
      if (!level) throw new Error('Invalid executed order');
      volume += level.size;
    }
    // Each side has its own limit and offset in the core API.
    const more = Array.isArray(result.orders) ? rows.length >= limit
      : result.bids.length >= limit || result.asks.length >= limit;
    if (!more) return volume;
  }
  return null;
}
