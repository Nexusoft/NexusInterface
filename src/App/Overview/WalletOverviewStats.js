import { settingsAtom } from 'lib/settings';
import { addressBookAtom } from 'lib/addressBook';
import { useAtomValue } from 'jotai';
import { loggedInAtom, stakingAtom, stakeInfoQuery } from 'lib/session';
import { accountsQuery, balancesQuery } from 'lib/user';
import { useCoreInfo, useCoreConnected, useSynchronized } from 'lib/coreInfo';


import { formatNumber } from 'lib/intl';
import walletIcon from 'icons/wallet.svg';
import networkIcon from 'icons/Connections16.svg';
import contactsIcon from 'icons/address-book.svg';
import tokenIcon from 'icons/supply.svg';
import stakingIcon from 'icons/staking.svg';
import userIcon from 'icons/user.svg';
import Stat from './Stat';

__ = __context('Overview');

export function NetworkStat() {
  const info = useCoreInfo();
  const network = !info ? __('Offline') : info.private ? __('Private')
    : info.testnet ? __('Testnet') : __('Mainnet');
  return <Stat label={__('Network')} icon={networkIcon} linkTo="/Settings/Core">
    {network}
  </Stat>;
}

export function AccountCountStat() {
  const accounts = accountsQuery.use();
  const loggedIn = useAtomValue(loggedInAtom);
  return <Stat label={__('Wallet accounts')} icon={walletIcon} linkTo="/Wallets">
    {loggedIn && Array.isArray(accounts) ? formatNumber(accounts.length, 0) : '—'}
  </Stat>;
}

export function ContactCountStat() {
  const contacts = useAtomValue(addressBookAtom);
  const loggedIn = useAtomValue(loggedInAtom);
  return <Stat label={__('Saved contacts')} icon={contactsIcon} linkTo="/AddressBook">
    {loggedIn && contacts ? formatNumber(Object.keys(contacts).length, 0) : '—'}
  </Stat>;
}

export function StakingStatusStat() {
  const connected = useCoreConnected();
  const loggedIn = useAtomValue(loggedInAtom);
  const staking = useAtomValue(stakingAtom);
  const synced = useSynchronized();
  const info = stakeInfoQuery.use();
  const status = !connected ? __('Offline') : !loggedIn ? __('Signed out')
    : !info ? __('Loading...') : !staking ? __('Inactive')
    : !synced ? __('Awaiting sync') : __('Active');
  return <Stat label={__('Staking status')} icon={stakingIcon} linkTo="/Staking">{status}</Stat>;
}

export function LoginStatusStat() {
  const loggedIn = useAtomValue(loggedInAtom);
  return <Stat label={__('Login status')} icon={userIcon}>
    {loggedIn ? __('Signed in') : __('Signed out')}
  </Stat>;
}

export function TokenCountStat() {
  const [, tokens] = (balancesQuery.use() || []);
  const loggedIn = useAtomValue(loggedInAtom);
  const hidden = useAtomValue(settingsAtom).hideOverviewBalances;
  const held = tokens?.filter(token => (token.balance ?? token.available ?? 0) > 0);
  return <Stat label={__('Tokens held')} icon={tokenIcon} linkTo="/Wallets"
    tooltip={__('Number of custom tokens with a positive balance, excluding NXS.')}>
    {loggedIn && !hidden && held ? formatNumber(held.length, 0) : '\u2014'}
  </Stat>;
}
