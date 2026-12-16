import { ComponentProps } from 'react';
// External
import { createRef, Component } from 'react';
import styled from '@emotion/styled';

// Internal
import ControlledModal from 'components/ControlledModal';
import Icon from 'components/Icon';
import * as color from 'utils/color';
import infoIcon from 'icons/info.svg';
import { Dialog, DialogIcon, DialogMessage, DialogNote, DialogButton, DialogButtons } from './Dialog';

__ = __context('InfoDialog');

const InfoMark = styled(DialogIcon)(({ theme }) => ({
  fontSize: theme.modern ? 28 : 44,
  color: theme.mixer(0.75),
  borderWidth: theme.modern ? 1 : 3,
  filter: `drop-shadow(0 0 5px ${color.fade(theme.mixer(0.75), 0.5)})`,
}));

class InfoDialog extends Component {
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
          <InfoMark>
            <Icon icon={infoIcon} />
          </InfoMark>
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

export default InfoDialog;

export type InfoDialogProps = ComponentProps<typeof Dialog> & {
  message: ReactNode;
  note?: ReactNode;
};
