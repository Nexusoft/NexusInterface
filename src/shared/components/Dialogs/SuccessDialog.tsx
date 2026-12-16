import { ComponentProps } from 'react';
// External
import { createRef, Component } from 'react';
import styled from '@emotion/styled';

// Internal
import ControlledModal from 'components/ControlledModal';
import Icon from 'components/Icon';
import * as color from 'utils/color';
import checkIcon from 'icons/check.svg';
import { Dialog, DialogIcon, DialogMessage, DialogNote, DialogButton, DialogButtons } from './Dialog';

__ = __context('SuccessDialog');

const CheckMark = styled(DialogIcon)(({ theme }) => ({
  fontSize: theme.modern ? 28 : 44,
  color: theme.primary,
  borderWidth: theme.modern ? 1 : 3,
  filter: `drop-shadow(0 0 5px ${color.fade(theme.primary, 0.5)})`,
}));

class SuccessDialog extends Component {
  buttonRef = createRef();

  componentDidMount() {
    if (this.buttonRef.current) {
      this.buttonRef.current.focus();
    }
  }

  render() {
    const { message, note, ...rest } = this.props;
    return (
      <Dialog
        assignClose={(closeModal) => {
          this.closeModal = closeModal;
        }}
        {...rest}
      >
        <ControlledModal.Body>
          <CheckMark>
            <Icon icon={checkIcon} />
          </CheckMark>
          <DialogMessage>{message}</DialogMessage>
          {!!note && <DialogNote>{note}</DialogNote>}
        </ControlledModal.Body>
        <DialogButton
          ref={this.buttonRef}
          skin="filled-primary"
          onClick={() => this.closeModal()}
        >
          {__('Dismiss')}
        </DialogButton>
      </Dialog>
    );
  }
}

export default SuccessDialog;

export type SuccessDialogProps = ComponentProps<typeof Dialog> & {
  message: ReactNode;
  note?: ReactNode;
};
