import Button from 'components/Button';
import RegistryModalHeader from '../RegistryModalHeader';
import Form from 'components/Form';
import ControlledModal from 'components/ControlledModal';
import InfoField from 'components/InfoField';
import Spinner from 'components/Spinner';
import { formSubmit } from 'lib/form';
import { confirmPin, openSuccessDialog } from 'lib/dialog';
import { assetsQuery } from 'lib/user';
import { Asset, AssetSchemaItem, callAPI } from 'lib/api';
import { getAssetData } from 'lib/asset';
import { assetNumberTypes } from 'consts/misc';
import memoize from 'utils/memoize';

__ = __context('EditAsset');

const getInitialValues = memoize((schema: AssetSchemaItem[]) =>
  schema
    .filter((field) => field.mutable)
    .reduce<Record<string, any>>(
      (values, field) => ({ ...values, [field.name]: field.value }),
      {}
    )
);

export interface EditAssetModalProps {
  schema: AssetSchemaItem[];
  asset: Asset;
}

export default function EditAssetModal({ schema, asset }: EditAssetModalProps) {
  const data = getAssetData(asset);

  return (
    <ControlledModal>
      {(closeModal) => (
        <>
          <RegistryModalHeader section="Assets">{__('Edit asset')}</RegistryModalHeader>
          <ControlledModal.Body>
            <Form
              name="edit-asset"
              initialValues={getInitialValues(schema)}
              onSubmit={formSubmit({
                submit: async (values) => {
                  const pin = await confirmPin();

                  if (pin) {
                    return await callAPI('assets/update/asset', {
                      pin,
                      address: asset.address,
                      ...values,
                    });
                  }
                  return undefined;
                },
                onSuccess: async (result, _, form) => {
                  if (!result) return; // Submission was cancelled
                  assetsQuery.refetch();
                  form.restart();
                  closeModal();
                  openSuccessDialog({
                    message: __('Asset has been updated'),
                  });
                },
                errorMessage: __('Error updating asset'),
              })}
            >
              <InfoField label={__('Name')}>
                {asset.name || <span className="dim">N/A</span>}
              </InfoField>
              <InfoField label={__('Address')}>{asset.address}</InfoField>

              {Object.keys(data).map((fieldName) => {
                const field = schema.find((field) => field.name === fieldName);
                return (
                  <InfoField
                    key={fieldName}
                    label={fieldName}
                    style={{ alignItems: 'center' }}
                  >
                    {field?.mutable ? (
                      <Form.TextField
                        name={fieldName}
                        type={
                          assetNumberTypes.includes(field.type)
                            ? 'number'
                            : 'text'
                        }
                        min={
                          assetNumberTypes.includes(field.type) ? 0 : undefined
                        }
                        placeholder={fieldName}
                      />
                    ) : (
                      data[fieldName]
                    )}
                  </InfoField>
                );
              })}

              <div className="mt3 flex space-between">
                <div />
                <div className="modal-actions"><Button type="button" skin="primary" onClick={closeModal}>{__('Cancel')}</Button><Form.SubmitButton skin="filled-primary">
                  {({ submitting }) =>
                    submitting ? (
                      <span>
                        <Spinner className="mr0_4" />
                        <span className="v-align">
                          {__('Updating asset')}...
                        </span>
                      </span>
                    ) : (
                      __('Update asset')
                    )
                  }
                </Form.SubmitButton></div>
              </div>
            </Form>
          </ControlledModal.Body>
        </>
      )}
    </ControlledModal>
  );
}
