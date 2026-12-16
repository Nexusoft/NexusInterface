import { consoleResetAtom } from './atoms';
import { moduleLayout, modulePanel } from 'utils/moduleStyles';
// External Dependencies
import { useRef, useEffect, useState } from 'react';
import { useAtomValue } from 'jotai';
import styled from '@emotion/styled';
import { useTheme } from '@emotion/react';
import { ipcRenderer } from 'electron';

// Internal Global Dependencies
import Button from 'components/Button';
import Select from 'components/Select';
import { MultilineTextField } from 'components/TextField';
import RequireCoreConnected from 'components/RequireCoreConnected';
import { callAPIByUrl } from 'lib/api';
import { openModal } from 'lib/ui';
import { updateSettings, settingsAtom } from 'lib/settings';
import { coreConfigAtom } from 'lib/coreConfig';
import documentsIcon from 'icons/documents.svg';
import Tooltip from 'components/Tooltip';
import Icon from 'components/Icon';

import { useConsoleTab } from './atoms';
import APIDocModal from './APIDocs/ApiDocModal';
import { fade } from 'utils/color';

__ = __context('Console.NexusAPI');

const syntaxOptions = [
  {
    value: true,
    display: __('CLI syntax'),
  },
  {
    value: false,
    display: __('URL syntax'),
  },
];
const tab = ' '.repeat(2);

function censorSecuredFields(
  cmd: string,
  { consoleCliSyntax }: { consoleCliSyntax: boolean }
) {
  const securedFields = [
    'pin',
    'password',
    'recovery',
    'new_pin',
    'new_password',
    'new_recovery',
  ];

  securedFields.forEach((field) => {
    const regexStr = consoleCliSyntax
      ? `( ${field}=)([^ ]*)( |$)`
      : `([?&]${field}=)([^&]*)(&|$)`;
    cmd = cmd.replace(
      new RegExp(regexStr, 'g'),
      (_, p1: string, _p2, p3: string) => p1 + '***' + p3
    );
  });
  return cmd;
}

const TerminalContent = styled.div(({ theme }) => ({
  gridArea: 'content',
  overflow: 'visible',
  ...(theme.modern && { minWidth: 0, minHeight: 0 }),
}));

const Console = styled.div(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  ...(theme.modern && {
    minWidth: 0, minHeight: 0,
    '> button': { alignSelf: 'flex-end', marginTop: 12, padding: '0 20px', minHeight: 40, borderRadius: 10, border: `1px solid ${fade(theme.primary, 0.75)}` },
  }),
}));

const ConsoleInput = styled.div(({ theme }) => ({
  marginBottom: '1em',
  position: 'relative',
  display: 'grid',
  gridTemplateColumns: '1fr min-content',
  columnGap: '1em',
  ...(theme.modern && {
    gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 12, marginBottom: 16,
    '> div:first-of-type': { minWidth: 0, minHeight: 48, borderRadius: 12, border: `1px solid ${fade(theme.primary, 0.75)}`, background: fade(theme.background, 0.05) },
    'textarea': { fontSize: 13, lineHeight: 1.6 },
    '@media (max-width: 600px)': { gridTemplateColumns: 'minmax(0, 1fr)', '> button': { justifySelf: 'end' } },
  }),
}));

const ConsoleOutput = styled.code(({ theme }) => ({
  flexGrow: 1,
  flexBasis: 0,
  fontSize: '75%',
  overflow: 'auto',
  wordBreak: 'break-all',
  whiteSpace: 'pre-wrap',
  background: theme.background,
  border: `1px solid ${theme.mixer(0.125)}`,
  ...(theme.modern && {
    minHeight: 0, padding: moduleLayout.panelPadding, ...modulePanel(theme),
    fontSize: 13, lineHeight: 1.7, color: theme.foreground,
    wordBreak: 'normal', overflowWrap: 'anywhere',
  }),
}));

