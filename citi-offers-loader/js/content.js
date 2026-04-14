// Citi Offers Auto-Enroll - Content Script v3
// Selectors confirmed from live DOM inspection:
//   Offer cards:   div.merchant-offer
//   Enroll button: button.bg-transparent.border-0[id$="-oneclick"]
// Flow is ONE-CLICK — no modal needed. Button click directly enrolls.

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function log(...a) { console.log('[CitiOffers]', ...a); }

// ─── Find all unenrolled one-click enroll buttons ─────────────────────────────

function findEnrollButtons() {
  const buttons = [];

  // PRIMARY: confirmed selector from your DOM — button id ends in "-oneclick"
  document.querySelectorAll('button[id$="-oneclick"]').forEach(btn => {
    if (btn.disabled) return;
    const card = btn.closest('div.merchant-offer, [class*="merchant-offer"]');
    if (card) {
      const txt = (card.innerText || '').toLowerCase();
      if (txt.includes('enrolled') || txt.includes('redeemed')) return;
    }
    buttons.push(btn);
  });

  // FALLBACK A: bg-transparent border-0 buttons inside merchant-offer cards
  if (buttons.length === 0) {
    document.querySelectorAll('div.merchant-offer button.bg-transparent').forEach(btn => {
      if (!btn.disabled && !buttons.includes(btn)) buttons.push(btn);
    });
  }

  // FALLBACK B: any ng-star-inserted button inside a merchant-offer card
  if (buttons.length === 0) {
    document.querySelectorAll('div.merchant-offer button.ng-star-inserted').forEach(btn => {
      if (!btn.disabled && !buttons.includes(btn)) buttons.push(btn);
    });
  }

  log(`Found ${buttons.length} enroll buttons`);
  return buttons;
}

// ─── Wait for Angular to finish rendering cards ───────────────────────────────

async function waitForCards(timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (document.querySelectorAll('div.merchant-offer, button[id$="-oneclick"]').length > 0) return true;
    await sleep(300);
  }
  return false;
}

// ─── Scroll to trigger lazy loading of all cards ─────────────────────────────

async function scrollAll() {
  let prev = 0, stable = 0;
  for (let i = 0; i < 15; i++) {
    window.scrollTo(0, document.body.scrollHeight);
    await sleep(700);
    const cur = document.body.scrollHeight;
    if (cur === prev) { if (++stable >= 2) break; } else stable = 0;
    prev = cur;
  }
  window.scrollTo(0, 0);
  await sleep(400);
}

// ─── Check we're on the offers page ──────────────────────────────────────────

function isOffersPage() {
  return window.location.href.includes('merchantoffers') ||
         window.location.href.includes('products-offers') ||
         !!document.querySelector('div.merchant-offer, button[id$="-oneclick"]');
}

// ─── Main enrollment loop ─────────────────────────────────────────────────────

async function enrollAll(onProgress) {
  onProgress({ status: 'waiting', message: 'Waiting for Angular to render offer cards...' });

  const ready = await waitForCards(8000);
  if (!ready) {
    onProgress({ status: 'none_found', added: 0, total: 0 });
    return { added: 0, total: 0 };
  }

  onProgress({ status: 'scrolling_to_load', message: 'Scrolling to load all offers...' });
  await scrollAll();

  // Re-query after scroll — more cards may have loaded
  const buttons = findEnrollButtons();
  const total = buttons.length;

  if (total === 0) {
    onProgress({ status: 'none_found', added: 0, total: 0 });
    return { added: 0, total: 0 };
  }

  onProgress({ status: 'starting', added: 0, total });

  let added = 0;

  for (let i = 0; i < buttons.length; i++) {
    const btn = buttons[i];

    if (!document.contains(btn) || btn.disabled) {
      log(`Button ${i + 1} stale, skipping`);
      continue;
    }

    btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await sleep(350);

    log(`Enrolling ${i + 1}/${total} — id: ${btn.id}`);

    // Fire the full Angular event chain that Citi expects
    btn.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true, cancelable: true }));
    await sleep(60);
    btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    await sleep(60);
    btn.click();
    await sleep(60);
    btn.dispatchEvent(new MouseEvent('mouseup',  { bubbles: true, cancelable: true }));
    btn.dispatchEvent(new MouseEvent('click',    { bubbles: true, cancelable: true }));

    added++;
    onProgress({ status: 'progress', added, total });

    // Give the API call time to complete before moving on
    await sleep(1000);
  }

  onProgress({ status: 'done', added, total });
  return { added, total };
}

// ─── Chrome message listener ──────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'detect') {
    waitForCards(3000).then(ready => {
      if (!ready || !isOffersPage()) { sendResponse({ detected: false }); return; }
      sendResponse({ detected: true, bankName: 'Citi', offersAvailable: findEnrollButtons().length });
    });
    return true;
  }

  if (msg.action === 'addAll') {
    enrollAll(p => chrome.runtime.sendMessage({ type: 'progress', ...p }))
      .then(r => sendResponse(r))
      .catch(e => sendResponse({ error: e.message }));
    return true;
  }

  if (msg.action === 'count') {
    sendResponse({ count: findEnrollButtons().length });
  }
});

// ─── Auto badge on load ───────────────────────────────────────────────────────

window.addEventListener('load', () => {
  waitForCards(6000).then(ready => {
    if (!ready) return;
    const n = findEnrollButtons().length;
    if (n > 0) chrome.runtime.sendMessage({ type: 'pageLoaded', bankName: 'Citi', count: n });
  });
});
