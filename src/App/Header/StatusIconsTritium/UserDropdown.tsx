import { useState, CSSProperties } from 'react';
import styled from '@emotion/styled';
import { Link } from 'react-router';
import { useAtomValue } from 'jotai';

import Dropdown, { DropdownComponent } from 'components/Dropdown';
import LoginModal from 'components/LoginModal';
import NewUserModal from 'components/NewUserModal';
import SetRecoveryModal from 'components/SetRecoveryModal';
import { multiUserAtom } from 'lib/coreInfo';
import { openModal, showNotification } from 'lib/ui';
import { timing, animations, consts } from 'styles';
import {
  logOut,
  loggedInAtom,
  usernameAtom,
  hasRecoveryPhraseAtom,
} from 'lib/session';

import SwitchUserModal from './SwitchUserModal';

import themeStyles from 'utils/themeStyles';

__ = __context('Header.UserDropdown');

const UserDropdownComponent = DropdownComponent;
const MenuItem = Dropdown.MenuItem;
const Separator = Dropdown.Separator;

const CurrentUser = styled.div(themeStyles([{
  padding: '5px 15px 10px',
  textAlign: 'center'
}], [{
  padding: '12px 12px 10px',
  textAlign: 'left'
}]));

const Username = styled.div(themeStyles([({
  theme
}) => ({
  color: theme.primary,
  fontWeight: 'bold'
})], [({
  theme
}) => ({
  color: theme.primary,
  fontSize: 15,
  fontWeight: 600,
  overflowWrap: 'anywhere'
})]));

interface LoggedInDropdownProps {
  closeDropdown: () => void;
}

function LoggedInDropdown({ closeDropdown }: LoggedInDropdownProps) {
  const username = useAtomValue(usernameAtom);
  const hasRecoveryPhrase = useAtomValue(hasRecoveryPhraseAtom);
  const multiUser = useAtomValue(multiUserAtom);
  const [loggingOut, setLoggingOut] = useState(false);

  return (
    <>
      <CurrentUser>
        <Username>{username}</Username>
      </CurrentUser>
      <Separator />

      {multiUser && (
        <>
          <MenuItem
            onClick={() => {
              openModal(SwitchUserModal);
              closeDropdown();
            }}
          >
            {__('Switch user')}
          </MenuItem>
          <MenuItem
            onClick={() => {
              openModal(LoginModal);
              closeDropdown();
            }}
          >
            {__('Log in to another user')}
          </MenuItem>
          <Separator />
        </>
      )}

      <Link to="/User/Accounts" onClick={closeDropdown}>
        <MenuItem>{__('Accounts')}</MenuItem>
      </Link>
      <Link to="/Registry/Tokens" onClick={closeDropdown}>
        <MenuItem>{__('Tokens')}</MenuItem>
      </Link>
      <Separator />

      {!hasRecoveryPhrase && (
        <>
          <MenuItem
            onClick={() => {
              openModal(SetRecoveryModal);
              closeDropdown();
            }}
          >
            {__('Set recovery phrase')}
          </MenuItem>
          <Separator />
        </>
      )}

      <MenuItem
        disabled={loggingOut}
        onClick={async () => {
          setLoggingOut(true);
          try {
            await logOut();
          } finally {
            setLoggingOut(false);
          }
          closeDropdown();
          showNotification('Logged out');
        }}
      >
        {multiUser ? __('Log out of all users') : __('Log out')}
      </MenuItem>
    </>
  );
}

interface NotLoggedInDropdownProps {
  closeDropdown: () => void;
}

function NotLoggedInDropdown({ closeDropdown }: NotLoggedInDropdownProps) {
  const multiUser = useAtomValue(multiUserAtom);
  return (
    <>
      <MenuItem
        onClick={() => {
          openModal(LoginModal);
          closeDropdown();
        }}
      >
        {__('Log in')}
      </MenuItem>
      {multiUser && (
        <MenuItem
          onClick={() => {
            openModal(SwitchUserModal);
            closeDropdown();
          }}
        >
          {__('Switch user')}
        </MenuItem>
      )}
      <MenuItem
        onClick={() => {
          openModal(NewUserModal);
          closeDropdown();
        }}
      >
        {__('Create new user')}
      </MenuItem>
    </>
  );
}

interface UserDropdownProps {
  closeDropdown: () => void;
  style?: CSSProperties;
}

export default function UserDropdown({
  closeDropdown,
  ...rest
}: UserDropdownProps) {
  const loggedIn = useAtomValue(loggedInAtom);
  return (
    <UserDropdownComponent {...rest}>
      {loggedIn ? (
        <LoggedInDropdown closeDropdown={closeDropdown} />
      ) : (
        <NotLoggedInDropdown closeDropdown={closeDropdown} />
      )}
    </UserDropdownComponent>
  );
}

interface MenuItemProps {
  disabled?: boolean;
}