const ExecuteButton = styled(Button)(({ theme }) => ({
  borderLeft: `1px solid ${theme.mixer(0.125)}`,
  ...(theme.modern && {
    borderRadius: '0 10px 10px 0', padding: '0 18px',
    background: fade(theme.primary, 0.82), color: theme.primary,
    '&:hover': { background: fade(theme.primary, 0.7) },
  }),
}));

const HelpButton = styled(Button)(({ theme }) => ({
  border: `1px solid ${theme.mixer(0.125)}`,
  ...(theme.modern && { borderRadius: 12, minWidth: 48, color: theme.primary, borderColor: fade(theme.primary, 0.75) }),
}));

const SyntaxSelect = styled(Select<boolean>)(({ theme }) => ({
  border: 'none',
  borderRight: `1px solid ${theme.mixer(0.125)}`,
}));

type OutputType = 'command' | 'text' | 'error';

type OutputLine = {
  type: OutputType;
  content: string;
};

export default function NexusApiConsole() {
  const { modern } = useTheme();
  useConsoleTab('Console');
  const resetVersion = useAtomValue(consoleResetAtom);
  useEffect(() => { setOutput([]); setCommandHistory([]); setHistoryIndex(-1); }, [resetVersion]);
  const [currentCommand, setCurrentCommand] = useState('');
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [output, setOutput] = useState<OutputLine[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const outputRef = useRef<HTMLDivElement>(null);
  const {
    manualDaemon,
    manualDaemonApiUser,
    manualDaemonApiPassword,
    consoleCliSyntax,
  } = useAtomValue(settingsAtom);
  const coreConfig = useAtomValue(coreConfigAtom);
  const apiUser = manualDaemon ? manualDaemonApiUser : coreConfig?.apiUser;
  const apiPassword = manualDaemon
    ? manualDaemonApiPassword
    : coreConfig?.apiPassword;

  const prevOutput = useRef(output);
  useEffect(() => {
    if (outputRef.current && prevOutput.current !== output) {
      const { clientHeight, scrollHeight } = outputRef.current;
      outputRef.current.scrollTop = scrollHeight - clientHeight;
    }
    prevOutput.current = output;
  });

  const consoleInput =
    historyIndex === -1 ? currentCommand : commandHistory[historyIndex];

  const printCommandOutput = (cmdOutput: string[] | string) => {
    const newOutput: OutputLine[] = Array.isArray(cmdOutput)
      ? cmdOutput.map((content) => ({
          type: 'text',
          content,
        }))
      : [{ type: 'text', content: cmdOutput }];
    setOutput((output) => [...output, ...newOutput]);
  };

  const printCommandError = (cmdError: string) => {
    setOutput((output) => [...output, { type: 'error', content: cmdError }]);
  };

  const resetConsole = () => {
    setOutput([]);
    setCommandHistory([]);
    setHistoryIndex(-1);
  };

  const execute = async () => {
    if (!currentCommand || !currentCommand.trim()) return;

    const cmd = currentCommand.trim();
    const censoredCmd = censorSecuredFields(cmd, { consoleCliSyntax });
    setHistoryIndex(-1);
    setCurrentCommand('');
    setCommandHistory((commandHistory) => [censoredCmd, ...commandHistory]);
    setOutput((output) => [
      ...output,
      { type: 'command', content: censoredCmd },
    ]);

    let result = undefined;
    try {
      if (consoleCliSyntax) {
        result = await ipcRenderer.invoke(
          'execute-core-command',
          `-apiuser=${apiUser} -apipassword=${apiPassword} ${cmd}`
        );
      } else {
        result = await callAPIByUrl(cmd);
      }
    } catch (err: any) {
      console.error(err);
      if (err.message !== undefined) {
        printCommandError(tab + `Error: ${err.message}(errorcode ${err.code})`);
      } else {
        try {
          printCommandError(tab + err.err.message);
        } catch (e) {
          printCommandError(tab + err);
        }
      }
      return;
    }

    if (typeof result === 'object') {
      const output: string[] = [];
      const traverseOutput = (obj: object, depth: number) => {
        const tabs = tab.repeat(depth);
        Object.entries(obj).forEach(([key, value]) => {
          if (typeof value === 'object') {
            output.push(`${tabs}${key}:`);
            traverseOutput(value, depth + 1);
          } else {
            output.push(`${tabs}${key}: ${value}`);
          }
        });
      };

      traverseOutput(result, 1);
      printCommandOutput(output);
    } else if (typeof result === 'string') {
      printCommandOutput(
        result
          .split('\n')
          .map(
            (text) => tab + (text.startsWith(' ') ? text : '> ' + text + '\n')
          )
      );
    } else {
      printCommandOutput(tab + result.data);
    }
  };

  return (
    <RequireCoreConnected>
      <TerminalContent>
        <Console>
          <ConsoleInput>
            <MultilineTextField
              autoFocus
              ref={inputRef}
              skin="filled-inverted"
              value={consoleInput}
              rows={1}
              inputStyle={{ resize: 'none' }}
              placeholder={
                consoleCliSyntax
                  ? 'api/verb/noun param1=value1 param2=value2'
                  : 'api/verb/noun?param1=value1&param2=value2'
              }
              onChange={(e) => {
                setCurrentCommand(e.target.value);
                setHistoryIndex(-1);
              }}
              onKeyDown={(e) => {
                switch (e.key) {
                  case 'ArrowDown':
                    e.preventDefault();
                    if (historyIndex > -1) {
                      setHistoryIndex((historyIndex) => historyIndex - 1);
                      setCurrentCommand(commandHistory[historyIndex - 1] || '');
                    }
                    break;
                  case 'ArrowUp':
                    e.preventDefault();
                    if (historyIndex < commandHistory.length - 1) {
                      setHistoryIndex((historyIndex) => historyIndex + 1);
                      setCurrentCommand(commandHistory[historyIndex + 1] || '');
                    }
                    break;
                  case 'Enter':
                    e.preventDefault();
                    execute();
                    break;
                }
              }}
              left={
                <SyntaxSelect
                  skin="filled-inverted"
                  options={syntaxOptions}
                  value={consoleCliSyntax}
                  onChange={(v) => {
                    updateSettings({ consoleCliSyntax: v });
                    if (inputRef.current) {
                      inputRef.current.focus();
                    }
                  }}
                />
              }
              right={
                <ExecuteButton
                  skin="filled-inverted"
                  fitHeight
                  grouped="right"
                  onClick={execute}
                >
                  {__('Execute')}
                </ExecuteButton>
              }
            />

            <Tooltip.Trigger tooltip={__('API Documentation')}>
              <HelpButton
                skin="filled-inverted"
                fitHeight
                onClick={() => openModal(APIDocModal)}
              >
                <Icon icon={documentsIcon} />
              </HelpButton>
            </Tooltip.Trigger>
          </ConsoleInput>

          <ConsoleOutput ref={outputRef}>
            {output.map(({ type, content }, i) => {
              switch (type) {
                case 'command':
                  return (
                    <div key={i}>
                      <span>
                        <span style={{ color: '#0ca4fb' }}>Nexus-API</span>
                        <span style={{ color: '#00d850' }}>$ </span>
                        {content}
                        <span style={{ color: '#0ca4fb' }}> ►</span>
                      </span>
                    </div>
                  );
                case 'text':
                  return <div key={i}>{content}</div>;
                case 'error':
                  return (
                    <div key={i} className="error">
                      {content}
                    </div>
                  );
              }
            })}
          </ConsoleOutput>

          {!modern && <Button
            skin="filled-inverted"
            grouped="bottom"
            onClick={resetConsole}
          >
            {__('Clear')}
          </Button>}
        </Console>
      </TerminalContent>
    </RequireCoreConnected>
  );
}
