import RegistryModalHeader from '../RegistryModalHeader';
import { useEffect, useState } from 'react';
import listAll from 'utils/listAll';
import styled from '@emotion/styled';
import { useTheme } from '@emotion/react';
import { fade } from 'utils/color';
import Button from 'components/Button';
import Form from 'components/Form';
import ControlledModal from 'components/ControlledModal';
import FormField from 'components/FormField';
import Icon from 'components/Icon';
import { formSubmit, required } from 'lib/form';
import { callAPI } from 'lib/api';
import { openModal } from 'lib/ui';
import { openErrorDialog } from 'lib/dialog';
import searchIcon from 'icons/search.svg';
import { addressRegex } from 'consts/misc';

// Internal Local
import TokenDetailsModal from './TokenDetailsModal';

__ = __context('User.Tokens.SearchToken');

const LookupModal = styled(ControlledModal)(({ theme }) => ({
  '.token-directory': { marginTop: 20 },
  '.token-directory-select': { display: 'block', width: '100%', minWidth: 0, boxSizing: 'border-box', marginTop: 8, height: 44, padding: '8px 12px', border: `1px solid ${fade(theme.primary, 0.7)}`, borderRadius: 10, color: theme.foreground, background: theme.background, fontSize: 14, '&:focus-visible': { outline: `2px solid ${theme.primary}`, outlineOffset: 2 } },
  '.token-dropdown': { minWidth: 0, maxWidth: '100%' },
  '.token-label-prefix': { color: theme.mixer(0.55) },
  '.token-dropdown summary': { cursor: 'pointer', listStyle: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  '.token-dropdown summary::after': { content: '"▾"', flexShrink: 0 },
  '.token-dropdown-options': { maxHeight: 'min(240px, 30vh)', overflowY: 'auto', overflowX: 'hidden', border: `1px solid ${fade(theme.primary, 0.7)}`, borderRadius: 8, marginTop: 4, background: theme.background },
  '.token-dropdown-options button': { display: 'block', width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '10px 12px', border: 0, textAlign: 'left', color: theme.foreground, background: 'transparent', fontSize: 14, whiteSpace: 'normal', overflowWrap: 'anywhere', cursor: 'pointer', '&:hover, &:focus-visible': { background: fade(theme.primary, 0.85) } },
} ), ({ theme }) => theme.modern && ({
  '.lookup-intro': { margin: '0 0 22px', fontSize: 13, lineHeight: 1.7, color: theme.mixer(0.7) },
  '.lookup-input': {
    minHeight: 48, borderRadius: 10,
    border: `1px solid ${fade(theme.primary, 0.75)}`,
    background: fade(theme.foreground, 0.96),
    '&:focus-within': { borderColor: theme.primary, boxShadow: `0 0 0 3px ${fade(theme.primary, 0.9)}` },
    input: { fontSize: 14 },
    svg: { color: theme.primary, width: 16, height: 16 },
  },
  '.lookup-hint': { margin: '10px 0 0', fontSize: 12, lineHeight: 1.6, color: theme.mixer(0.6) },
  '.lookup-actions': {
    display: 'flex', justifyContent: 'flex-end', gap: 12,
    marginTop: 28, paddingTop: 20, borderTop: `1px solid ${fade(theme.primary, 0.85)}`,
    button: { minHeight: 44, height: 'auto', padding: '10px 20px', borderRadius: 10 },
  },
  'button:focus-visible': { outline: `2px solid ${theme.primary}`, outlineOffset: 3 },
  '@media (max-width: 480px)': { '.lookup-actions': { flexDirection: 'column-reverse', button: { width: '100%' } } },
}));

const initialValues = {
  searchValue: '',
};

export default function SearchTokenModal() {
  const { modern } = useTheme();
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setFailed(false);
    listAll('register/list/finance:token', { sort: 'created', order: 'asc' })
      .then((records) => {
        const unique = new Map();
        for (const record of records) {
          const address = String(record.token || record.address || '');
          if (!address || address === '0') continue;
          const name = String(record.ticker || record.token_name || record.name || '').trim();
          const readableName = name.replace(/^local:/i, '');
          if (!readableName || readableName === address || /^[1-9A-HJ-NP-Za-km-z]{40,}$/.test(readableName) ||
              (readableName.length >= 16 && /^\d+(?:[xX]\d+)*$/.test(readableName))) continue;
          unique.set(address, { address, name });
        }
        if (active) setTokens([...unique.values()].sort((a, b) => a.name.localeCompare(b.name) || a.address.localeCompare(b.address)));
      })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);
  return (
    <LookupModal maxWidth={modern ? 560 : 600}>
      {(closeModal) => (
        <>
          <RegistryModalHeader section="Tokens">{__('Look up token')}</RegistryModalHeader>
          <ControlledModal.Body>
            {modern && <p className="lookup-intro">{__('Find a token on the network to view its details.')}</p>}
            <Form
              name="search_tokens"
              initialValues={initialValues}
              onSubmit={formSubmit({
                submit: async ({ searchValue }) => {
                  if (addressRegex.test(searchValue)) {
                    try {
                      // Test if searchValue is the token address
                      return await callAPI('tokens/get/token', {
                        address: searchValue,
                      });
                    } catch (err) {}
                  }

                  // Assuming searchValue is token name
                  try {
                    return await callAPI('tokens/get/token', {
                      name: searchValue,
                    });
                  } catch (err) {
                    openErrorDialog({
                      message: __('Error searching for token'),
                      note: __('Unknown token name/address'),
                    });
                  }
                },
                onSuccess: async (result) => {
                  if (!result) return; // Submission was cancelled
                  closeModal();
                  openModal(TokenDetailsModal, { token: result });
                },
              })}
            >
              <FormField connectLabel capitalizeLabel={!modern} label={__('Token name or address')}>
                <Form.TextField
                  name="searchValue"
                  skin={modern ? 'filled-inverted' : undefined}
                  className={modern ? 'lookup-input' : undefined}
                  placeholder={__('Enter a token name or paste an address')}
                  left={<Icon icon={searchIcon} className="mr0_4" />}
                  validate={required()}
                />
              </FormField>
              {modern && <p className="lookup-hint">{__('Use the full token name or register address.')}</p>}
              <div className="token-directory">
                <strong id="lookup-token-label">{__('Available Nexus tokens')}</strong>
                {loading ? <p role="status">{__('Loading tokens...')}</p> : failed ? <div role="status">
                  <p>{__('Unable to load the token list. You can still search by name or address.')}</p>
                  <Button type="button" onClick={() => setRetry((value) => value + 1)}>{__('Retry')}</Button>
                </div> : <Form.Spy subscription={{ values: true }}>{({ values }) => {
                  const query = (values.searchValue || '').trim().toLowerCase();
                  const visible = tokens.filter((token) => token.name.toLowerCase().includes(query) || token.address.toLowerCase().includes(query));
                  return <details className="token-dropdown">
                    <summary className="token-directory-select" aria-describedby="lookup-token-label">{visible.length ? __('Select a token') : query ? __('No matching tokens') : __('No tokens available')}</summary>
                    {!!visible.length && <div className="token-dropdown-options">
                      {visible.map((token) => <button type="button" key={token.address} title={token.address} onClick={() => {
                        closeModal(); openModal(TokenDetailsModal, { tokenAddress: token.address });
                      }}><span className="token-label-prefix">{__('Nexus token')}: </span>{token.name}</button>)}
                    </div>}
                  </details>;
                }}</Form.Spy>}
              </div>
              <div className={modern ? 'lookup-actions' : 'flex justify-end'}>
                {modern && <Button skin="primary" type="button" onClick={closeModal}>{__('Cancel')}</Button>}
                <Form.SubmitButton style={modern ? undefined : { marginTop: '2em' }} skin="primary">
                  {__('Look up')}
                </Form.SubmitButton>
              </div>
            </Form>
          </ControlledModal.Body>
        </>
      )}
    </LookupModal>
  );
}
