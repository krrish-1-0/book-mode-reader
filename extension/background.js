async function injectIntoActiveTab(tabId) {
  if (!tabId) return;
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['bookmode-engine.js'],
    });
  } catch (err) {
    console.warn('BookMode could not inject on this page:', err);
  }
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-book-mode') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) await injectIntoActiveTab(tab.id);
});
