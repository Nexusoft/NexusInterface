import { useEffect, useRef, useState } from 'react';
import { useAtomValue } from 'jotai';
import Switch from 'components/Switch';
import Button from 'components/Button';
import { callAPI } from 'lib/api';
import { confirm, confirmPin } from 'lib/dialog';
import { activeSessionIdAtom, userGenesisAtom } from 'lib/session';
import { store } from 'lib/store';
import { loadListings, publishListing, tokenCreator } from 'lib/dexListing';

__ = __context('User.Tokens.DexListing');

export default function DexListingToggle({ token }) {
  const genesis = useAtomValue(userGenesisAtom);
  const session = useAtomValue(activeSessionIdAtom);
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const lock = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    const version = ++generation.current;
    const active = () => generation.current === version;
    setState(null); setError(''); setMessage('');
    Promise.all([tokenCreator(callAPI, token.address), loadListings(callAPI, active, token.address)])
      .then(([creator, listings]) => { if (active()) setState({ creator, enabled: listings.get(token.address) === true }); })
      .catch(e => { if (active()) setError(e.message); });
    return () => { generation.current += 1; };
  }, [token.address, session, genesis, revision]);

  async function change(enabled) {
    if (lock.current || !state || state.creator !== genesis) return;
    lock.current = true; setBusy(true); setError(''); setMessage('');
    const version = generation.current;
    const isCurrent = () => generation.current === version && store.get(activeSessionIdAtom) === session && store.get(userGenesisAtom) === genesis;
    try {
      if (!await confirm({ question: enabled ? __('List this token/NXS pair on the DEX?') : __('Remove this token/NXS pair from DEX listings?'), note: __('This publishes an on-chain listing decision. Asset creation and network fees apply. Existing orders remain open; other clients may still trade the pair.'), labelYes: __('Continue'), labelNo: __('Cancel') })) return;
      if (!isCurrent()) return;
      const pin = await confirmPin();
      if (!pin || !isCurrent()) return;
      await publishListing(callAPI, { token: token.address, genesis, enabled, pin, isCurrent });
      if (isCurrent()) {
        setMessage(__('Listing decision submitted. Refresh after confirmation to check its status.'));
        setState(null);
        window.dispatchEvent(new Event('dex-listing-changed'));
      }
    } catch (e) { if (isCurrent()) setError(e.message); }
    finally { lock.current = false; setBusy(false); }
  }

  return <section className="mt2">
    <label className="flex space-between"><span>{__('List on DEX')}</span><Switch aria-label={__('List on DEX')} value={state?.enabled || false} disabled={busy || !state || state.creator !== genesis} onCheckedChange={change} /></label>
    <p>{__('Show this token/NXS pair in this wallet’s DEX. Only the original creator can change the listing.')}</p>
    {!state && !error && !message && <p role="status">{__('Checking listing status...')}</p>}
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <Button type="button" disabled={busy} onClick={() => setRevision(r => r + 1)}>{__('Refresh listing')}</Button>
  </section>;
}
