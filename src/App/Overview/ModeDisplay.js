import { useCoreInfo } from 'lib/coreInfo';

import styled from '@emotion/styled';

__ = __context('Header');

const ModeLabel = styled.span(({ theme }) => ({
  color: theme.primary,
  fontSize: 10,
  letterSpacing: '3px',
  textTransform: 'uppercase',
  fontWeight: 'inherit',
}));

export default function ModeDisplay() {
  const testnet = useCoreInfo()?.testnet;
  const privateNet = useCoreInfo()?.private;
  const lite = useCoreInfo()?.litemode;
  const hybrid = useCoreInfo()?.hybrid;

  return (
    <ModeLabel>
      {__('Tritium Mode')}
      {lite && ` [${__('Lite')}]`}
      {hybrid && ` [${__('Hybrid')}]`}
      {!!testnet && ` -${privateNet ? ' private' : ''} testnet ${testnet}`}
    </ModeLabel>
  );
}
