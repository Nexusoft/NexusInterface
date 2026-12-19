import { useState, useEffect, useRef } from 'react';
import { useAtom } from 'jotai';
import styled from '@emotion/styled';
import { useTheme } from '@emotion/react';
import { fade } from 'utils/color';
import Button from 'components/Button';

import ControlledModal from 'components/ControlledModal';
import WaitingMessage from 'components/WaitingMessage';
import Table from 'components/Table';
import ContractDetailsModal from 'components/ContractDetailsModal';
import FieldSet from 'components/FieldSet';
import { NativeLink } from 'components/Link';
import Icon from 'components/Icon';
import Tooltip from 'components/Tooltip';
import { Account, Contract, FromOrTo, listAll } from 'lib/api';
import { formatDateTime, formatNumber, formatCurrency } from 'lib/intl';
import { openModal } from 'lib/ui';
import { marketDataQuery } from 'lib/market';
import { lookupAddress } from 'lib/addressBook';
import TokenName from 'components/TokenName';
import { handleError } from 'lib/form';
import contactIcon from 'icons/address-book.svg';

import { balancesShowFiatAtom } from '../atoms';
import { totalBalance } from './utils';
import { LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';

__ = __context('User.Accounts.AccountHistory');

const displayedOperations = [
  'DEBIT',
  'CREDIT',
  'FEE',
  'GENESIS',
  'TRUST',
  'GENESISPOOL',
  'TRUSTPOOL',
  'COINBASE',
  'MIGRATE',
  'LEGACY',
];

const timeFormatOptions: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
};

const accountDisplay = (value: FromOrTo) => {
  if (!value) return '';
  if (typeof value === 'string') return value;

  const { name, address, namespace } = value;
  if (name) {
    const nameDisplay = namespace ? namespace + '::' + name : name;
    return (
      <Tooltip.Trigger tooltip={nameDisplay}>
        <span>{nameDisplay}</span>
      </Tooltip.Trigger>
    );
  }

  if (address) {
    const match = lookupAddress(address);
    if (match) {
      const contactDisplay =
        match.name + (match.label ? ' - ' + match.label : '');

      return (
        <Tooltip.Trigger tooltip={contactDisplay}>
          <span>
            <Icon icon={contactIcon} className="mr0_4" />
            <span className="v-align">{contactDisplay}</span>
          </span>
        </Tooltip.Trigger>
      );
    } else {
      return (
        <Tooltip.Trigger tooltip={address}>
          <span className="monospace">{address}</span>
        </Tooltip.Trigger>
      );
    }
  }

  return '';
};

const positiveAmountOPs = [
  'CREDIT',
  'GENESIS',
  'TRUST',
  'GENESISPOOL',
  'TRUSTPOOL',
  'COINBASE',
  'MIGRATE',
];

const defaultColumn = {
  size: 100,
};

const columns: ColumnDef<ContractWithExtraInfo>[] = [
  {
    id: 'timestamp',
    header: __('Time'),
    accessorKey: 'timestamp',
    cell: ({ getValue }) => {
      const value = getValue();
      return typeof value === 'number'
        ? formatDateTime(value * 1000, timeFormatOptions)
        : '';
    },
    size: 180,
    sortingFn: 'datetime',
  },
  {
    id: 'operation',
    header: __('Operation'),
    accessorKey: 'OP',
    size: 105,
    sortingFn: 'text',
  },
  {
    id: 'from',
    header: __('From'),
    accessorKey: 'from',
    cell: ({ row }) => {
      const {
        original: { from, trustkey, OP },
      } = row;
      const content = accountDisplay(from);
      switch (OP) {
        case 'DEBIT':
        case 'FEE':
        case 'LEGACY':
          return <span className="dim">{content}</span>;
        case 'TRUST':
        case 'GENESIS':
        case 'TRUSTPOOL':
        case 'GENESISPOOL':
          return <i className="dim">{__('staking')}</i>;
        case 'CREDIT':
          if (row.original.for === 'COINBASE') {
            return <i className="dim">{__('mining')}</i>;
          } else if (row.original.for === 'LEGACY') {
            return <i className="dim">LEGACY</i>;
          } else {
            return content;
          }
        case 'MIGRATE':
          return trustkey || '';
        default:
          return content;
      }
    },
    sortingFn: 'alphanumericCaseSensitive',
    sortDescFirst: false,
  },
  {
    id: 'to',
    header: __('To'),
    accessorKey: 'to',
    cell: ({ row }) => {
      const {
        original: { to, name, address, OP },
      } = row;
      const content = accountDisplay(to);
      switch (OP) {
        case 'CREDIT':
          return <span className="dim">{content}</span>;
        case 'TRUST':
        case 'GENESIS':
        case 'TRUSTPOOL':
        case 'GENESISPOOL':
        case 'MIGRATE':
          return <span className="dim">{name || address || ''}</span>;
        default:
          return content;
      }
    },
    sortingFn: 'alphanumericCaseSensitive',
    sortDescFirst: false,
  },
  {
    id: 'change',
    accessorFn: (contract) => {
      const amount = contract.amount || 0;
      const positive = positiveAmountOPs.includes(contract.OP);
      return positive ? amount : -amount;
    },
    header: __('Change'),
    cell: ({ row }) => {
      const {
        original: { OP, amount },
      } = row;
      return amount ? (
        <Amount possitive={positiveAmountOPs.includes(OP)}>
          {formatNumber(amount, 6)}
        </Amount>
      ) : (
        ''
      );
    },
    sortingFn: 'basic',
  },
];

