import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '@emotion/react';
import { candlePoints, depthPoints } from './marketData';

__ = __context('DEX');
export const number = (n) => n == null || !Number.isFinite(n) ? '\u2014' : n.toLocaleString(undefined, { maximumSignificantDigits: 8 });

const buyColor = '#32cf8a';
const sellColor = '#f16675';

const intervalLabel = (value) => value === 'month' ? '1M' : value === 1440 ? '1D' : value >= 60 ? `${value / 60}h` : `${value}m`;

function ChartIcon({ type }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style={{ fill: 'none', stroke: 'currentColor' }} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {type === 'price' ? <path d="M3 3v18h18M6 16l5-6 4 3 6-7" fill="none" /> : <path d="m3 7 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5" />}
  </svg>;
}

function Plot({ series, time = false, label, filled = true, candles = false, dateScale = false, monthly = false, noTrades = false }) {
  const theme = useTheme();
  const id = useId().replace(/:/g, '');
  const [hover, setHover] = useState(null);
  const points = series.flatMap((s) => s.points);
  if (!points.length) return <div className="chart-empty">{noTrades ? __('No trades listed for this token.') : __('Waiting for market data')}</div>;
  const xs = points.map((p) => p.x), ys = points.flatMap((p) => candles ? [p.low, p.high] : [p.y]);
  const spacing = candles ? ((xs[1] - xs[0]) || 60000) * 0.6 : 0;
  const minX = Math.min(...xs) - spacing, maxX = Math.max(...xs) + spacing;
  const minY = time ? Math.min(...ys) : 0, maxY = Math.max(...ys);
  const pad = (maxY - minY) * 0.16 || maxY * 0.01 || 1;
  const low = time ? minY - pad * 2 : 0, high = maxY + pad;
  const left = 18, right = 890, top = 18, bottom = 246;
  const x = (v) => maxX === minX ? (left + right) / 2 : left + (v - minX) / (maxX - minX) * (right - left);
  const y = (v) => bottom - (v - low) / (high - low) * (bottom - top);
  const xLabel = (v) => dateScale ? new Date(v).toLocaleDateString([], monthly ? { month: 'short', year: '2-digit', timeZone: 'UTC' } : { month: 'short', day: 'numeric', timeZone: 'UTC' }) : time ? new Date(v).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : number(v);
  const priceLabel = (v) => time ? v.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: v < 0.01 ? 6 : 4 }) : number(v);
  const last = time ? points[points.length - 1] : null;
  const selected = hover == null ? null : points.reduce((a, b) => Math.abs(x(a.x) - hover) < Math.abs(x(b.x) - hover) ? a : b);
  return <svg viewBox="0 0 970 280" role="img" aria-label={label} className="market-chart" style={{ stroke: 'none' }} onPointerLeave={() => setHover(null)} onPointerMove={(event) => {
    const point = event.currentTarget.createSVGPoint();
    point.x = event.clientX; point.y = event.clientY;
    const matrix = event.currentTarget.getScreenCTM();
    if (matrix) setHover(Math.max(left, Math.min(right, point.matrixTransform(matrix.inverse()).x)));
  }}>
    <title>{label}</title>
    <defs>{series.map((s, i) => <linearGradient key={i} id={`${id}-fill-${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={s.color} stopOpacity="0.3" /><stop offset="100%" stopColor={s.color} stopOpacity="0.015" /></linearGradient>)}</defs>
    {[0, 1, 2, 3, 4, 5].map((i) => { const value = low + (high - low) * i / 5; return <g key={i}>
      <line x1={left} x2={right} y1={y(value)} y2={y(value)} stroke={theme.mixer(0.12)} />
      <text x={right + 12} y={y(value) + 4} fill={theme.mixer(0.8)} fontSize="12">{priceLabel(value)}</text>
    </g>; })}
    {Array.from({ length: 9 }, (_, i) => { const value = minX + (maxX - minX) * i / 8; return <g key={i}>
      <line x1={x(value)} x2={x(value)} y1={top} y2={bottom} stroke={theme.mixer(0.08)} />
      <text x={x(value)} y="268" textAnchor={i === 0 ? 'start' : i === 8 ? 'end' : 'middle'} fill={theme.mixer(0.8)} fontSize="12">{xLabel(value)}</text>
    </g>; })}
    {series.map((s, i) => <g key={s.label}>
      {filled && !candles && s.points.length > 1 && <polygon points={`${x(s.points[0].x)},${bottom} ${s.points.map((p) => `${x(p.x)},${y(p.y)}`).join(' ')} ${x(s.points[s.points.length - 1].x)},${bottom}`} fill={`url(#${id}-fill-${i})`} />}
      {!candles && <polyline points={s.points.map((p) => `${x(p.x)},${y(p.y)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />}
    </g>)}
    {candles && points.map((p) => {
      const color = p.close >= p.open ? buyColor : sellColor;
      const width = Math.max(2, Math.min(12, (right - left) / points.length * 0.65));
      return <g key={p.x}><line x1={x(p.x)} x2={x(p.x)} y1={y(p.high)} y2={y(p.low)} stroke={color} strokeWidth="1.2" /><rect x={x(p.x) - width / 2} y={Math.min(y(p.open), y(p.close))} width={width} height={Math.max(1.3, Math.abs(y(p.open) - y(p.close)))} fill={color}><title>{`${new Date(p.x).toLocaleString()} O ${number(p.open)} H ${number(p.high)} L ${number(p.low)} C ${number(p.close)}`}</title></rect></g>;
    })}
    {last && <g><line x1={left} x2={right} y1={y(last.y)} y2={y(last.y)} stroke={series[0].color} strokeDasharray="3 3" opacity="0.65" /><circle cx={x(last.x)} cy={y(last.y)} r="8" fill={series[0].color} opacity="0.14" /><circle cx={x(last.x)} cy={y(last.y)} r="3.5" fill={series[0].color} /><rect x={right + 5} y={y(last.y) - 10} width="74" height="20" rx="5" fill={series[0].color} /><text x={right + 42} y={y(last.y) + 4} textAnchor="middle" fill="#03161e" fontSize="12" fontWeight="400">{priceLabel(last.y)}</text></g>}
    {selected && <g pointerEvents="none"><line x1={x(selected.x)} x2={x(selected.x)} y1={top} y2={bottom} stroke={theme.mixer(0.5)} strokeDasharray="4 4" /><circle cx={x(selected.x)} cy={y(selected.y)} r="4" fill={theme.foreground} /><rect x={Math.min(right - 200, Math.max(left, x(selected.x) - 100))} y="22" width="200" height="28" rx="5" fill={theme.background} stroke={theme.mixer(0.25)} /><text x={Math.min(right - 100, Math.max(left + 100, x(selected.x)))} y="40" textAnchor="middle" fill={theme.foreground} fontSize="12">{xLabel(selected.x)} &middot; {priceLabel(selected.y)}</text></g>}
  </svg>;
}

export default function MarketCharts({ book, history, symbol, noTrades = false }) {
  const theme = useTheme();
  const [tab, setTab] = useState('price');
  const [minutes, setMinutes] = useState(15);
  const [mode, setMode] = useState('candles');
  const [expanded, setExpanded] = useState(false);
  const panelRef = useRef(null);
  const [expandedBounds, setExpandedBounds] = useState(null);
  useLayoutEffect(() => {
    if (!expanded) { setExpandedBounds(null); return undefined; }
    const content = panelRef.current?.closest('main');
    if (!content) return undefined;
    const updateBounds = () => {
      const rect = content.getBoundingClientRect();
      const inset = 12;
      setExpandedBounds({ left: rect.left + inset, top: rect.top + inset,
        width: Math.max(0, rect.width - inset * 2), height: Math.max(0, rect.height - inset * 2) });
    };
    updateBounds();
    const observer = new ResizeObserver(updateBounds);
    observer.observe(content);
    window.addEventListener('resize', updateBounds);
    return () => { observer.disconnect(); window.removeEventListener('resize', updateBounds); };
  }, [expanded]);
  useEffect(() => {
    if (!expanded) return undefined;
    const escape = (e) => { if (e.key === 'Escape') setExpanded(false); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [expanded]);
  const visible = useMemo(() => candlePoints(history, minutes).slice(-96), [history, minutes]);
  const last = visible[visible.length - 1];
  const change = last ? last.close - last.open : null;
  const interval = intervalLabel(minutes);
  const price = (v) => v == null ? '\u2014' : v.toFixed(4);
  const chartBlue = theme.primary;
  return <section ref={panelRef} style={expanded ? expandedBounds : undefined} className={`chart-panel ${expanded ? 'chart-expanded' : ''}`}>
    <div className="panel-heading chart-toolbar"><div className="segments" aria-label={__('Chart type')}>
      {[['price', __('Chart')], ['depth', __('Depth')]].map(([value, title]) => <button key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)}><ChartIcon type={value} />{title}</button>)}
    </div></div>
    <div className="candle-toolbar">
      <div className="candle-quote"><strong>NXS / {symbol || '\u2014'}{tab === 'price' && ` \u00b7 ${interval}`}</strong>{tab === 'price' && <div className="ohlc" aria-label={__('Latest candle')}><span>O<b>{price(last?.open)}</b></span><span>H<b>{price(last?.high)}</b></span><span>L<b>{price(last?.low)}</b></span><span>C<b>{price(last?.close)}</b></span><span className={change >= 0 ? 'bid' : 'ask'}>{change == null ? '\u2014' : `${change >= 0 ? '+' : ''}${price(change)} (${last.open ? (change / last.open * 100).toFixed(2) : '0.00'}%)`}</span></div>}</div>
      <div className="candle-controls">{tab === 'price' && <><div className="segments candle-intervals" aria-label={__('Candle interval')}>{[1, 5, 15, 60, 240, 1440].map((m) => <button key={m} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{intervalLabel(m)}</button>)}</div><div className="segments candle-modes" aria-label={__('Chart style')}><button type="button" title={__('Candlesticks')} aria-label={__('Candlesticks')} aria-pressed={mode === 'candles'} onClick={() => setMode('candles')}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M7 2v5m0 10v5M17 2v3m0 10v7" /><path d="M4 7h6v10H4zM14 5h6v10h-6z" /></svg></button><button type="button" title={__('Line chart')} aria-label={__('Line chart')} aria-pressed={mode === 'line'} onClick={() => setMode('line')}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m2 19 6-7 5 3 9-12M17 3h5v5" /></svg></button></div></>}<button type="button" className="chart-expand" aria-label={expanded ? __('Restore chart') : __('Expand chart')} title={expanded ? __('Restore chart') : __('Expand chart')} aria-pressed={expanded} onClick={() => setExpanded(!expanded)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M3 3l6 6m6 6 6 6M21 3l-6 6M9 15l-6 6" /></svg></button></div>
    </div>
    {tab === 'price' ? <Plot noTrades={noTrades} key={`${minutes}-${mode}`} time dateScale={minutes === 1440 || minutes === 'month'} monthly={minutes === 'month'} filled={false} candles={mode === 'candles'} label={__('Observed midpoint OHLC chart')} series={[{ label: __('Midpoint'), color: chartBlue, points: visible }]} />
      : <Plot noTrades={noTrades} label={__('Order book depth chart')} series={[{ label: __('Bids'), color: buyColor, points: depthPoints(book.bids) }, { label: __('Asks'), color: sellColor, points: depthPoints(book.asks) }]} />}
  </section>;
}
