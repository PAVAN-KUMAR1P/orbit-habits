import { isAndroidApp } from '../native/platform';

export interface SavedFile {
  isSaved: boolean;
  /** The folder on an Android phone. The website cannot know where a download went. */
  folder?: string;
}

/** Hands a file to the user. */
export async function saveFile(text: string, fileName: string): Promise<SavedFile> {
  if (isAndroidApp()) {
    const { shareFile } = await import('../native/android');
    try {
      const folder = await shareFile(text, fileName);
      return folder ? { isSaved: true, folder } : { isSaved: true };
    } catch {
      return { isSaved: false };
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
  return { isSaved: true };
}
