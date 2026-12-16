import Button from 'components/Button';
import RegistryModalHeader from '../RegistryModalHeader';
import styled from '@emotion/styled';

import Form from 'components/Form';
import ControlledModal from 'components/ControlledModal';
import FormField from 'components/FormField';
import Spinner from 'components/Spinner';
import { formSubmit, required } from 'lib/form';
import { confirmPin, openSuccessDialog } from 'lib/dialog';
import { assetsQuery } from 'lib/user';
import { Asset, callAPI } from 'lib/api';
import { userIdRegex } from 'consts/misc';

__ = __context('TransferAsset');

const Value = styled.span(({ theme }) => ({
  color: theme.foreground,
}));

const initialValues = {
  recipient: '',
};

export default function TransferAssetModal({ asset }: { asset: Asset }) {
  return (
    <ControlledModal maxWidth={600}>
      {(closeModal) => (
        <>
          <RegistryModalHeader section="Assets">
            {__('Transfer asset')}
          </RegistryModalHeader>
          <ControlledModal.Body>
            <Form
              name="transfer-asset"
              initialValues={initialValues}
              onSubmit={formSubmit({
                submit: async ({ recipient }) => {
                  const pin = await confirmPin();

                  if (pin) {
                    const params: {
                      pin: string;
                      address: string;
                      destination?: string;
                      username?: string;
                    } = { pin, address: asset.address };
                    if (userIdRegex.test(recipient)) {
                      params.destination = recipient;
                    } else {
                      params.username = recipient;
                    }
                    return await callAPI('assets/transfer/asset', params);
                  }
                  return undefined;
                },
                onSuccess: async (result) => {
                  if (!result) return; // Submission was cancelled
                  assetsQuery.refetch();
                  closeModal();
                  openSuccessDialog({
                    message: __('Asset has been transferred'),
                  });
                },
                errorMessage: __('Error transferring asset'),
              })}
            >
              <FormField label={__('Asset name')}>
                <Value>{asset.name}</Value>
              </FormField>

              <FormField label={__('Asset address')}>
                <Value>{asset.address}</Value>
              </FormField>

              <FormField connectLabel label={__('Transfer to')}>
                <Form.TextField
                  name="recipient"
                  autoFocus
                  placeholder={__('Recipient username or user ID')}
                  validate={required()}
                />
              </FormField>

              <div className="modal-actions"><Button type="button" skin="primary" onClick={closeModal}>{__('Cancel')}</Button><Form.SubmitButton skin="filled-primary">
                {({ submitting }) =>
                  submitting ? (
                    <span>
                      <Spinner className="mr0_4" />
                      <span className="v-align">
                        {__('Transferring asset')}...
                      </span>
                    </span>
                  ) : (
                    __('Transfer asset')
                  )
                }
              </Form.SubmitButton></div>
            </Form>
          </ControlledModal.Body>
        </>
      )}
    </ControlledModal>
  );
}
