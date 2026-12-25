import { isAndroidApp } from './native/platform';

// The store reads localStorage as soon as it loads, so a rescue has to happen before that.
async function open() {
  if (isAndroidApp()) {
    const { protectHabits } = await import('./native/android');
    await protectHabits();
  }
  await import('./start');
}

void open();
