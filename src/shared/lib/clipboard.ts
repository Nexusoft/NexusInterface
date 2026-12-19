import { showNotification } from 'lib/ui';

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    showNotification(__('Unable to copy to clipboard'), 'error');
    return false;
  }
}
