/// <reference types="chrome" />

/**
 * Chrome Extension Manifest V3 Service Worker for CloakBrief.
 * Configures the toolbar action button to open the CloakBrief SidePanel directly.
 */
chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((error: unknown) => {
        console.error('[CloakBrief] Failed to set sidePanel behavior:', error);
      });
  }
});

if (chrome.sidePanel?.setPanelBehavior) {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error: unknown) => {
      console.error('[CloakBrief] SidePanel init warning:', error);
    });
}
