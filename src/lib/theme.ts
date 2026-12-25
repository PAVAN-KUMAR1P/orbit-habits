/** Sets the attributes that index.css styles by. */
export function applyLook(isLight: boolean, isCalm: boolean) {
  const { dataset } = document.documentElement;
  dataset.theme = isLight ? 'light' : 'dark';
  dataset.motion = isCalm ? 'calm' : 'full';
}
