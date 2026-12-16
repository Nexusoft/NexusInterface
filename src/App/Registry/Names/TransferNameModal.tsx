import { useAtomValue } from 'jotai';
import Button from 'components/Button';
import RegistryModalHeader from '../RegistryModalHeader';

import styled from '@emotion/styled';

import Form from 'components/Form';
import ControlledModal from 'components/ControlledModal';
import FormField from 'components/FormField';
import Spinner from 'components/Spinner';
import { formSubmit, required } from 'lib/form';
import { confirmPin, openSuccessDialog } from 'lib/dialog';
import { nameRecordsQuery } from 'lib/user';
import { usernameAtom } from 'lib/session';
import { callAPI, NameRecord } from 'lib/api';
import { userIdRegex } from 'consts/misc';

__ = __context('TransferName');

const Prefix = styled.span(({ theme }) => ({
  color: theme.mixer(0.5),
}));

const Name = styled.span(({ theme }) => ({
  color: theme.foreground,
}));

const initialValues = {
  recipient: '',
};

export default function TransferNameModal({
  nameRecord,
}: {
  nameRecord: NameRecord;
}) {
  const username = useAtomValue(usernameAtom);
  return (
    <ControlledModal maxWidth={600}>
      {(closeModal) => (
        <>
          <RegistryModalHeader section="Names">{__('Transfer name')}</RegistryModalHeader>
          <ControlledModal.Body>
            <Form
              name="transfer-name"
              initialValues={initialValues}
              onSubmit={formSubmit({
                submit: async ({ recipient }) => {
                  const pin = await confirmPin();

                  if (pin) {
                    const params: {
                      pin: string;
                      address?: string;
                      username?: string;
                      destination?: string;
                    } = { pin, address: nameRecord.address };
                    if (userIdRegex.test(recipient)) {
                      params.destination = recipient;
                    } else {
                      params.username = recipient;
                    }
                    return await callAPI('names/transfer/name', params);
                  }
                  return undefined;
                },
                onSuccess: async (result) => {
                  if (!result) return; // Submission was cancelled
                  nameRecordsQuery.refetch();
                  closeModal();
                  openSuccessDialog({
                    message: __('Name has been transferred'),
                  });
                },
                errorMessage: __('Error transferring name'),
              })}
            >
              <FormField label={__('Name')}>
                <>
                  {nameRecord.global ? null : nameRecord.namespace ? (
                    <Prefix>{nameRecord.namespace + '::'}</Prefix>
                  ) : (
                    <Prefix>{username + ':'}</Prefix>
                  )}
                  <Name>{nameRecord.name}</Name>
                </>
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
                        {__('Transferring name')}...
                      </span>
                    </span>
                  ) : (
                    __('Transfer name')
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
