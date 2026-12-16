import styled from '@emotion/styled';
import { useAtomValue } from 'jotai';

import ControlledModal from 'components/ControlledModal';
import NexusAddress from 'components/NexusAddress';
import TokenName from 'components/TokenName';
import { timing } from 'styles';
import { accountsQuery, tokensQuery } from 'lib/user';
import { AddressBook, addressBookAtom } from 'lib/addressBook';
import memoize from 'utils/memoize';
import { Account, Token } from 'lib/api';

__ = __context('SelectAddress');

const SubHeading = styled.div({
  fontSize: '0.9em',
  fontWeight: 'bold',
});

const Option = styled.div(({ theme }) => ({
  margin: 0,
  padding: '12px 0',
  minWidth: 0,
  maxWidth: '100%',
  cursor: 'pointer',
  transitionProperty: 'opacity, background-color',
  transitionDuration: timing.normal,

  '&:hover': {
    opacity: 1,
    background: theme.background,
  },
}));

const PickerAddress = styled(NexusAddress)({
  minWidth: 0,
  maxWidth: '100%',
  '> div': { maxWidth: '100%', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' },
  input: { minWidth: 0 },
});

const getKnownTokens = memoize(
  (userTokens, accounts) => {
    const tokens = [];
    for (const token of userTokens || []) {
      if (token.address && token.address !== '0' && !tokens.some((known) => known.address === token.address)) {
        tokens.push(token);
      }
    }
    for (const account of accounts || []) {
      const tokenAddress = account.token;
      if (
        tokenAddress && tokenAddress !== '0' &&
        !tokens.some((token) => token.address === tokenAddress)
      ) {
        tokens.push({
          name: account.ticker || account.token_name,
          address: tokenAddress,
        });
      }
    }
  return tokens;
});

type AddressInfo = {
  name: string;
  address: string;
  isMine: boolean;
  label?: string;
};

const getAddressList = memoize(
  (addressBook: AddressBook) =>
    addressBook &&
    Object.entries(addressBook).reduce<AddressInfo[]>(
      (list, [name, { addresses }]) => [
        ...list,
        ...addresses.map((addressInfo) => ({ ...addressInfo, name })),
      ],
      []
    )
);

export default function SelectAddressModal({
  onSelect,
}: {
  onSelect: (address: string) => void;
}) {
  const accounts = accountsQuery.use();
  const userTokens = tokensQuery.use();
  const knownTokens = getKnownTokens(userTokens, accounts);
  const addressBook = useAtomValue(addressBookAtom);
  const addressList = getAddressList(addressBook);

  return (
    <ControlledModal maxWidth={500}>
      {(closeModal) => (
        <ControlledModal.Body>
          {!!accounts?.length && (
            <div>
              <SubHeading>{__('Accounts')}</SubHeading>
              {accounts.map((account) => (
                <Option
                  key={account.address}
                  onClick={() => {
                    onSelect?.(account.address);
                    closeModal();
                  }}
                >
                  <PickerAddress
                    label={
                      account.name || (
                        <span className="dim">{__('Unnamed account')}</span>
                      )
                    }
                    address={account.address}
                    copyable={false}
                  />
                </Option>
              ))}
            </div>
          )}
          {!!knownTokens?.length && (
            <div className="mt2">
              <SubHeading>{__('Tokens')}</SubHeading>
              {knownTokens.map((token) => (
                <Option
                  key={token.address}
                  onClick={() => {
                    onSelect?.(token.address);
                    closeModal();
                  }}
                >
                  <PickerAddress
                    label={token.name || <TokenName token={{ ...token, token: token.address }} />}
                    address={token.address}
                    copyable={false}
                  />
                </Option>
              ))}
            </div>
          )}
          {!!addressList?.length && (
            <div className="mt2">
              <SubHeading>{__('Contacts')}</SubHeading>
              {addressList.map((addressInfo) => (
                <Option
                  key={addressInfo.address}
                  onClick={() => {
                    onSelect?.(addressInfo.address);
                    closeModal();
                  }}
                >
                  <PickerAddress
                    label={
                      addressInfo.label
                        ? `${addressInfo.name} - ${addressInfo.label}`
                        : addressInfo.isMine
                        ? __('My address for %{name}')
                        : __("%{name}'s address", {
                            name: addressInfo.name,
                          })
                    }
                    address={addressInfo.address}
                    copyable={false}
                  />
                </Option>
              ))}
            </div>
          )}
        </ControlledModal.Body>
      )}
    </ControlledModal>
  );
}
