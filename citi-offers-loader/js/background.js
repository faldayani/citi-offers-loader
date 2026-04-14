// Citi Offers Auto-Enroll - Background

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.type === 'pageLoaded' && message.count > 0) {
    chrome.action.setBadgeText({ text: String(message.count), tabId: sender.tab?.id });
    chrome.action.setBadgeBackgroundColor({ color: '#003b70', tabId: sender.tab?.id });
  }

  if (message.type === 'progress' && message.status === 'done') {
    chrome.action.setBadgeText({ text: '✓', tabId: sender.tab?.id });
    chrome.action.setBadgeBackgroundColor({ color: '#16a34a', tabId: sender.tab?.id });
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'images/icon128.png',
      title: 'Citi Offers Auto-Enroll',
      message: `Done! Enrolled in ${message.added} offers${message.skipped ? ` (${message.skipped} skipped)` : ''}.`
    });
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') {
    chrome.action.setBadgeText({ text: '', tabId });
  }
});
