import RegistryModalHeader from '../RegistryModalHeader';
import ControlledModal from 'components/ControlledModal';
import InfoField from 'components/InfoField';
import QRButton from 'components/QRButton';
import { formatDateTime } from 'lib/intl';
import { NamespaceEvent } from 'lib/api';

__ = __context('NamespaceHistoryDetails');

const timeFormatOptions: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'long',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
};

export interface NamespaceHistoryDetailsModalProps {
  event: NamespaceEvent;
}

export default function NamespaceHistoryDetailsModal({
  event: { type, owner, modified, address, checksum, name },
}: NamespaceHistoryDetailsModalProps) {
  return (
    <ControlledModal>
      <RegistryModalHeader section="Namespaces" className="relative">
        {__('Namespace History Event')}
      </RegistryModalHeader>

      <ControlledModal.Body>
        <InfoField label={__('Type')}>{type}</InfoField>
        <InfoField label={__('Time')}>
          {formatDateTime(modified * 1000, timeFormatOptions)}
        </InfoField>
        <InfoField label={__('Owner')}>{owner}</InfoField>
        <InfoField label={__('Checksum')}>{checksum}</InfoField>
        <InfoField label={__('Name')}>
          {name || <span className="dim">N/A</span>}
        </InfoField>
        <InfoField label={__('Address')}>
          <span className="v-align">{address}</span>
          <QRButton className="ml0_4" address={address} />
        </InfoField>
      </ControlledModal.Body>
    </ControlledModal>
  );
}
