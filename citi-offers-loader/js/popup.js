// Citi Offers Auto-Enroll - Popup

let isRunning = false;
let currentTab = null;

function ts() {
  return new Date().toLocaleTimeString('en-US', { hour12: false });
}

function addLog(msg, type = '') {
  const log = document.getElementById('log');
  const line = document.createElement('div');
  line.className = 'log-line';
  line.innerHTML = `<span class="log-time">${ts()}</span><span class="log-msg ${type}">${msg}</span>`;
  log.appendChild(line);
  log.scrollTop = log.scrollHeight;
}

function setStatus(val, sub, cls = '') {
  document.getElementById('statusValue').className = 'status-value ' + cls;
  document.getElementById('statusValue').textContent = val;
  document.getElementById('statusSub').textContent = sub;
}

function setProgress(added, total) {
  const wrap = document.getElementById('progressWrap');
  wrap.classList.add('show');
  const pct = total > 0 ? Math.round((added / total) * 100) : 0;
  document.getElementById('progressFill').style.width = pct + '%';
  document.getElementById('progressLabel').textContent = added >= total ? 'Complete!' : 'Enrolling offers…';
  document.getElementById('progressCount').textContent = `${added} / ${total}`;
}

function setRunning(on) {
  isRunning = on;
  const btn = document.getElementById('enrollBtn');
  if (on) {
    btn.textContent = '⏳ Running…';
    btn.classList.add('running');
    btn.disabled = true;
  } else {
    btn.textContent = '⚡ Enroll In All Offers';
    btn.classList.remove('running');
    btn.disabled = false;
  }
}

// Progress messages from content script
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type !== 'progress') return;

  if (msg.status === 'scrolling_to_load') {
    addLog('Scrolling to load all offer cards…', 'info');
  }

  if (msg.status === 'starting') {
    addLog(`Found ${msg.total} offers to enroll — starting…`, 'info');
    setProgress(0, msg.total);
    setStatus(`0 / ${msg.total}`, 'Enrolling…', 'amber');
  }

  if (msg.status === 'progress') {
    addLog(`✓ Enrolled offer ${msg.added} of ${msg.total}`, 'ok');
    setProgress(msg.added, msg.total);
    setStatus(`${msg.added} / ${msg.total}`, 'Enrolling…', 'amber');
  }

  if (msg.status === 'none_found') {
    addLog('No unenrolled offers found on this page.', 'warn');
    setStatus('All Clear', 'All offers already enrolled!', 'green');
    setRunning(false);
  }

  if (msg.status === 'done') {
    const skippedNote = msg.skipped ? ` (${msg.skipped} skipped/already enrolled)` : '';
    addLog(`🎉 Done! Enrolled in ${msg.added} offers${skippedNote}`, 'ok');
    setStatus(`${msg.added} Enrolled`, `of ${msg.total} offers${skippedNote}`, 'green');
    setRunning(false);
  }
});

async function init() {
  document.getElementById('initTime').textContent = ts();

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTab = tab;
    const url = tab.url || '';

    const isCitiDomain = url.includes('citi.com');
    if (!isCitiDomain) {
      setStatus('Not on Citi', 'Open online.citi.com first', 'gray');
      document.getElementById('navHint').style.display = 'block';
      addLog('Navigate to the Citi merchant offers page first', 'warn');
      return;
    }

    // Ping content script
    chrome.tabs.sendMessage(tab.id, { action: 'detect' }, (response) => {
      if (chrome.runtime.lastError) {
        addLog('Page still loading — refresh and try again', 'warn');
        setStatus('Not Ready', 'Refresh the Citi page first', 'gray');
        document.getElementById('navHint').style.display = 'block';
        return;
      }

      if (!response) {
        addLog('No response from page — try refreshing', 'warn');
        setStatus('No Response', 'Refresh the page', 'gray');
        document.getElementById('navHint').style.display = 'block';
        return;
      }

      if (!response.detected) {
        setStatus('Wrong Page', 'Go to Merchant Offers section', 'gray');
        document.getElementById('navHint').style.display = 'block';
        addLog('Not on the merchant offers page — see instructions below', 'warn');
        return;
      }

      const count = response.offersAvailable;
      if (count === 0) {
        setStatus('All Done!', 'No unenrolled offers found', 'green');
        addLog('All visible offers appear to already be enrolled ✓', 'ok');
      } else {
        setStatus(`${count} Available`, 'Ready to enroll all', '');
        addLog(`Detected ${count} unenrolled offers on Citi — ready to go`);
      }

      document.getElementById('enrollBtn').disabled = false;
    });

  } catch (err) {
    addLog('Error: ' + err.message, 'warn');
    setStatus('Error', 'Something went wrong', 'gray');
  }
}

document.getElementById('enrollBtn').addEventListener('click', () => {
  if (!currentTab || isRunning) return;
  setRunning(true);
  addLog('Starting enrollment process…', 'info');
  chrome.tabs.sendMessage(currentTab.id, { action: 'addAll' }, (response) => {
    if (chrome.runtime.lastError) {
      addLog('Error: ' + chrome.runtime.lastError.message, 'warn');
      setRunning(false);
    }
  });
});

init();
