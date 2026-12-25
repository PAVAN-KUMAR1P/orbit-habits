import { isAndroidApp } from '../native/platform';

/** Hands a file to the user. Resolves to false if they closed the share sheet without choosing anything. */
export async function saveFile(text: string, fileName: string): Promise<boolean> {
  if (isAndroidApp()) {
    const { shareFile } = await import('../native/android');
    try {
      await shareFile(text, fileName);
      return true;
    } catch {
      return false;
    }
  }

  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Some phones start the download late, so the address stays valid for a while.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
