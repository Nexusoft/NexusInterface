import { FORM_ERROR } from 'final-form';
import { useAtomValue } from 'jotai';
// External
import { useRef, useEffect } from 'react';

import arrayMutators from 'final-form-arrays';
import styled from '@emotion/styled';
import { useTheme } from '@emotion/react';
import { fade } from 'utils/color';

// Internal
import ControlledModal from 'components/ControlledModal';
import Form from 'components/Form';
import FormField from 'components/FormField';
import Button from 'components/Button';
import {
  addNewContact,
  updateContact,
  addressBookAtom,
  Contact,
} from 'lib/addressBook';
import { showNotification } from 'lib/ui';
import { formSubmit, required, checkAll } from 'lib/form';
import { emailRegex } from 'consts/misc';
import timeZones from 'data/timeZones';
import Addresses from './Addresses';
import { ContactInput, ContactSelect } from './Fields';
import UT from 'lib/usageTracking';

__ = __context('AddEditContact');

const ContactModal = styled(ControlledModal)({
  '> form': { display: 'contents' },
});

const Section = styled.section(({ theme }) => theme.modern && ({
  padding: 18, marginBottom: 16, minWidth: 0, borderRadius: 14,
  border: `1px solid ${fade(theme.primary, 0.85)}`,
  background: fade(theme.primary, 0.98),
  '> h3': { margin: '0 0 16px', fontSize: 10, fontWeight: 500, letterSpacing: 1.4, textTransform: 'uppercase', color: theme.primary },
  '> div:first-of-type': { marginTop: 0 },
}));

const ContactFields = styled.div(({ theme }) => theme.modern && ({
  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 18,
  '> div': { minWidth: 0, marginTop: 0 },
  '> div:first-of-type, > div:last-of-type': { gridColumn: '1 / -1' },
  '@media (max-width: 560px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
}));

const Actions = styled.div(({ theme }) => ({
  display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
  '> div': { display: 'flex', gap: 12 },
  ...(theme.modern && { button: { minHeight: 42, height: 'auto', padding: '10px 18px', whiteSpace: 'normal' } }),
}));

const initialContact = {
  name: '',
  notMine: [
    {
      address: '',
      label: '',
    },
  ],
  mine: [],
  genesis: '',
  email: '',
  phoneNumber: '',
  timeZone: undefined,
  notes: '',
};

const tzOptions = timeZones.map((tz) => ({
  value: tz.value,
  display: `(${tz.offset}) ${tz.description}`,
}));

function getInitialValues(contact: Contact) {
  const mine = contact.addresses.filter((c) => c.isMine);
  const notMine = contact.addresses.filter((c) => !c.isMine);
  return { ...contact, mine, notMine } as Partial<FormValues>;
}

const validateGenesis = (value?: string) =>
  value && value.length !== 64 ? __('Invalid user ID') : undefined;

const validateEmail = (value) =>
  value?.trim() && !emailRegex.test(value.trim().toLowerCase())
    ? __('Invalid email')
    : undefined;

const validPhone = (value) =>
  /^\+?(?:\d+|\(\d+\))(?:[\s.-]*(?:\d+|\(\d+\)))*$/.test(value) &&
  value.replace(/\D/g, '').length >= 7 &&
  value.replace(/\D/g, '').length <= 15;

const validatePhone = (value) =>
  value?.trim() && !validPhone(value.trim())
    ? __('Enter a valid phone number with 7–15 digits, optionally starting with + and a country code.')
    : undefined;

