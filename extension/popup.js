document.getElementById('toggle-btn').addEventListener('click', async () => {
  const errEl = document.getElementById('err-msg');
  errEl.style.display = 'none';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active browser tab found.');
    if (/^(chrome|edge|about|chrome-extension):/i.test(tab.url || '')) {
      throw new Error('Browser system pages cannot be switched into Book Mode.');
    }
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['bookmode-engine.js'],
    });
    window.close();
  } catch (err) {
    errEl.textContent = err?.message || 'Could not activate Book Mode on this page.';
    errEl.style.display = 'block';
  }
});
