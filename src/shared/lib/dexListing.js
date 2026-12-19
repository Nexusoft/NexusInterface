// Versioned, append-only listing decisions stored in public asset registers.
// Authority comes from CREATE history, never from user-supplied creator fields
// or the current owner (registers can be transferred).
export const LISTING_PROTOCOL = 'nexus-interface-dex-listing-v1';

async function pages(api, endpoint, params, active = () => true) {
  const all = [];
  for (let page = 0; active(); page += 1) {
    const rows = await api(endpoint, { ...params, limit: '100', page: String(page) });
    if (!Array.isArray(rows)) throw new Error('Listing registry response is unavailable.');
    all.push(...rows);
    if (rows.length < 100) return all;
  }
  throw new Error('Listing lookup cancelled.');
}

export async function creationRecord(api, endpoint, address) {
  const rows = await pages(api, endpoint, { address, sort: 'modified', order: 'asc', where: 'results.action=CREATE' });
  const created = rows.filter(row => row.action === 'CREATE' && row.address === address);
  if (created.length !== 1 || !created[0].owner) throw new Error('Unable to verify the original creator.');
  return created[0];
}

export async function tokenCreator(api, address) {
  return (await creationRecord(api, 'finance/history/token', address)).owner;
}

export function latestDecision(events) {
  if (!events.length) return false;
  const latest = Math.max(...events.map(event => Number(event.created)));
  // Conflicting decisions in the same second fail closed, independent of node ordering.
  return events.filter(event => Number(event.created) === latest).every(event => event.dex_enabled === '1');
}

export async function loadListings(api, active = () => true, onlyToken) {
  const records = await pages(api, 'register/list/assets:asset', {
    sort: 'created', order: 'asc', where: `object.dex_protocol=${LISTING_PROTOCOL}`,
  }, active);
  const creators = new Map();
  const decisions = new Map();
  for (const row of records) {
    if (!active()) throw new Error('Listing lookup cancelled.');
    if (row.dex_protocol !== LISTING_PROTOCOL || !row.address || !row.dex_token || (onlyToken && row.dex_token !== onlyToken)) continue;
    const event = await creationRecord(api, 'assets/history/asset', row.address);
    if (event.dex_protocol !== LISTING_PROTOCOL || event.dex_quote !== '0' || event.dex_token !== row.dex_token ||
        !['0', '1'].includes(event.dex_enabled) || !Number.isFinite(Number(event.created))) continue;
    if (!creators.has(event.dex_token)) creators.set(event.dex_token, await tokenCreator(api, event.dex_token));
    if (event.owner !== creators.get(event.dex_token)) continue;
    const events = decisions.get(event.dex_token) || [];
    events.push(event);
    decisions.set(event.dex_token, events);
  }
  return new Map([...decisions].map(([token, events]) => [token, latestDecision(events)]));
}

export async function publishListing(api, { token, genesis, enabled, pin, isCurrent = () => true }) {
  if (!genesis || await tokenCreator(api, token) !== genesis) throw new Error('Only the original token creator can change its DEX listing.');
  if (!isCurrent()) throw new Error('Account changed. Review the listing again.');
  const result = await api('assets/create/asset', {
    pin, format: 'JSON',
    json: Object.entries({ dex_protocol: LISTING_PROTOCOL, dex_token: token, dex_quote: '0', dex_enabled: enabled ? '1' : '0' })
      .map(([name, value]) => ({ name, type: 'string', value, mutable: false })),
  });
  if (!result?.success || !result.address) throw new Error('The core did not confirm the listing submission. Refresh before retrying.');
  return result;
}
