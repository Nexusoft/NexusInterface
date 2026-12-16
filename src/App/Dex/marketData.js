// Display-only calculations. Trade amounts retain their original decimal strings.
export function orderLevel(order) {
  const ask = String(order.contract?.token) === '0';
  const size = Number(ask ? order.contract?.amount : order.order?.amount);
  const total = Number(ask ? order.order?.amount : order.contract?.amount);
  const price = total / size;
  return size > 0 && total > 0 && Number.isFinite(price) && Number.isFinite(size)
    ? { order, ask, size, total, price } : null;
}

export function marketBook(orders) {
  const levels = orders.map(orderLevel).filter(Boolean);
  const bids = levels.filter((l) => !l.ask).sort((a, b) => b.price - a.price);
  const asks = levels.filter((l) => l.ask).sort((a, b) => a.price - b.price);
  const bid = bids[0]?.price;
  const ask = asks[0]?.price;
  return { bids, asks, bid, ask, midpoint: bid != null && ask != null ? (bid + ask) / 2 : null,
    spread: bid != null && ask != null ? ask - bid : null };
}

export function depthPoints(levels) {
  let cumulative = 0;
  return levels.map((level) => ({ x: level.price, y: (cumulative += level.size) }));
}

// Aggregate observed samples only; gaps remain gaps, and missing volume stays absent.
export function candlePoints(history, minutes) {
  if (minutes !== 'month' && (!Number.isFinite(minutes) || minutes <= 0)) return [];
  const interval = minutes * 60000;
  const buckets = new Map();
  for (const point of [...history].filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y)).sort((a, b) => a.x - b.x)) {
    const date = new Date(point.x);
    const x = minutes === 'month' ? Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) : Math.floor(point.x / interval) * interval;
    let candle = buckets.get(x);
    if (!candle) {
      candle = { x, open: point.y, high: point.y, low: point.y, close: point.y, y: point.y };
      buckets.set(x, candle);
    }
    candle.high = Math.max(candle.high, point.y);
    candle.low = Math.min(candle.low, point.y);
    candle.close = point.y;
    candle.y = point.y;
    if (Number.isFinite(point.volume) && point.volume >= 0) candle.volume = (candle.volume || 0) + point.volume;
  }
  return [...buckets.values()];
}
