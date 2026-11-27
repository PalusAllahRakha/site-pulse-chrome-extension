import { extractPageSnapshot } from './extract';
import {
  applyOverlays,
  disableOverlays,
  enableOverlays,
  getOverlayState,
  scrollToOverlayTarget,
  toggleOverlays,
} from './overlay';
import { reviewOnPage } from './review';

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'PING') {
    sendResponse({ ok: true });
    return true;
  }

  if (message?.type === 'ANALYZE_PAGE') {
    try {
      const snapshot = extractPageSnapshot();
      sendResponse({ type: 'PAGE_DATA', payload: snapshot });
    } catch (error) {
      sendResponse({
        type: 'ANALYSIS_ERROR',
        payload: {
          message: error instanceof Error ? error.message : 'Failed to extract page data',
        },
      });
    }
    return true;
  }

  if (message?.type === 'OVERLAY_ENABLE') {
    sendResponse(enableOverlays(message.payload?.layers));
    return true;
  }

  if (message?.type === 'OVERLAY_DISABLE') {
    sendResponse(disableOverlays());
    return true;
  }

  if (message?.type === 'OVERLAY_TOGGLE') {
    sendResponse(toggleOverlays(message.payload?.layers));
    return true;
  }

  if (message?.type === 'OVERLAY_UPDATE') {
    applyOverlays(message.payload?.layers);
    sendResponse(getOverlayState());
    return true;
  }

  if (message?.type === 'OVERLAY_STATE') {
    sendResponse(getOverlayState());
    return true;
  }

  if (message?.type === 'OVERLAY_SCROLL') {
    sendResponse(scrollToOverlayTarget(message.payload?.id || ''));
    return true;
  }

  if (message?.type === 'REVIEW_ON_PAGE') {
    sendResponse(reviewOnPage(message.payload || { kind: 'issue', key: '' }));
    return true;
  }

  return false;
});
