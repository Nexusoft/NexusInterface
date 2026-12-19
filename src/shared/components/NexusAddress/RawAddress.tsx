import { HTMLAttributes } from 'react';
// External
import { useRef } from 'react';
import { useTheme } from '@emotion/react';
import { copyText } from 'lib/clipboard';
import styled from '@emotion/styled';

// Internal
import { TextField } from 'components/TextField';
import Tooltip from 'components/Tooltip';
import Icon from 'components/Icon';
import Button from 'components/Button';
import { showNotification } from 'lib/ui';
import copyIcon from 'icons/copy.svg';

const RawAddressComponent = styled.div({
  minWidth: 0,
  maxWidth: '100%',
});

const AddressTextField = styled(TextField)<{
  hasLabel?: boolean;
}>(
  ({ hasLabel }) =>
    hasLabel && {
      borderTopLeftRadius: 0,
      borderTopRightRadius: 0,
    }
);

const Label = styled.div(({ theme }) => ({
  borderTopLeftRadius: 2,
  borderTopRightRadius: 2,
  background: theme.mixer(0.125),
  fontSize: '.9em',
  padding: '.1em .4em',
}));

const CopyButton = styled(Button)(({ theme }) => ({
  ...(theme.modern ? { flexShrink: 0 } : { borderLeft: `1px solid ${theme.mixer(0.125)}` }),
}));

async function copyAddress(
  address: string,
  inputRef: MutableRefObject<HTMLInputElement | null>
) {
  if (!(await copyText(address))) return;
  inputRef.current?.select();
  showNotification(__('Address has been copied to clipboard'), 'success');
}

export interface RawAddressProps extends HTMLAttributes<HTMLDivElement> {
  address: string;
  label?: ReactNode;
  copyable?: boolean;
}

/**
 * Nexus Address with Copy functionality
 */
export default function RawAddress({
  address,
  label,
  copyable = true,
  ...rest
}) {
  const { modern } = useTheme();
  const inputRef = useRef();

  return (
    <RawAddressComponent {...rest}>
      {!!label && <Label>{label}</Label>}
      <AddressTextField
        readOnly
        skin="filled-inverted"
        value={address}
        ref={inputRef}
        right={
          !!copyable && (
            <Tooltip.Trigger tooltip={__('Copy to clipboard')}>
              <CopyButton
                skin={modern ? 'plain' : 'filled-inverted'}
                square={modern ? 32 : undefined}
                fitHeight={!modern}
                grouped={modern ? undefined : 'right'}
                aria-label={__('Copy to clipboard')}
                onClick={() => copyAddress(address, inputRef)}
              >
                <Icon icon={copyIcon} />
              </CopyButton>
            </Tooltip.Trigger>
          )
        }
        hasLabel={!!label}
      />
    </RawAddressComponent>
  );
}
