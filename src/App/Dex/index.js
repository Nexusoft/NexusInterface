import { accountsQuery } from 'lib/user';
import { useAtomValue } from 'jotai';
import { activeSessionIdAtom, userGenesisAtom } from 'lib/session';
import { useEffect, useRef, useState } from 'react';
import { useTheme } from '@emotion/react';

import GridTracers from 'components/GridTracers';
import Button from 'components/Button';
import NewAccountModal from 'components/NewAccountModal';
import RequireLoggedIn from 'components/RequireLoggedIn';
import { openModal } from 'lib/ui';
import Panel from 'components/Panel';
import Icon from 'components/Icon';
import swapIcon from 'icons/swap.svg';
import RegistryIcon from '../Registry/RegistryIcon';
import chartIcon from 'icons/bar-chart.svg';
import { callAPI } from 'lib/api';
import { confirm, confirmPin } from 'lib/dialog';
import { balancesQuery } from 'lib/user';

import { store } from 'lib/store';
import Page from './styles';
import { loadTokens, loadVolume, marketTokens, sortMarkets } from './markets';
import { loadListings } from 'lib/dexListing';
import MarketCharts, { number } from './MarketCharts';
import { marketBook, orderLevel } from './marketData';
import { estimateReceive, matchesPair, readOrders, units, validateOrder } from './model';

__ = __context('DEX');

function OrderIcon({ type }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" style={{ fill: 'none', stroke: 'currentColor', flexShrink: 0 }} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {type === 'history' ? <><circle cx="12" cy="12" r="9" /><path d="M12 6v6l4 2" /></> : type === 'wallet' ? <><path d="M20 7H4V4l14-2v5M4 7v14h16V7M20 11h-6v6h6" /><circle cx="17" cy="14" r=".6" /></> : <><rect x="5" y="4" width="14" height="18" rx="2" /><path d="M9 2h6v5H9zM8 11h8M8 15h8M8 18h5" /></>}
  </svg>;
}

function DexFrame({ children }) {
  const { modern } = useTheme();
  return modern ? <Page>{children}</Page> : (
    <Panel icon={swapIcon} title={__('DEX')}><Page>{children}</Page></Panel>
  );
}

export default function Dex() {
  return <RequireLoggedIn><DexContent /></RequireLoggedIn>;
}

