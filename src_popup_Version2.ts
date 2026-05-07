// Popup UI Controller

const apiKeyInput = document.getElementById('apiKey') as HTMLInputElement;
const saveKeyBtn = document.getElementById('saveKey');
const statusEl = document.getElementById('status');
const requestCountEl = document.getElementById('requestCount');
const logEl = document.getElementById('log');
const toggleKeyBtn = document.getElementById('toggleKey');
const clearLogBtn = document.getElementById('clearLog');

let isRunning = false;
let currentTab: number | null = null;

// Toggle password visibility
toggleKeyBtn?.addEventListener('click', () => {
  const isPassword = apiKeyInput.type === 'password';
  apiKeyInput.type = isPassword ? 'text' : 'password';
  toggleKeyBtn.textContent = isPassword ? '🙈' : '👁️';
});

// Add log entry with styling
function addLog(message: string, type: 'info' | 'success' | 'error' | 'warning' = 'info') {
  if (!logEl) return;
  
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  const timestamp = new Date().toLocaleTimeString();
  entry.textContent = `[${timestamp}] ${message}`;
  logEl.appendChild(entry);
  logEl.scrollTop = logEl.scrollHeight;
  
  // Keep only last 50 entries
  while (logEl.children.length > 50) {
    logEl.removeChild(logEl.firstChild!);
  }
}

clearLogBtn?.addEventListener('click', () => {
  if (logEl) logEl.innerHTML = '';
});

// Save API key
saveKeyBtn?.addEventListener('click', () => {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) {
    alert('Please paste your API key');
    addLog('❌ API key is empty', 'error');
    return;
  }
  
  if (apiKey.length < 20) {
    alert('API key seems too short. Please check it.');
    addLog('❌ API key too short', 'error');
    return;
  }
  
  chrome.storage.local.set({ geminiApiKey: apiKey }, () => {
    addLog('✅ API key saved successfully', 'success');
    apiKeyInput.placeholder = 'API key saved: ' + apiKey.substring(0, 5) + '...';
  });
});

// Load saved API key and count
chrome.storage.local.get(['geminiApiKey', 'requestCount'], (result) => {
  if (result.geminiApiKey) {
    apiKeyInput.value = result.geminiApiKey;
    apiKeyInput.placeholder = 'API key loaded';
    addLog('✅ API key loaded from storage', 'success');
  } else {
    addLog('⚠️ No API key saved. Please add one.', 'warning');
  }
  
  if (result.requestCount) {
    requestCountEl!.textContent = `Requests today: ${result.requestCount}/500`;
  }
});

// Get current tab
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  currentTab = tabs[0].id;
});

// Start button
document.getElementById('startBtn')?.addEventListener('click', () => {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) {
    alert('Please save your API key first');
    addLog('❌ Cannot start: no API key', 'error');
    return;
  }
  
  isRunning = true;
  statusEl!.textContent = 'Status: Running 🚀';
  addLog('🚀 AI Assistant started', 'success');
  
  document.getElementById('startBtn')!.disabled = true;
  document.getElementById('pauseBtn')!.disabled = false;
  document.getElementById('stopBtn')!.disabled = false;
  
  if (currentTab) {
    chrome.tabs.sendMessage(currentTab, {
      action: 'startAI',
      apiKey: apiKey,
      autoNext: (document.getElementById('autoNext') as HTMLInputElement).checked,
      autoSubmit: (document.getElementById('autoSubmit') as HTMLInputElement).checked,
      delayMs: parseInt((document.getElementById('delayMs') as HTMLInputElement).value)
    }).catch(err => {
      addLog('⚠️ Make sure you are on SparkX Maths or Century.com', 'warning');
    });
  }
});

// Pause button
document.getElementById('pauseBtn')?.addEventListener('click', () => {
  statusEl!.textContent = 'Status: Paused ⏸️';
  addLog('⏸️ AI Assistant paused', 'warning');
  
  if (currentTab) {
    chrome.tabs.sendMessage(currentTab, { action: 'pauseAI' }).catch(() => {});
  }
});

// Stop button
document.getElementById('stopBtn')?.addEventListener('click', () => {
  isRunning = false;
  statusEl!.textContent = 'Status: Stopped ⛔';
  addLog('⛔ AI Assistant stopped', 'info');
  
  document.getElementById('startBtn')!.disabled = false;
  document.getElementById('pauseBtn')!.disabled = true;
  document.getElementById('stopBtn')!.disabled = true;
  
  if (currentTab) {
    chrome.tabs.sendMessage(currentTab, { action: 'stopAI' }).catch(() => {});
  }
});

// Listen for messages from content script
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'log') {
    addLog(msg.message, msg.level || 'info');
  } else if (msg.type === 'status') {
    statusEl!.textContent = `Status: ${msg.status}`;
  } else if (msg.type === 'updateRequestCount') {
    requestCountEl!.textContent = `Requests today: ${msg.count}/500`;
  }
});

// Initial message
addLog('🏋️ AI Question Answerer Ready', 'success');
addLog('Get your free API key at aistudio.google.com', 'info');