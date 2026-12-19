import styled from '@emotion/styled';

import Form from 'components/Form';
import ControlledModal from 'components/ControlledModal';
import Button from 'components/Button';
import FormField from 'components/FormField';
import { formSubmit, checkAll, useFieldValue } from 'lib/form';
import { confirm, confirmPin } from 'lib/dialog';
import { callAPI } from 'lib/api';
import { accountsQuery, tokensQuery } from 'lib/user';
import { openModal, showNotification } from 'lib/ui';
import NewAccountModal from 'components/NewAccountModal';
import { publishListing } from 'lib/dexListing';
import { store } from 'lib/store';
import { activeSessionIdAtom, userGenesisAtom } from 'lib/session';

import { createTokenFee, createGlobalNameFee } from 'lib/fees';
import UT from 'lib/usageTracking';

__ = __context('User.Tokens.NewToken');

const SubLabel = styled.span(({ theme }) => ({
  marginLeft: '1em',
  fontSize: '75%',
  color: theme.mixer(0.5),
}));

function FeeMessage() {
  const supply = useFieldValue('supply');
  const decimals = useFieldValue('decimals');
  const name = useFieldValue('name');
  const tokenFee = createTokenFee(supply, decimals);
  return <>
    <div>{__('Token creation fee: %{tokenfee} NXS', { tokenfee: tokenFee })}</div>
    <div>{__('Estimated token and name fees: %{total} NXS', {
      total: tokenFee + (name ? createGlobalNameFee : 0),
    })}</div>
    <p>{__('Paid from your default NXS account. Network fees and optional DEX listing fees are additional.')}</p>
  </>;
}

const initialValues = {
  name: '',
  supply: 0,
  decimals: 2,
  listOnDex: false,
};

const isInteger = (value: any) =>
  !Number.isInteger(Number(value)) ? __('Must be an integer') : undefined;

const positiveNumber = (value: any) =>
  value <= 0 ? __('Supply cannot be zero or negative') : undefined;

export default function NewTokenModal() {
  return (
    <ControlledModal maxWidth={400}>
      {(closeModal) => (
        <>
          <ControlledModal.Header>{__('New Token')}</ControlledModal.Header>
          <ControlledModal.Body>
            <Form
              name="new_token"
              initialValues={initialValues}
              onSubmit={formSubmit({
                submit: async ({ name, supply, decimals, listOnDex }) => {
                  const session = store.get(activeSessionIdAtom);
                  const genesis = store.get(userGenesisAtom);
                  const isCurrent = () => store.get(activeSessionIdAtom) === session && store.get(userGenesisAtom) === genesis;
                  if (!name) {
                    const confirmed = await confirm({
                      question: __('Create a token without a name?'),
                      note: __('A global token name is optional and costs %{fee} NXS.', { fee: createGlobalNameFee }),
                      labelYes: __("That's Ok"),
                      labelNo: __('Cancel'),
                    });

                    if (!confirmed) {
                      throw { name: __('Add Name') };
                    }
                  }

                  if (listOnDex && !await confirm({ question: __('Create this token and list its token/NXS pair on the DEX?'), note: __('Listing publishes a separate on-chain asset record. Asset creation and network fees apply in addition to token creation fees. If listing cannot be submitted yet, enable it from Token Details after confirmation.'), labelYes: __('Continue'), labelNo: __('Cancel') })) return undefined;
                  const pin = await confirmPin();
                  if (pin) {
                    if (!isCurrent()) throw new Error(__('Account changed. Review token creation again.'));
                    const params: {
                      pin: string;
                      supply: number;
                      decimals: number;
                      name?: string;
                    } = { pin, supply, decimals };
                    if (name) params.name = name;
                    const result = await callAPI('finance/create/token', params);
                    if (listOnDex && result?.address) {
                      try {
                        await publishListing(callAPI, { token: result.address, genesis, enabled: true, pin, isCurrent });
                        window.dispatchEvent(new Event('dex-listing-changed'));
                      } catch (e) {
                        // Token creation succeeded: never report the whole form as failed
                        // and invite a second token creation when only listing failed.
                        return { ...result, listingError: e.message };
                      }
                    }
                    return result;
                  }
                  return undefined;
                },
                onSuccess: async (result: any, { name }) => {
                  if (!result) return; // Submission was cancelled
                  UT.CreateNewItem('token');
                  showNotification(
                    __('New token %{token} has been created', {
                      token: name,
                    }),
                    'success'
                  );
                  tokensQuery.refetch();
                  closeModal();
                  if (result.listingError) {
                    await confirm({ question: __('Token created; DEX listing was not confirmed.'), note: `${__('Refresh Token Details after confirmation and check List on DEX before retrying.')} ${result.listingError}`, labelYes: __('OK'), labelNo: __('Close') });
                  }
                  const createAccount = await confirm({
                    question: __(
                      'You have successfully created token %{token} ! Would you like to make an account for this token?',
                      { token: name }
                    ),
                    labelYes: __('Yes'),
                    labelNo: __('No'),
                  });

                  if (createAccount) {
                    openModal(
                      NewAccountModal,
                      name
                        ? { tokenName: name }
                        : { tokenAddress: result.address }
                    );
                  }

                  accountsQuery.refetch();
                },
                errorMessage: __('Error creating token'),
              })}
            >
              <FeeMessage />

              <FormField connectLabel label={__('Token name')}>
                <>
                  <SubLabel>
                    {__('Global name fee: %{tokenFee} NXS (Optional)', {
                      tokenFee: createGlobalNameFee,
                    })}
                  </SubLabel>
                  <Form.TextField
                    name="name"
                    placeholder={__("New tokens's name")}
                  />
                </>
              </FormField>
              <FormField connectLabel label={__('Supply')}>
                <>
                  <SubLabel> {__('Max amount of tokens available')}</SubLabel>
                  <Form.TextField
                    name="supply"
                    type="number"
                    min={1}
                    placeholder={'10000'}
                    validate={checkAll(isInteger, positiveNumber)}
                  />
                </>
              </FormField>
              <FormField connectLabel label={__('Decimal')}>
                <>
                  <SubLabel>
                    {__('Amount of significant digits a token can have')}{' '}
                  </SubLabel>
                  <Form.TextField name="decimals" placeholder={'4'} />
                </>
              </FormField>

              <FormField connectLabel label={__('List on DEX')}>
                <Form.Switch name="listOnDex" />
              </FormField>
              <p>{__('List the token/NXS pair in this wallet. Listing is optional and adds asset creation and network fees.')}</p>
              <div className="mt3 flex space-between">
                <Button
                  onClick={() => {
                    closeModal();
                  }}
                >
                  {__('Cancel')}
                </Button>
                <Form.SubmitButton skin="primary">
                  {__('Create token')}
                </Form.SubmitButton>
              </div>
            </Form>
          </ControlledModal.Body>
        </>
      )}
    </ControlledModal>
  );
}
