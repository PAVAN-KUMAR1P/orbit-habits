import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Browser features that the test environment does not have.
window.matchMedia ??= vi.fn((query: string) => ({
  matches: false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
})) as unknown as typeof window.matchMedia;

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
globalThis.ResizeObserver ??= NoopObserver as unknown as typeof ResizeObserver;
globalThis.IntersectionObserver ??= NoopObserver as unknown as typeof IntersectionObserver;
window.scrollTo = () => {};

HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
};

// No graphics card here. The app falls back to the painted system, as it does on old phones.
vi.mock('../three/world', () => ({
  createWorld() {
    throw new Error('WebGL is not available');
  },
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  window.location.hash = '';
});
