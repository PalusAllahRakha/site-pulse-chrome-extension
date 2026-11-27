import { getSettings } from '@/storage/settings';

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.storage.local.set({
      settings: {
        theme: 'system',
        autoAnalyze: true,
        saveHistory: true,
        historyLimit: 25,
        onboardingComplete: false,
        aiConsent: false,
        preferredCms: 'generic',
        openSidePanelOnAction: false,
        backendBaseUrl: '',
      },
      // Start locked — unlock with OTP (printed in terminal)
      premiumAccessUnlockedV3: false,
      devPlan: 'free',
    });
  }

  void syncSidePanelBehavior();
});

chrome.runtime.onStartup?.addListener(() => {
  void syncSidePanelBehavior();
});

async function syncSidePanelBehavior() {
  try {
    if (!chrome.sidePanel?.setPanelBehavior) return;
    const settings = await getSettings();
    await chrome.sidePanel.setPanelBehavior({
      openPanelOnActionClick: Boolean(settings.openSidePanelOnAction),
    });
  } catch {
    /* sidePanel may be unavailable */
  }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) void syncSidePanelBehavior();
});

async function openSidePanel(tabId?: number) {
  if (!chrome.sidePanel?.open) return;
  if (tabId !== undefined) {
    await chrome.sidePanel.open({ tabId });
    return;
  }
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id !== undefined) await chrome.sidePanel.open({ tabId: tab.id });
}

chrome.commands?.onCommand.addListener((command) => {
  if (command === 'open-side-panel') void openSidePanel();
  if (command === 'analyze-page') {
    void chrome.runtime.sendMessage({ type: 'TRIGGER_ANALYZE' }).catch(() => undefined);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'OPEN_REPORT') {
    const url = chrome.runtime.getURL(`report.html${message.query || ''}`);
    chrome.tabs.create({ url });
    sendResponse({ ok: true });
    return true;
  }

  if (message?.type === 'OPEN_WORKSPACE') {
    const url = chrome.runtime.getURL(`workspace.html${message.query || ''}`);
    chrome.tabs.create({ url });
    sendResponse({ ok: true });
    return true;
  }

  if (message?.type === 'OPEN_OPTIONS') {
    chrome.runtime.openOptionsPage();
    sendResponse({ ok: true });
    return true;
  }

  if (message?.type === 'OPEN_SIDE_PANEL') {
    void openSidePanel(message.tabId).then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message?.type === 'SYNC_SIDE_PANEL_BEHAVIOR') {
    void syncSidePanelBehavior().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message?.type === 'SEND_PREMIUM_OTP') {
    const otp = String(message.otp || '');
    console.log('────────────────────────────────────────');
    console.log(`[sitepulse] OTP SENT: ${otp}`);
    console.log('[sitepulse] Enter this code in the Unlock dialog (valid ~10 min)');
    console.log('────────────────────────────────────────');
    sendResponse({ ok: true, otp });
    return true;
  }

  return false;
});

/** Unpacked-only: poll rebuild signal and reload extension automatically on save. */
function startDevAutoReload() {
  const isUnpacked = !('update_url' in chrome.runtime.getManifest());
  if (!isUnpacked) return;

  let lastToken = '';
  const tick = async () => {
    try {
      const res = await fetch(`${chrome.runtime.getURL('reload.json')}?_=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const token = await res.text();
      if (lastToken && token !== lastToken) {
        chrome.runtime.reload();
        return;
      }
      lastToken = token;
    } catch {
      /* ignore until files exist */
    }
  };

  void tick();
  setInterval(() => void tick(), 800);
}

startDevAutoReload();
void syncSidePanelBehavior();
