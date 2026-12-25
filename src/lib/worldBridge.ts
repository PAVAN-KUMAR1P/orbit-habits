/**
 * The thin line between the page and the 3D space. The page says where the
 * black hole should be; the space reads it on every frame. Neither imports the other.
 */
type Listener = () => void;

let anchor: HTMLElement | null = null;
let isTravelling = false;
let focusShare: number | null = null;
let isReady = false;
const pokes = new Set<Listener>();
const anchors = new Set<Listener>();
const readiness = new Set<Listener>();

const listen = (set: Set<Listener>) => (listener: Listener) => {
  set.add(listener);
  return () => void set.delete(listener);
};
const tell = (set: Set<Listener>) => set.forEach((listener) => listener());

export const worldBridge = {
  getAnchor: () => anchor,
  /** Returns a function that lets go, unless another element took over already. */
  setAnchor(element: HTMLElement) {
    anchor = element;
    tell(anchors);
    return () => {
      if (anchor !== element) return;
      anchor = null;
      tell(anchors);
    };
  },
  onAnchor: listen(anchors),
  poke: () => tell(pokes),
  onPoke: listen(pokes),
  /** True while a focus session runs, which makes dust stream past. */
  isTravelling: () => isTravelling,
  setTravelling(next: boolean) {
    isTravelling = next;
  },
  /** How much of the countdown has passed, 0 to 1. It feeds the disk around the timer. */
  getFocusShare: () => focusShare,
  setFocusShare(next: number | null) {
    focusShare = next;
  },
  isReady: () => isReady,
  setReady(next: boolean) {
    isReady = next;
    tell(readiness);
  },
  onReady: listen(readiness),
};
