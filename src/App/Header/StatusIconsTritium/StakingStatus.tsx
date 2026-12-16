// External Dependencies
import { Link } from 'react-router';

// Internal Dependencies
import Tooltip from 'components/Tooltip';
import Icon from 'components/Icon';
import { useSynchronized } from 'lib/coreInfo';
import { stakeInfoQuery } from 'lib/session';
import { formatNumber } from 'lib/intl';
import stakingIcon from 'icons/staking.svg';

import StatusIcon from './StatusIcon';
import { useTheme } from '@emotion/react';

__ = __context('Header');

export default function StakingStatus() {
  const { modern } = useTheme();
  const { staking, stakerate, pooled } = stakeInfoQuery.use() || {};
  const synchronized = useSynchronized();

  return (
    modern ? (<Tooltip.Trigger
      tooltip={
        staking ? (
          synchronized ? (
            <>
              <div>
                <strong>
                  {__('Wallet is staking')}
                  {!!pooled && ` (${__('pooled')})`}
                </strong>
                {!!stakerate && (
                  <div>
                    {__('Stake Rate')}: {formatNumber(stakerate, 2)}%
                  </div>
                )}
              </div>
            </>
          ) : (
            __('Waiting for 100% synchronization to start staking...')
          )
        ) : (
          __('Wallet is not staking')
        )
      }
      style={{ maxWidth: 200 }}
    >
      <StatusIcon as={Link} to="/Staking" aria-label={__('Staking')} data-active={staking && synchronized ? 'true' : 'false'}>
          <Icon
            icon={stakingIcon}
            style={{
              filter: staking && synchronized ? 'none' : 'grayscale(1)',
              opacity: staking && synchronized ? 1 : 0.7,
            }}
          />
      </StatusIcon>
    </Tooltip.Trigger>) : (<Tooltip.Trigger
      tooltip={
        staking ? (
          synchronized ? (
            <>
              <div>
                <strong>
                  {__('Wallet is staking')}
                  {!!pooled && ` (${__('pooled')})`}
                </strong>
                {!!stakerate && (
                  <div>
                    {__('Stake Rate')}: {formatNumber(stakerate, 2)}%
                  </div>
                )}
              </div>
            </>
          ) : (
            __('Waiting for 100% synchronization to start staking...')
          )
        ) : (
          __('Wallet is not staking')
        )
      }
      style={{ maxWidth: 200 }}
    >
      <StatusIcon>
        <Link to="/Staking">
          <Icon
            icon={stakingIcon}
            style={{
              opacity: staking && synchronized ? 1 : 0.7,
            }}
          />
        </Link>
      </StatusIcon>
    </Tooltip.Trigger>)
  );
}
