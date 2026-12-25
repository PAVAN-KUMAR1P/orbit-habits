import { afterEach, expect, it, vi } from 'vitest';
import { registerOfflineHelper } from './offline';

const register = vi.fn(() => Promise.resolve());

function openPage(readyState: DocumentReadyState) {
  register.mockClear();
  Object.defineProperty(navigator, 'serviceWorker', { value: { register }, configurable: true });
  Object.defineProperty(document, 'readyState', { value: readyState, configurable: true });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'serviceWorker');
  Reflect.deleteProperty(document, 'readyState');
});

it('registers at once when the page has already loaded', () => {
  openPage('complete');
  registerOfflineHelper();
  expect(register).toHaveBeenCalledExactlyOnceWith('./sw.js');
});

it('waits for the page when it is still loading', () => {
  openPage('interactive');
  registerOfflineHelper();
  expect(register).not.toHaveBeenCalled();
  window.dispatchEvent(new Event('load'));
  expect(register).toHaveBeenCalledOnce();
});