const Layout = styled.div(({ theme }) => ({
  height: '100%',
  display: 'grid',
  gridTemplateAreas: '"balances" "table"',
  gridTemplateRows: 'min-content 1fr',
  rowGap: '1em',
  ...(theme.modern && { height: 'auto', minWidth: 0, gap: 24, gridTemplateRows: 'auto auto' }),
}));

const BalancesFieldSet = styled(FieldSet)(({ theme }) => ({
  gridArea: 'balances',
  margin: 0,
  fontSize: 15,
  ...(theme.modern && {
    border: 0, padding: 0, minWidth: 0,
    'legend': { textAlign: 'left', padding: '0 0 12px', fontSize: 12, textTransform: 'none', color: theme.mixer(0.65) },
    '> .flex': { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 },
    '.text-center': { textAlign: 'left', padding: '16px', borderRadius: 12, border: `1px solid ${fade(theme.foreground, 0.9)}`, background: fade(theme.foreground, 0.97), minWidth: 0 },
    '.text-center:first-of-type': { background: fade(theme.primary, 0.95), borderColor: fade(theme.primary, 0.8) },
    'strong': { fontSize: 12, fontWeight: 500, color: theme.mixer(0.65) },
    '.text-center > div:last-child': { marginTop: 8, fontSize: 24, fontWeight: 600, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' },
  }),
}));

const Heading = styled.div(({ theme }) => ({
  '.label': { fontSize: 12, fontWeight: 500, color: theme.mixer(0.65), marginBottom: 4 },
  'h2': { margin: 0, fontSize: 26, fontWeight: 600, lineHeight: 1.3, letterSpacing: '-0.6px', color: theme.foreground, overflowWrap: 'anywhere' },
}));

const EmptyHistory = styled.div(({ theme }) => ({
  padding: '48px 24px', textAlign: 'center', borderRadius: 14,
  border: `1px solid ${fade(theme.foreground, 0.9)}`, background: fade(theme.foreground, 0.98),
  'h3': { margin: '0 0 8px', fontSize: 16, fontWeight: 500, color: theme.foreground },
  'p': { margin: 0, fontSize: 13, color: theme.mixer(0.65), lineHeight: 1.6 },
}));

const ContractsTable = styled(Table<ContractWithExtraInfo>)(({ theme }) => ({
  gridArea: 'table',
  color: theme.foreground,
  overflow: 'auto',
  ...(theme.modern && {
    minWidth: 0, fontSize: 13,
    '[role="grid"]': { border: `1px solid ${fade(theme.foreground, 0.9)}`, borderRadius: 12 },
    '[role="row"]': { background: 'transparent', minHeight: 44 },
    '[role="row"]:hover': { background: fade(theme.foreground, 0.97) },
    '[role="columnheader"]': { background: fade(theme.foreground, 0.96), border: 0, fontSize: 11, fontWeight: 500, textTransform: 'none', letterSpacing: 0, padding: '12px 16px' },
    '[role="gridcell"]': { borderLeft: 0, borderTop: `1px solid ${fade(theme.foreground, 0.94)}`, padding: '12px 16px' },
  }),
}));

const Amount = styled.span<{ possitive?: boolean }>(({ theme, possitive }) => ({
  fontWeight: 'bold',
  color: possitive ? theme.primary : theme.danger,
  '&::before': {
    content: possitive ? '"+"' : '"-"',
  },
}));

interface ContractWithExtraInfo extends Contract {
  txid: string;
  timestamp: number;
}

export default function AccountHistoryModal({ account }: { account: Account }) {
  const { modern } = useTheme();
  const [contracts, setContracts] = useState<ContractWithExtraInfo[]>([]);
  const [showFiat, setShowFiat] = useAtom(balancesShowFiatAtom);
  const marketData = marketDataQuery.use();
  const { price, currency } = marketData || {};
  const closeModalRef = useRef(() => {});

  useEffect(() => {
    (async () => {
      try {
        const transactions = await listAll('finance/transactions/any', {
          address: account.address,
          verbose: 'summary',
        });

        const c = transactions.reduce<ContractWithExtraInfo[]>(
          (contracts, tx) => {
            if (Array.isArray(tx.contracts)) {
              tx.contracts.forEach((contract) => {
                if (displayedOperations.includes(contract.OP)) {
                  contracts.push({
                    ...contract,
                    txid: tx.txid,
                    timestamp: tx.timestamp,
                  });
                }
              });
            }
            return contracts.sort((c1, c2) => c2.timestamp - c1.timestamp);
          },
          []
        );
        setContracts(c);
      } catch (err) {
        handleError(err);
        closeModalRef.current?.();
      }
    })();
  }, []);

  return (
    <ControlledModal
      assignClose={(closeModal) => {
        closeModalRef.current = closeModal;
      }}
      style={{ width: modern ? 'min(1080px, calc(100vw - 32px))' : '80%' }}
    >
      <ControlledModal.Header>
        {modern ? <Heading><div className="label">{__('Account History')}</div><h2>{account.name || __('Unnamed')}</h2></Heading> : <>{account.name} {__('Account History')}</>}
      </ControlledModal.Header>
      <ControlledModal.Body>
        {!contracts ? (
          <WaitingMessage>
            {__('Loading account history')}
            ...
          </WaitingMessage>
        ) : (
          <Layout>
            <BalancesFieldSet
              legend={
                account.token === '0' ? (
                  <>
                    {__('Account balance')} (
                    <Tooltip.Trigger
                      tooltip={__('Show %{tokenName}', {
                        tokenName: showFiat ? 'NXS' : 'Fiat',
                      })}
                      position="top"
                    >
                      <NativeLink onClick={() => setShowFiat((v) => !v)}>
                        {showFiat ? currency : 'NXS'}
                      </NativeLink>
                    </Tooltip.Trigger>
                    )
                  </>
                ) : (
                  <span>
                    {__('Account balance')} (
                    <TokenName account={account} />)
                  </span>
                )
              }
            >
              <div className="flex space-between">
                <div className="text-center">
                  <div>
                    <strong>{__('Total')}</strong>
                  </div>
                  <div>
                    {showFiat && account.ticker === '0' && price
                      ? formatCurrency(totalBalance(account) * price, currency)
                      : formatNumber(totalBalance(account), 6)}
                  </div>
                </div>
                <div className="text-center">
                  <div>
                    <strong>{__('Available')}</strong>
                  </div>
                  <div>
                    {showFiat && account.ticker === '0' && price
                      ? formatCurrency(account.balance * price, currency)
                      : formatNumber(account.balance, 6)}
                  </div>
                </div>
                <div className="text-center">
                  <div>
                    <strong>{__('Unclaimed')}</strong>
                  </div>
                  <div>
                    {showFiat && account.ticker === '0' && price
                      ? formatCurrency(
                          (account.unclaimed || 0) * price,
                          currency
                        )
                      : formatNumber(account.unclaimed || 0, 6)}
                  </div>
                </div>
                <div className="text-center">
                  <div>
                    <strong>{__('Unconfirmed')}</strong>
                  </div>
                  <div>
                    {showFiat && account.ticker === '0' && price
                      ? formatCurrency(
                          (account.unconfirmed || 0) * price,
                          currency
                        )
                      : formatNumber(account.unconfirmed || 0, 6)}
                  </div>
                </div>
                {typeof account.stake === 'number' && (
                  <div className="text-center">
                    <div>
                      <strong>{__('Stake')}</strong>
                    </div>
                    <div>
                      {showFiat && account.ticker === '0' && price
                        ? formatCurrency(account.stake * price, currency)
                        : formatNumber(account.stake, 6)}
                    </div>
                  </div>
                )}
              </div>
            </BalancesFieldSet>

            {modern && contracts.length === 0 ? (
              <EmptyHistory role="status">
                <h3>{__('No account activity yet')}</h3>
                <p>{__('Transactions for this account will appear here.')}</p>
              </EmptyHistory>
            ) : <ContractsTable
              data={contracts}
              defaultColumn={defaultColumn}
              columns={columns}
              // defaultPageSize={10}
              onRowClick={(row) => {
                const contract = row?.original;
                openModal(ContractDetailsModal, {
                  contract,
                  txid: contract?.txid,
                });
              }}
            />}
          </Layout>
        )}
      </ControlledModal.Body>
      {modern && <ControlledModal.Footer separator><div style={{ display: 'flex', justifyContent: 'flex-end' }}><Button onClick={() => closeModalRef.current?.()}>{__('Close')}</Button></div></ControlledModal.Footer>}
    </ControlledModal>
  );
}
