/**
 * Important note - This file is imported into module_preload.js, either directly or
 * indirectly, and will be a part of the preload script for modules, therefore:
 * - Be picky with importing stuffs into this file, especially for big
 * files and libraries. The bigger the preload scripts get, the slower the modules
 * will load.
 * - Don't assign anything to `global` variable because it will be passed
 * into modules' execution environment.
 * - Make sure this note also presents in other files which are imported here.
 */

// External Dependencies
import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';
import { ComponentProps, ReactNode } from 'react';

// Internal Global Dependencies
import Icon from 'components/Icon';
import themeStyles from 'utils/themeStyles';

const intro = keyframes`
  from { 
    transform: scale(0.92);
    opacity: 0.66 
  }
  to { 
    transform: scale(1);
    opacity: 1
  }
`;

const borderRadius = 16;

const PanelWrapper = styled.div(themeStyles([{
  width: '100%',
  height: '100%',
  padding: '30px 10%',
  display: 'flex',
  alignItems: 'stretch'
}], [{
  width: '100%',
  height: '100%',
  padding: '28px clamp(16px, 4vw, 64px)',
  minWidth: 0,
  '@media (max-width: 600px)': {
    padding: 12
  },
  display: 'flex',
  alignItems: 'stretch'
}]));

const PanelComponent = styled.div(themeStyles([({
  theme
}) => ({
  display: 'grid',
  gridTemplateAreas: '"header" "body"',
  gridTemplateRows: 'min-content 1fr',
  color: theme.foreground,
  width: '100%',
  height: '100%',
  animation: `${intro} .2s ease-out`
})], [({
  theme
}) => ({
  display: 'grid',
  gridTemplateAreas: '"header" "body"',
  gridTemplateRows: 'min-content 1fr',
  color: theme.foreground,
  width: '100%',
  height: '100%',
  animation: `${intro} .2s ease-out`,
  minHeight: 0,
  border: `1px solid ${theme.mixer(0.12)}`,
  borderRadius,
  boxShadow: '0 16px 48px rgba(0, 0, 0, 0.12)'
})]));

const PanelHeader = styled.div(themeStyles([({
  theme
}) => ({
  gridArea: 'header',
  background: theme.background,
  borderTopLeftRadius: 4,
  borderTopRightRadius: 4,
  padding: '10px 30px',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  color: theme.mixer(0.75)
})], [({
  theme
}) => ({
  gridArea: 'header',
  background: theme.background,
  borderTopLeftRadius: borderRadius,
  borderTopRightRadius: borderRadius,
  padding: '20px 24px',
  gap: 16,
  flexWrap: 'wrap',
  borderBottom: `1px solid ${theme.mixer(0.1)}`,
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  color: theme.mixer(0.75)
})]));

const PanelTitle = styled.h3(themeStyles([({
  theme
}) => ({
  fontSize: 28,
  fontWeight: 'normal',
  margin: 0,
  color: theme.primary
})], [({
  theme
}) => ({
  fontSize: 24,
  fontWeight: 'bold',
  letterSpacing: '-0.5px',
  margin: 0,
  color: theme.primary
})]));

const PanelBody = styled.div(({ theme }) => ({
  gridArea: 'body',
  background: theme.lower(theme.background, 0.3),
  borderBottomLeftRadius: theme.modern ? borderRadius : 4,
  borderBottomRightRadius: theme.modern ? borderRadius : 4,
  padding: '20px 30px',
  position: 'relative',
  overflow: 'auto',
  overscrollBehavior: 'none',
}));

export interface PanelProps
  extends Omit<ComponentProps<typeof PanelWrapper>, 'title'> {
  icon?: SvgIcon;
  title?: ReactNode;
  controls?: ReactNode;
}

const Panel = ({
  icon,
  title,
  controls,
  ref,
  children,
  ...rest
}: PanelProps) => (
  <PanelWrapper {...rest}>
    <PanelComponent ref={ref}>
      <PanelHeader>
        <PanelTitle>
          {!!icon && <Icon className="mr0_4" icon={icon} />}
          <span className="v-align">{title}</span>
        </PanelTitle>
        {controls}
      </PanelHeader>

      <PanelBody>{children}</PanelBody>
    </PanelComponent>
  </PanelWrapper>
);

export default Panel;
