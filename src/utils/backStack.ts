// Android hardware Back button support. Anything that should react to Back (an open
// modal, a category page, a non-home tab) registers a handler; the most recently
// registered one gets first go. A handler returns true if it consumed the press.
type BackHandler = () => boolean;
const stack: BackHandler[] = [];

export function pushBackHandler(handler: BackHandler): () => void {
  stack.push(handler);
  return () => {
    const i = stack.lastIndexOf(handler);
    if (i >= 0) stack.splice(i, 1);
  };
}

export function runBackHandlers(): boolean {
  for (let i = stack.length - 1; i >= 0; i--) {
    if (stack[i]()) return true;
  }
  return false;
}

// Browsers have no Back-button event, only history. Each open overlay (sheet, dialog)
// therefore owns one history entry above the page's entry, with the same URL: the
// browser Back button or swipe pops it and closes the overlay instead of leaving the
// site. Closing the overlay any other way removes its entry again.
interface HistoryLayer { id: number; close: () => void }
const layers: HistoryLayer[] = [];
let layerSeq = 0;
let ownPops = 0;

export const isHistoryLayerState = (state: unknown) =>
  typeof state === 'object' && state !== null && 'homeservLayer' in state;

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', (event) => {
    if (ownPops > 0) { ownPops--; return; }
    const current = isHistoryLayerState(event.state) ? (event.state as { homeservLayer: number }).homeservLayer : null;
    // Close every overlay above the entry the user went back to (nested sheets close one at a time).
    while (layers.length && layers[layers.length - 1].id !== current) layers.pop()!.close();
  });
}

export function pushHistoryLayer(close: () => void): () => void {
  const layer = { id: ++layerSeq, close };
  // Deferred so React StrictMode's mount/unmount/mount in development doesn't push twice.
  const timer = window.setTimeout(() => {
    layers.push(layer);
    window.history.pushState({ ...(window.history.state || {}), homeservLayer: layer.id }, '');
  });
  return () => {
    window.clearTimeout(timer);
    const index = layers.indexOf(layer);
    if (index < 0) return; // never pushed, or already popped by Back
    layers.splice(index, 1);
    if ((window.history.state as { homeservLayer?: number } | null)?.homeservLayer === layer.id) {
      ownPops++;
      window.history.back();
    }
  };
}