function DexContent() {
  const { modern } = useTheme();
  const session = useAtomValue(activeSessionIdAtom);
  const genesis = useAtomValue(userGenesisAtom);
  const accounts = accountsQuery.use() || [];
  const [quote, setQuote] = useState('');
  const [registryTokens, setRegistryTokens] = useState([]);
  const [volumes, setVolumes] = useState({});
  const [marketsLoading, setMarketsLoading] = useState(true);
  const [marketsError, setMarketsError] = useState('');
  const [volumeError, setVolumeError] = useState(false);
  const [side, setSide] = useState('buy');
  const [fromAddress, setFrom] = useState('');
  const [toAddress, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [price, setPrice] = useState('');
  const [orders, setOrders] = useState([]);
  const [mine, setMine] = useState([]);
  const [history, setHistory] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [ownExecutions, setOwnExecutions] = useState([]);
  const [executionError, setExecutionError] = useState('');
  const [ownExecutionError, setOwnExecutionError] = useState('');
  const [ordersTab, setOrdersTab] = useState('open');
  const [updated, setUpdated] = useState(null);
  const [feedError, setFeedError] = useState('');
  const book = marketBook(orders);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [revision, setRevision] = useState(0);
  const lock = useRef(false);
  const context = useRef(0);
  const signedIn = !!genesis;
  const tokens = sortMarkets(registryTokens, volumes, quote);
  const unlistedAccounts = marketTokens(accounts.filter(a => a.token), true).filter(a => !tokens.some(t => t.token === a.token));
  const quoteAccount = tokens.find((a) => String(a.token) === quote);
  const tokenLabel = (name) => `${__('Nexus token')}: ${name}`;
  const symbol = quote ? tokenLabel(quoteAccount?.ticker || quoteAccount?.token_name || quote) : '';
  const fromToken = side === 'buy' ? '0' : quote;
  const toToken = side === 'buy' ? quote : '0';
  const fromAccounts = accounts.filter((a) => String(a.token) === fromToken);
  const toAccounts = accounts.filter((a) => String(a.token) === toToken);
  const from = fromAddress ? fromAccounts.find((a) => a.address === fromAddress)
    : fromAccounts.find((a) => Number(a.balance) > 0) || fromAccounts[0];
  const to = toAddress ? toAccounts.find((a) => a.address === toAddress) : toAccounts[0];
  const hasNxsAccount = accounts.some((a) => String(a.token) === '0');


  useEffect(() => {
    let active = true;
    let timer;
    setRegistryTokens([]); setVolumes({});
    async function refreshMarkets() {
      setMarketsLoading(true); setMarketsError(''); setVolumeError(false);
      try {
        const [discovered, listings] = await Promise.all([loadTokens(callAPI, () => active, true), loadListings(callAPI, () => active)]);
        const listed = discovered.filter(token => listings.get(token.token) === true);
        if (!active) return;
        setRegistryTokens(listed);
        let next = 0;
        const ranked = {};
        let failed = false;
        await Promise.all(Array.from({ length: 3 }, async () => {
          while (active && next < listed.length) {
            const token = listed[next++].token;
            try { ranked[token] = await loadVolume(callAPI, token, () => active); }
            catch (_) { ranked[token] = null; failed = true; }
          }
        }));
        if (active) { setVolumes(ranked); setVolumeError(failed); }
      } catch (e) {
        if (active) { setRegistryTokens([]); setMarketsError(e?.message || __('Unable to load all markets.')); }
      } finally {
        if (active) { setMarketsLoading(false); timer = setTimeout(refreshMarkets, 300000); }
      }
    }
    refreshMarkets();
    return () => { active = false; clearTimeout(timer); };
  }, [session, genesis, revision]);

  useEffect(() => {
    const refresh = () => setRevision(r => r + 1);
    window.addEventListener('dex-listing-changed', refresh);
    return () => window.removeEventListener('dex-listing-changed', refresh);
  }, []);

  useEffect(() => { accountsQuery.refetch(); }, [session, genesis]);
  useEffect(() => () => { context.current += 1; }, []);
  useEffect(() => {
    context.current += 1;
    setFrom(''); setTo('');
    setAmount(''); setPrice(''); setMessage(''); setError('');
  }, [quote, side, session, genesis]);


  useEffect(() => { setHistory([]); }, [quote, session, genesis]);
  useEffect(() => {
    let active = true;
    let timer;
    setOrders([]); setMine([]); setExecutions([]); setOwnExecutions([]); setExecutionError(''); setOwnExecutionError(''); setUpdated(null); setFeedError('');
    if (!quote || !signedIn) { setLoading(false); return; }
    async function poll() {
      setLoading(true);
      try {
        const results = await Promise.allSettled([
          callAPI('market/list/order', { market: `0/${quote}`, limit: 100 }),
          callAPI('market/user/order', { market: `0/${quote}`, token: quote, limit: 100 }),
          callAPI('market/list/executed', { market: `0/${quote}`, limit: 30 }),
          callAPI('market/user/executed', { market: `0/${quote}`, token: quote, limit: 100 }),
        ]);
        if (!active) return;
        for (const [index, setter, errorSetter] of [[2, setExecutions, setExecutionError], [3, setOwnExecutions, setOwnExecutionError]]) {
          try {
            if (results[index].status === 'rejected') throw results[index].reason;
            const value = results[index].value;
            const rows = Array.isArray(value?.executed) ? value.executed : readOrders(value);
            setter(rows.filter((o) => matchesPair(o, quote)).sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0))); errorSetter('');
          } catch (_) { errorSetter(__('Execution history is unavailable from the connected core.')); }
        }
        if (results[0].status === 'rejected') throw results[0].reason;
        if (results[1].status === 'rejected') throw results[1].reason;
        const result = results[0].value, own = results[1].value;
        const all = readOrders(result).filter((o) => matchesPair(o, quote));
        const user = readOrders(own).filter((o) => matchesPair(o, quote));
        if (!active) return;
        const now = Date.now();
        setOrders(all); setMine(user); setUpdated(now); setFeedError('');
        const midpoint = marketBook(all).midpoint;
        if (midpoint != null) setHistory((previous) => [...previous.filter((p) => p.x > now - 86400000), { x: now, y: midpoint }].slice(-5760));
      } catch (e) {
        if (active) setFeedError(e?.message || __('Market feed unavailable. Retrying automatically.'));
      } finally {
        if (active) { setLoading(false); timer = setTimeout(poll, 15000); }
      }
    }
    poll();
    return () => { active = false; clearTimeout(timer); };
  }, [quote, session, genesis, revision]);

  async function transact(endpoint, params, summary) {
    if (lock.current || !signedIn) return;
    lock.current = true; setBusy(true); setError(''); setMessage('');
    const version = context.current;
    const originalSession = session;
    try {
      if (!await confirm({ question: summary, note: __('Network fees may apply. Orders are filled in full; funds committed to an open order are unavailable until it is filled or cancelled.'), labelYes: __('Continue'), labelNo: __('Cancel') })) return;
      const pin = await confirmPin();
      if (!pin) return;
      if (endpoint !== 'market/cancel/order') {
        const listings = await loadListings(callAPI, () => context.current === version, quote);
        if (listings.get(quote) !== true) throw new Error(__('This pair is not listed by its creator.'));
      }
      if (context.current !== version || store.get(activeSessionIdAtom) !== originalSession || store.get(userGenesisAtom) !== genesis) throw new Error(__('Account or market changed. Review the trade again.'));
      const result = await callAPI(endpoint, { ...params, pin });
      if (!result || result.success === false) throw new Error(__('The core did not confirm this request. Refresh your orders before retrying.'));
      setMessage(result.txid ? `${__('Transaction submitted')}: ${result.txid}` : __('Request accepted by the core. Refresh orders to check its status.'));
      setRevision((r) => r + 1);
      accountsQuery.refetch(); balancesQuery.refetch();
    } catch (e) { setError(e?.message || __('Request failed. Refresh orders before retrying.')); }
    finally { lock.current = false; setBusy(false); }
  }

  function create(event) {
    event.preventDefault();
    try {
      const params = validateOrder({ amount, price, from, to, quote, side });
      // The core market is NXS/token: buying the token places an NXS ask.
      transact(`market/create/${side === 'buy' ? 'ask' : 'bid'}`, params,
        `${side === 'buy' ? `${__('Buy')} ${symbol}` : `${__('Sell')} ${symbol}`} — ${__('Spend')} ${amount} ${side === 'buy' ? 'NXS' : symbol}; ${__('price')} ${price} ${symbol}/NXS. ${__('From')}: ${from.address}. ${__('To')}: ${to.address}.`);
    } catch (e) { setError(e.message); }
  }

  function execute(order) {
    try {
      if (!from || !to || String(order.order?.token) !== String(from.token) || String(order.contract?.token) !== String(to.token)) throw new Error(__('Select the matching Buy/Sell side and both accounts first.'));
      const decimals = String(from.token) === '0' ? 6 : Number(from.decimals);
      const debit = units(order.order.amount, decimals);
      if (debit <= 0n || debit > units(from.balance, decimals)) throw new Error(__('Insufficient available balance'));
      transact('market/execute/order', { txid: order.txid, from: from.address, to: to.address },
        `${__('Spend')} ${order.order.amount} ${String(from.token) === '0' ? 'NXS' : symbol}; ${__('receive')} ${order.contract.amount} ${String(to.token) === '0' ? 'NXS' : symbol}. ${__('From')}: ${from.address}. ${__('To')}: ${to.address}. ${__('Order')}: ${order.txid}`);
    } catch (e) { setError(e.message); }
  }

  function orderTable(rows, completed = false) {
    return <div className="scroll"><table className="my-orders-table"><colgroup>{[14, 7, 14, 17, 13, 11, 18, 6].map((width, i) => <col key={i} style={{ width: `${width}%` }} />)}</colgroup>
      <thead><tr><th>{__('Pair')}</th><th>{__('Side')}</th><th>{__('Amount')} (NXS)</th><th>{__('Filled')} (NXS)</th><th>{__('Price')} ({symbol || __('token')})</th><th>{__('Status')}</th><th>{__('Order time')}</th><th><span className="orders-action-label">{__('Action')}</span></th></tr></thead>
      <tbody>{rows.map((o, i) => {
        const level = orderLevel(o);
        const date = Number(o.timestamp) * 1000;
        return <tr key={`${o.txid}-${i}`} title={o.txid}>
          <td data-label={__('Pair')}>NXS / {symbol}</td>
          <td data-label={__('Side')} className={level?.ask ? 'ask' : 'bid'}>{level ? (level.ask ? __('Buy') : __('Sell')) : '\u2014'}</td>
          <td data-label={`${__('Amount')} (NXS)`}>{bookNumber(level?.size, 4)}</td>
          <td data-label={`${__('Filled')} (NXS)`}>{completed ? `${bookNumber(level?.size, 4)} (100%)` : '0.0000 (0%)'}</td>
          <td data-label={`${__('Price')} (${symbol})`}>{bookNumber(level?.price, 6)}</td>
          <td data-label={__('Status')}><span className={`order-status ${completed ? 'filled' : ''}`}>{completed ? __('Filled') : __('Open')}</span></td>
          <td data-label={__('Order time')}>{date > 0 && Number.isFinite(date) ? <><span className="order-date">{new Date(date).toLocaleDateString()}</span><span className="order-date">{new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })}</span></> : '\u2014'}</td>
          <td data-label={__('Action')}>{!completed && <button type="button" className="order-cancel" title={__('Cancel order')} aria-label={`${__('Cancel order')} ${o.txid}`} disabled={busy || !!feedError || !o.txid} onClick={() => transact('market/cancel/order', { txid: o.txid }, `${__('Cancel order')} ${o.txid}?`)}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" /></svg></button>}</td>
        </tr>;
      })}</tbody>
    </table></div>;
  }

  function executionTable(rows, unavailable, recent = false) {
    if (unavailable) return <div className="empty" role="status">{unavailable}</div>;
    if (!rows.length) return <div className="empty">{loading ? __('Loading executions...') : __('No executed orders to display.')}</div>;
    if (recent) return <div className="scroll"><table>
      <thead><tr><th>{__('Time')}</th><th>{__('Side')}</th><th>{__('Price')} ({symbol || __('token')})</th><th>{__('Size')} (NXS)</th></tr></thead>
      <tbody>{rows.slice(0, 10).map((o, i) => {
        const level = orderLevel(o);
        const date = Number(o.timestamp) * 1000;
        const validDate = date > 0 && Number.isFinite(date);
        // An executed ask is a taker buy; an executed bid is a taker sell.
        const direction = level ? (level.ask ? 'ask' : 'bid') : '';
        return <tr key={`${o.txid}-${i}`} title={validDate ? `${new Date(date).toLocaleString()} ? ${o.txid}` : o.txid}>
          <td><span className={`trade-dot ${direction}`} aria-hidden="true" />{validDate ? new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) : '\u2014'}</td>
          <td className={direction} title={__('Side of the trader filling the order')}>{level ? (level.ask ? __('Sell') : __('Buy')) : '\u2014'}</td>
          <td className={direction}>{bookNumber(level?.price, 6)}</td>
          <td>{bookNumber(level?.size, 2)}</td>
        </tr>;
      })}</tbody>
    </table></div>;
    return <div className="scroll"><table><thead><tr><th>{__('Order time')}</th><th>{__('Price')}</th><th>{__('NXS')}</th><th>{__('Side')}</th></tr></thead>
      <tbody>{rows.map((o, i) => {
        const level = orderLevel(o);
        const date = Number(o.timestamp) * 1000;
        return <tr key={`${o.txid}-${i}`} title={o.txid}><td>{date > 0 && Number.isFinite(date) ? new Date(date).toLocaleString() : '\u2014'}</td><td className={level?.ask ? 'ask' : 'bid'}>{number(level?.price)}</td><td>{number(level?.size)}</td><td className={level?.ask ? 'ask' : 'bid'}>{level?.ask ? __('Ask') : __('Bid')}</td></tr>;
      })}</tbody></table></div>;
  }

  const bookNumber = (value, decimals) => Number.isFinite(value)
    ? value.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : '\u2014';

  function bookRows(levels) {
    const maximum = Math.max(1, ...book.asks.slice(0, 5).map((l) => l.size), ...book.bids.slice(0, 5).map((l) => l.size));
    return levels.map((level, i) => {
      const owned = level.order.owner === genesis || mine.some((o) => o.txid === level.order.txid);
      const action = owned ? __('Cancel order') : level.ask ? `${__('Sell')} ${symbol}` : `${__('Buy')} ${symbol}`;
      return <tr key={`${level.order.txid}-${i}`} className="book-row" style={{ '--depth-width': `${level.size / maximum * 70}%`, '--depth-color': level.ask ? 'var(--ask-depth, rgba(239,125,135,0.18))' : 'var(--bid-depth, rgba(40,205,150,0.24))' }}>
        <td>{bookNumber(level.size, 2)}</td>
        <td className={level.ask ? 'ask' : 'bid'}><button type="button" className="book-price" title={action} aria-label={`${action}: ${bookNumber(level.price, 6)} ${symbol}`} disabled={busy || !!feedError || !level.order.txid || (!owned && (!from || !to || !quoteAccount || !!marketsError))} onClick={() => owned
          ? transact('market/cancel/order', { txid: level.order.txid }, `${__('Cancel order')} ${level.order.txid}?`)
          : execute(level.order)}>{bookNumber(level.price, 6)}</button></td>
        <td>{bookNumber(level.total, 4)}</td>
      </tr>;
    });
  }

  let receive = '\u2014';
  try {
    const decimals = Number((side === 'buy' ? to : from)?.decimals);
    receive = estimateReceive(amount, price, decimals, side);
  } catch (_) { /* Incomplete inputs have no estimate. */ }
  const spreadPercent = book.midpoint > 0 && book.spread != null ? book.spread / book.midpoint * 100 : null;
  const connected = !!updated && !feedError;

  return <DexFrame>
    {modern && <GridTracers />}
    <div className="dex-content">
    {marketsError && <div className="notice" role="alert">{__('Unable to verify DEX listings. Trading is unavailable.')} {marketsError}</div>}
    {quote && !quoteAccount && <div className="notice" role="status">{__('This pair is not currently listed. You can still cancel your existing orders.')}</div>}
    {volumeError && <div className="notice" role="status">{__('Volume is unavailable for some pairs; those pairs appear last.')}</div>}
    {feedError && <div className="notice" role="alert">{feedError} {__('Displayed data may be out of date.')}</div>}
    {error && <div className="notice" role="alert">{error}</div>}
    {message && <div className="notice" role="status">{message}</div>}
    <section className="market-overview">
      <div className="market-picker"><span id="dex-market-label" className="market-label">{__('Market')}</span><details className="pair-control" onKeyDown={(event) => {
        if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary').focus(); }
      }}>
        <summary id="dex-market" className="pair-summary" aria-describedby="dex-market-label" aria-disabled={busy || !signedIn} onClick={(event) => { if (busy || !signedIn) event.preventDefault(); }}>
          <span className="market-icon"><RegistryIcon section="Tokens" size={20} /></span>
          <span className="pair-display">{quote ? <><span className="token-label-prefix">{__('Nexus token')}: </span>{quoteAccount?.ticker || quote} / NXS</> : marketsLoading ? __('Loading markets...') : __('Select a pair')}</span>
        </summary>
        <div className="pair-options" aria-label={__('Market')}>
          {tokens.map((a) => <button type="button" key={a.token} disabled={busy || !signedIn} aria-pressed={quote === a.token} onClick={(event) => {
            setQuote(a.token);
            const dropdown = event.currentTarget.closest('details');
            dropdown.open = false;
            dropdown.querySelector('summary').focus();
          }}><span className="token-label-prefix">{__('Nexus token')}: </span>{a.ticker || a.token} / NXS</button>)}
          {!tokens.length && <div className="pair-empty">{marketsLoading ? __('Loading markets...') : __('No token pairs available')}</div>}
        </div>
      </details></div>
      <div className="market-stats" aria-label={__('Market statistics')}>
        <div className="metric"><small>{__('Best bid')}</small><strong className="best-bid">{number(book.bid)}</strong></div>
        <div className="metric"><small>{__('Best ask')}</small><strong className="ask">{number(book.ask)}</strong></div>
        <div className="metric" title={__('Spread as a percentage of the bid/ask midpoint')}><small>{__('Spread')}</small><strong className="metric-spread"><span>{number(book.spread)}</span>{spreadPercent != null && <> <span>({spreadPercent.toFixed(2)}%)</span></>}</strong></div>
        <div className="metric" title={__('24-hour volume is unavailable: the core does not provide a complete feed with execution times.')}><small>{__('24h volume')}</small><strong>{'\u2014'}</strong></div>
        <div className="metric" title={__('Your open orders in this market')}><small>{__('Open orders')}</small><strong>{updated ? mine.length : '\u2014'}</strong></div>
      </div>
    </section>
    <div className="exchange"><div className="workspace">
      <MarketCharts book={book} history={history} symbol={symbol} noTrades={connected && !executionError && executions.length === 0} />
      <div className="market-tables">
        <section className="order-book"><div className="panel-heading"><h2><Icon className="heading-icon" icon={chartIcon} />{__('Order book')}</h2><small>{symbol || __('token')} / NXS</small></div>
          {!orders.length ? <div className="empty">{loading ? __('Loading orders...') : __('No open orders to display.')}</div> : <div className="scroll"><table>
            <thead><tr><th>{__('Size')} (NXS)</th><th>{__('Price')} ({symbol || __('token')})</th><th>{__('Total')} ({symbol || __('token')})</th></tr></thead>
            <tbody>{bookRows(book.asks.slice(0, 5).reverse())}<tr><td colSpan="3" className="book-mid">{__('Spread')}: {bookNumber(book.spread, 6)}{spreadPercent != null && ` (${spreadPercent.toFixed(2)}%)`}</td></tr>{bookRows(book.bids.slice(0, 5))}</tbody>
          </table></div>}
          <small className="panel-note">{__('Best 5 orders per side.')}</small>
        </section>
        <section className="recent-trades"><div className="panel-heading"><h2><Icon className="heading-icon" icon={swapIcon} />{__('Recent trades')}</h2><small>NXS / {symbol || __('token')}</small></div>{executionTable(executions, executionError, true)}<small className="panel-note">{__('Executed orders from the core. Times refer to order creation, not execution.')}</small></section>
      </div>
    </div><section className="ticket">
      <div className="panel-heading"><h2><Icon className="heading-icon" icon={swapIcon} />{__('Trade')}</h2><span className={`status ${connected ? 'connected' : ''}`} role="status">{connected ? `\u25cf ${__('Connected market')}` : loading ? __('Connecting...') : quote ? __('Market offline') : __('Select a market')}</span></div>
      <form onSubmit={create}>
        <fieldset disabled={busy || !quoteAccount || !!marketsError} style={{ border: 0, padding: 0, margin: 0 }}>
          <div className="segments" aria-label={__('Order side')}><button type="button" aria-pressed={side === 'buy'} onClick={() => setSide('buy')}>{__('Buy')}</button><button type="button" aria-pressed={side === 'sell'} onClick={() => setSide('sell')}>{__('Sell')}</button></div>
          {quote && <small className="trade-note">{side === 'buy'
            ? __('Spend NXS to receive %{token}.', { token: symbol })
            : __('Spend %{token} to receive NXS.', { token: symbol })}</small>}
          {signedIn && quote && !hasNxsAccount && <div className="notice">
            <small>{__('Create an NXS account to trade this pair.')}</small>
            <Button type="button" onClick={() => openModal(NewAccountModal, { tokenName: 'NXS' })}>{__('Create NXS account')}</Button>
          </div>}
          {quote && from && Number(from.balance) <= 0 && <small role="status">{__('Fund the selected sending account before placing an order.')}</small>}
          <div className="balance"><span>{__('Available to spend')}</span><span>{from ? `${from.balance} ${side === 'buy' ? 'NXS' : symbol}` : '\u2014'}</span></div>
          <label>{__('Pay from')}<select required value={from?.address || ''} onChange={(e) => setFrom(e.target.value)}><option value="">{__('Select account')}</option>{accounts.filter((a) => String(a.token) === fromToken).map((a) => <option key={a.address} value={a.address}>{a.name || a.address} &mdash; {a.balance}</option>)}</select></label>
          <label>{__('Receive into')}<select required value={to?.address || ''} onChange={(e) => setTo(e.target.value)}><option value="">{__('Select account')}</option>{accounts.filter((a) => String(a.token) === toToken).map((a) => <option key={a.address} value={a.address}>{a.name || a.address}</option>)}</select></label>
          <label>{__('Amount to spend')} ({side === 'buy' ? 'NXS' : symbol || __('token')})<div className="amount-control"><input required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /><button type="button" disabled={!from} onClick={() => setAmount(String(from.balance))}>{__('MAX')}</button></div></label>
          <label>{__('Limit price')} ({symbol || __('token')} / NXS)<input required inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" /></label>
          <div className="estimate"><span>{__('Estimated receive')}</span><strong>{receive} {side === 'buy' ? symbol : 'NXS'}</strong></div>
          <div className="estimate"><span>{__('Order type')}</span><span>{__('Limit / full fill')}</span></div>
          <small className="trade-note">{__('Receiving amounts round down to token precision. Keep additional NXS for network fees. Orders do not fill automatically.')}</small>
          <Button type="submit" skin="filled-primary" className="submit" disabled={busy || (!signedIn) || !quote || !from || !to || !amount || !price}>{busy ? __('Processing...') : side === 'buy' ? __('Review buy order') : __('Review sell order')}</Button>
        </fieldset>
      </form>
    </section></div>
    {!!unlistedAccounts.length && <label>{__('Manage orders for an unlisted pair')}<select value={unlistedAccounts.some(a => a.token === quote) ? quote : ''} disabled={busy} onChange={e => { if (e.target.value) setQuote(e.target.value); }}><option value="">{__('Select a pair')}</option>{unlistedAccounts.map(a => <option key={a.token} value={a.token}>{a.ticker} / NXS</option>)}</select></label>}
    <section className="order-history"><div className="panel-heading orders-toolbar"><div className="segments" aria-label={__('Your orders')}><button type="button" aria-pressed={ordersTab === 'open'} onClick={() => setOrdersTab('open')}><OrderIcon />{__('My open orders')} <span>({mine.length})</span></button><button type="button" aria-pressed={ordersTab === 'history'} onClick={() => setOrdersTab('history')}><OrderIcon type="history" />{__('Order history')}</button></div>
      <div className="orders-summary"><span><OrderIcon />{__('Open orders')}: <strong>{mine.length}</strong></span><span>{__('Order type')}: <strong>{__('Full fill')}</strong></span><span><OrderIcon type="wallet" />{__('Balance')}: <strong>{bookNumber(accounts.filter((a) => String(a.token) === '0').reduce((total, a) => total + (Number(a.balance) || 0), 0), 4)} NXS</strong></span></div>
    </div>
      {ordersTab === 'open' ? (!mine.length ? <div className="empty">{loading ? __('Loading orders...') : __('No open orders to display.')}</div> : orderTable(mine)) : ownExecutionError ? <div className="empty" role="status">{ownExecutionError}</div> : !ownExecutions.length ? <div className="empty">{loading ? __('Loading executions...') : __('No executed orders to display.')}</div> : orderTable(ownExecutions, true)}
      <small className="panel-note orders-note">{updated ? `${__('Updated')} ${new Date(updated).toLocaleTimeString()}` : __('Waiting for market')} &middot; {__('Refreshes every 15s')}{ordersTab === 'history' && ` ? ${__('Executed orders only. Times refer to order creation; cancelled orders are not included.')}`}</small>
    </section>
    </div>
  </DexFrame>;
}
