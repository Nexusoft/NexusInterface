// External
import { useAtomValue } from 'jotai';
import styled from '@emotion/styled';
import { fade } from 'utils/color';

// Internal
import ModuleIcon from 'components/ModuleIcon';
import ExternalIcon from 'components/ExternalIcon';
import Switch from 'components/Switch';
import Tooltip from 'components/Tooltip';
import Icon from 'components/Icon';
import Button from 'components/Button';
import SimpleProgressBar from 'components/SimpleProgressBar';
import { openModal } from 'lib/ui';
import { confirm } from 'lib/dialog';
import ModuleDetailsModal from 'components/ModuleDetailsModal';
import { timing } from 'styles';
import { updateSettings, settingsAtom } from 'lib/settings';
import {
  downloadAndInstall,
  abortModuleDownload,
  moduleDownloadsAtom,
  type Module as ModuleType,
} from 'lib/modules';
import warningIcon from 'icons/warning.svg';
import downloadIcon from 'icons/download.svg';
import closeIcon from 'icons/x-circle.svg';

import FeaturedModuleDetailsModal from './FeaturedModuleDetailsModal';
import { ComponentProps } from 'react';

__ = __context('Settings.Modules');

const ModuleComponent = styled.div<{ last?: boolean }>(
  ({ theme }) => ({
    display: 'grid',
    gridTemplateAreas: '"logo info controls"',
    gridTemplateColumns: 'min-content 1fr min-content',
    columnGap: '1em',
    alignItems: 'center',
    padding: '1em 0',
    borderBottom: `1px solid ${theme.mixer(0.125)}`,
    opacity: 0.8,
    transition: `opacity ${timing.normal}`,
    ...(theme.modern && {
      padding: 14, marginTop: 10, marginBottom: 0, borderRadius: 10,
      border: `1px solid ${fade(theme.primary, 0.85)}`,
      background: fade(theme.primary, 0.97), opacity: 1,
      gridTemplateColumns: 'min-content minmax(0, 1fr) min-content',
      '@media (max-width: 700px)': {
        gridTemplateAreas: '"logo info" "controls controls"',
        gridTemplateColumns: 'min-content minmax(0, 1fr)', rowGap: 16,
      },
    }),
    '&:hover': {
      opacity: 1,
    },
  }),
  ({ last, theme }) =>
    last && !theme.modern && {
      borderBottom: 'none',
    }
);

const ModuleLogo = styled.div<{ unclickable?: boolean }>(
  ({ unclickable }) =>
    !unclickable && {
      cursor: 'pointer',
    },
  {
    fontSize: '2em',
  }
);

const ModuleInfo = styled.div<{ unclickable?: boolean }>(
  {
    gridArea: 'info',
    minWidth: 0,
    overflowWrap: 'anywhere',
  },
  ({ unclickable }) =>
    !unclickable && {
      cursor: 'pointer',
    }
);

const ModuleControls = styled.div(({ theme }) => ({
  gridArea: 'controls',
  display: 'flex',
  alignItems: 'center',
  ...(theme.modern && {
    gap: 8, flexWrap: 'wrap', minWidth: 0,
    'input[type="checkbox"]': { fontSize: 12, margin: 0 },
    'input:focus-visible': { outline: `2px solid ${theme.primary}`, outlineOffset: 4 },
    'button': { height: 34, borderRadius: 8, padding: '0 12px', fontSize: 12, textTransform: 'none', gap: 6, margin: 0 },
    'button svg': { width: 13, height: 13, margin: 0, flexShrink: 0 },
  }),
}));

const ModuleName = styled.span(({ theme }) => ({
  ...(theme.modern && { fontSize: 13, fontWeight: 500 }),
  color: theme.foreground,
  verticalAlign: 'middle',
}));

const ModuleVersion = styled.span(({ theme }) => ({
  color: theme.mixer(0.75),
  fontSize: '.9em',
  marginLeft: '.7em',
  verticalAlign: 'middle',
}));

const ModuleDescription = styled.div(({ theme }) => ({
  color: theme.mixer(0.75),
  fontSize: '.9em',
  ...(theme.modern && { fontSize: 12, lineHeight: 1.6, marginTop: 4, color: theme.mixer(0.6) }),
}));

const Badge = styled.div(({ theme }) => ({
  textTransform: 'uppercase',
  fontSize: '.75em',
  color: theme.mixer(0.875),
  background: theme.mixer(0.05),
  padding: '.2em .6em',
  borderRadius: 4,
  whiteSpace: 'nowrap',
  flexShrink: 0,
  marginLeft: '1em',
  cursor: 'default',
  userSelect: 'none',
}));

const LatestVersion = styled.span(({ theme }) => ({
  color: theme.primary,
  verticalAlign: 'middle',
  marginLeft: '.7em',
  fontSize: '.9em',
}));

export interface ModuleProps extends ComponentProps<typeof ModuleComponent> {
  module: ModuleType;
}

