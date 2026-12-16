import { useEffect } from 'react';
import { atom } from 'jotai';
import { store } from 'lib/store';

export type ConsoleTab = 'Console' | 'Core';

export const lastActiveTabAtom = atom<ConsoleTab>('Console');
export function useConsoleTab(tab: ConsoleTab) {
  useEffect(() => {
    store.set(lastActiveTabAtom, tab);
  }, []);
}

export const consoleResetAtom = atom(0);
export const resetConsole = () => store.set(consoleResetAtom, (version) => version + 1);
