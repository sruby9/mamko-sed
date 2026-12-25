import { TITLE } from './config';

export function fill(tpl: string, v: Record<string, string>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');
}

/** Systémové sdílení; když není, text se zkopíruje. */
export async function share(text: string): Promise<'shared' | 'copied' | 'cancelled'> {
  const url = location.origin + location.pathname;
  if (navigator.share) {
    try {
      await navigator.share({ title: TITLE, text, url });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const full = `${text}\n${url}`;
  try {
    await navigator.clipboard.writeText(full);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = full;
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  return 'copied';
}