export default function Module({ module, ...rest }: ModuleProps) {
  const { disabledModules } = useAtomValue(settingsAtom);
  const disallowed = !module.development && module.disallowed;

  const enableModule = () => {
    updateSettings({
      disabledModules: disabledModules.filter(
        (moduleName) => moduleName !== module.info.name
      ),
    });
  };

  const disableModule = () => {
    updateSettings({ disabledModules: [...disabledModules, module.info.name] });
  };

  const toggleModule = async () => {
    if (disallowed) return;

    if (module.enabled) {
      const confirmed = await confirm({
        question: __('Disable %{moduleName}?', {
          moduleName: module.info.displayName,
        }),
        note: __(
          'Wallet will be automatically refreshed for the change to take effect'
        ),
      });
      if (confirmed) {
        disableModule();
        document.location.reload();
      }
    } else {
      const confirmed = await confirm({
        question: __('Enable %{moduleName}?', {
          moduleName: module.info.displayName,
        }),
        note: __(
          'Wallet will be automatically refreshed for the change to take effect'
        ),
      });
      if (confirmed) {
        enableModule();
        document.location.reload();
      }
    }
  };

  const openModuleDetails = () => {
    openModal(ModuleDetailsModal, {
      module,
    });
  };

  return (
    <ModuleComponent {...rest}>
      <ModuleLogo
        className={disallowed ? 'dim' : undefined}
        onClick={openModuleDetails}
      >
        <ModuleIcon module={module} />
      </ModuleLogo>

      <ModuleInfo onClick={openModuleDetails}>
        <div className={disallowed ? 'dim' : undefined}>
          <ModuleName>{module.info.displayName}</ModuleName>
          {!module.development && !!module.info.version && (
            <ModuleVersion>v{module.info.version}</ModuleVersion>
          )}
          {!module.development && (
            <>
              {module.incompatible && (
                <Tooltip.Trigger
                  tooltip={__(
                    'This module was built for an incompatible wallet version'
                  )}
                >
                  <Icon icon={warningIcon} className="error ml0_4" />
                </Tooltip.Trigger>
              )}
              {(!module.repository || !module.repoOnline) && (
                <Tooltip.Trigger tooltip={__('Module is not open source')}>
                  <Icon icon={warningIcon} className="error ml0_4" />
                </Tooltip.Trigger>
              )}
              {!!module.repository && !module.repoVerified && (
                <Tooltip.Trigger
                  tooltip={__(
                    'The provided repository is not verified to be the real source code of this module'
                  )}
                >
                  <Icon icon={warningIcon} className="error ml0_4" />
                </Tooltip.Trigger>
              )}
              {module.hasNewVersion && (
                <LatestVersion>
                  {__('%{version} update available', {
                    version: 'v' + module.latestVersion,
                  })}
                </LatestVersion>
              )}
            </>
          )}
        </div>

        <div>
          <ModuleDescription className={disallowed ? 'dim' : undefined}>
            {module.info.description}
          </ModuleDescription>
        </div>
      </ModuleInfo>

      <ModuleControls>
        {module.development ? (
          <Badge>{__('development')}</Badge>
        ) : (
          <Tooltip.Trigger
            tooltip={
              !disallowed &&
              !module.development &&
              (module.enabled ? 'Enabled' : 'Disabled')
            }
          >
            <Switch
              aria-label={__('Enable %{moduleName}', { moduleName: module.info.displayName })}
              checked={module.enabled}
              onChange={toggleModule}
              disabled={disallowed || module.development}
            />
          </Tooltip.Trigger>
        )}
      </ModuleControls>
    </ModuleComponent>
  );
}

interface FeaturedModuleProps extends ComponentProps<typeof ModuleComponent> {
  featuredModule: any; // TODO: more detailed type
}

Module.FeaturedModule = function ({
  featuredModule,
  ...rest
}: FeaturedModuleProps) {
  const moduleDownload = useAtomValue(moduleDownloadsAtom)[featuredModule.name];
  // `downloading` -> when the module package is being downloaded
  // `busy` -> when the module package is being downloaded OR is in other preparation steps
  const busy = !!moduleDownload;
  const { downloaded, totalSize, downloading } = moduleDownload || {};
  const downloadProgress = downloaded && totalSize ? downloaded / totalSize : 0;

  const openModuleDetails = () => {
    openModal(FeaturedModuleDetailsModal, {
      featuredModule,
    });
  };

  return (
    <ModuleComponent {...rest}>
      <ModuleLogo unclickable>
        <ExternalIcon url={featuredModule.icon} />
      </ModuleLogo>

      <ModuleInfo onClick={openModuleDetails}>
        <div>
          <ModuleName>{featuredModule.displayName}</ModuleName>
        </div>

        <div>
          <ModuleDescription>{featuredModule.description}</ModuleDescription>
        </div>
      </ModuleInfo>

      <ModuleControls>
        {downloading ? (
          <>
            <Tooltip.Trigger tooltip={__('Cancel download')}>
              <Button
                skin="plain-danger"
                className="mr1"
                onClick={() => abortModuleDownload(featuredModule.name)}
              >
                <Icon icon={closeIcon} />
              </Button>
            </Tooltip.Trigger>
            <SimpleProgressBar
              label={__('Downloading %{percentage}%...', {
                percentage: Math.round(downloadProgress * 100),
              })}
              progress={downloadProgress}
              width={200}
            />
          </>
        ) : (
          <Button
            skin="default"
            uppercase
            onClick={() => {
              downloadAndInstall({
                moduleName: featuredModule.name,
                owner: featuredModule.repoInfo.owner,
                repo: featuredModule.repoInfo.repo,
                releaseId: 'latest',
              });
            }}
            disabled={busy}
          >
            <Icon icon={downloadIcon} className="mr0_4" />
            <span className="v-align">{__('Install')}</span>
          </Button>
        )}
      </ModuleControls>
    </ModuleComponent>
  );
};