const formatEmail = (value) => value?.trim() || '';
const formatPhone = (value) => {
  const phone = value?.trim() || '';
  if (!validPhone(phone)) return phone;
  const digits = phone.replace(/\D/g, '');
  if (!phone.startsWith('+') && digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return phone;
};

const emailConfig = { format: formatEmail, formatOnBlur: true };
const phoneConfig = { format: formatPhone, formatOnBlur: true };

export default function AddEditContactModal({ edit, contact, prefill }) {
  const theme = useTheme();
  const inputSkin = theme.modern ? 'filled-inverted' : 'underline';
  const inputRef = useRef();
  const addressBook = useAtomValue(addressBookAtom);
  const oldName = contact?.name;
  const isEditing = !!contact;

  useEffect(() => {
    // Not sure why but calling focus directly doesn't work
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const nameUnique = (value: string) =>
    addressBook?.[value] &&
    (!isEditing || value !== oldName) &&
    __('A contact with the same name already exists.');

  return (
    <ContactModal maxWidth={820}>
      {(closeModal) => (
        <>
          <ControlledModal.Header>
            {isEditing ? __('Edit contact') : __('Create new contact')}
          </ControlledModal.Header>
            <Form
              name={isEditing ? `editContact:${contact.name}` : 'createContact'}
              initialValues={
                isEditing ? getInitialValues(contact) : { ...initialContact, ...prefill }
              }
              validate={({ mine, notMine }) => {
                if (!mine?.length && !notMine?.length) {
                  return {
                    [FORM_ERROR]: __('At least one address is required.'),
                  };
                }
                return undefined;
              }}
              onSubmit={formSubmit<FormValues>({
                submit: (values) => {
                  const addresses = [
                    ...values.notMine.map((addr) => ({
                      ...addr,
                      isMine: false,
                    })),
                    ...values.mine.map((addr) => ({ ...addr, isMine: true })),
                  ];
                  const { mine, notMine, ...tempContact } = values;
                  const contact: Contact = { ...tempContact, email: formatEmail(tempContact.email), phoneNumber: formatPhone(tempContact.phoneNumber), addresses: addresses.filter((addr) => addr.address?.trim()).map((addr) => ({ ...addr, address: addr.address.trim() })) };

                  if (isEditing) {
                    updateContact(oldName!, contact);
                  } else {
                    addNewContact(contact);
                  }
                },
                onSuccess: () => {
                  UT.AddAddressBookEntry(!!isEditing);
                  closeModal();
                  if (isEditing) {
                    showNotification(__('Contact has been updated'), 'success');
                  } else {
                    showNotification(
                      __('New contact has been added to address book'),
                      'success'
                    );
                  }
                },
              })}
              mutators={{ ...arrayMutators }}
            >
              <ControlledModal.Body>
              <Section>
              <FormField connectLabel label={theme.modern ? __('Contact name') : __('Name')}>
                <ContactInput
                  skin={inputSkin}
                  name="name"
                  validate={checkAll(required(), nameUnique)}
                  placeholder={__('Contact name')}
                  ref={inputRef}
                />
              </FormField>
              </Section>

              <Section>
              {theme.modern && <h3>{__('Nexus addresses')}</h3>}
              <Form.FieldArray
                name="notMine"
                component={Addresses}
                isMine={false}
              />

              <Form.FieldArray
                name="mine"
                component={Addresses}
                isMine={true}
              />

              <Form.Spy
                subscription={{ error: true }}
                render={({ error }) =>
                  !!error && <div className="error mt1">{error}</div>
                }
              />
              </Section>

              <Section>
              {theme.modern && <h3>{__('Contact information')}</h3>}
              <ContactFields>
                <FormField connectLabel label={__('Nexus user ID')}>
                  <ContactInput
                    name="genesis"
                    skin={inputSkin}
                    validate={validateGenesis}
                    placeholder={__('Nexus user ID')}
                  />
                </FormField>

                <FormField connectLabel label={__('Email address')}>
                  <ContactInput
                    name="email"
                    skin={inputSkin}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    config={emailConfig}
                    validate={validateEmail}
                    placeholder="name@example.com"
                  />
                </FormField>

                <FormField connectLabel label={__('Phone number')}>
                  <ContactInput
                    name="phoneNumber"
                    skin={inputSkin}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    config={phoneConfig}
                    validate={validatePhone}
                    placeholder="+1 (555) 123-4567"
                  />
                </FormField>

                <FormField connectLabel label={__('Time zone')}>
                  <ContactSelect
                    name="timeZone"
                    skin={inputSkin}
                    options={tzOptions}
                    placeholder={__('Select a time zone')}
                  />
                </FormField>

                <FormField connectLabel label={__('Notes')}>
                  <ContactInput
                    name="notes"
                    skin={inputSkin}
                    placeholder={__('Notes')}
                    multiline
                    rows={theme.modern ? 3 : 1}
                  />
                </FormField>
              </ContactFields>
              </Section>
              </ControlledModal.Body>

              <ControlledModal.Footer separator>
              <Actions>
                <div>
                  <Button onClick={closeModal}>{__('Cancel')}</Button>
                  <Form.Spy
                    subscription={{ pristine: true }}
                    render={({ form, pristine }) => (
                      <Button
                        onClick={() => form.reset()}
                        disabled={pristine}
                      >
                        {__('Reset')}
                      </Button>
                    )}
                  />
                </div>
                <Form.SubmitButton skin={theme.modern ? 'filled-primary' : 'primary'}>
                  {isEditing ? __('Save changes') : __('Create')}
                </Form.SubmitButton>
              </Actions>
              </ControlledModal.Footer>
            </Form>
        </>
      )}
    </ContactModal>
  );
}

interface FormValues {
  name: string;
  notMine: {
    address: string;
    label: string;
  }[];
  mine: {
    address: string;
    label: string;
  }[];
  genesis: string;
  email: string;
  phoneNumber: string;
  timeZone: number | undefined;
  notes: string;
}

export interface AddEditContactModalProps {
  contact?: Contact;
}
