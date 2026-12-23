import engineSource from '../../extension/bookmode-engine.js?raw';

/**
 * Produces a self-contained bookmarklet URL that runs the exact same
 * BookMode DOM-blanking engine on any website the user currently has open.
 */
export function getBookmarkletHref() {
  return `javascript:${encodeURIComponent(engineSource)}`;
}

/**
 * Also offers a compact readable console snippet for users who want to test manually.
 */
export function getEngineScript() {
  return engineSource;
}
