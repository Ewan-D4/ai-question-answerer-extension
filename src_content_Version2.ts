// Content Script - Runs on SparkX Maths and Century.com

interface AIMessage {
  action: string;
  apiKey?: string;
  autoNext?: boolean;
  autoSubmit?: boolean;
  delayMs?: number;
}

let isRunning = false;
let isPaused = false;
let apiKey: string = '';
let autoNext = true;
let autoSubmit = true;
let delayMs = 2000;

// Listen for messages from popup
chrome.runtime.onMessage.addListener((msg: AIMessage, sender, sendResponse) => {
  if (msg.action === 'startAI') {
    isRunning = true;
    isPaused = false;
    apiKey = msg.apiKey!;
    autoNext = msg.autoNext ?? true;
    autoSubmit = msg.autoSubmit ?? true;
    delayMs = msg.delayMs ?? 2000;
    log('🚀 Content script activated', 'success');
    startAnsweringQuestions();
  } else if (msg.action === 'pauseAI') {
    isPaused = true;
    log('⏸️ Paused', 'warning');
  } else if (msg.action === 'stopAI') {
    isRunning = false;
    isPaused = false;
    log('⛔ Stopped', 'info');
  }
});

function log(message: string, level: string = 'info') {
  chrome.runtime.sendMessage({
    type: 'log',
    message,
    level
  }).catch(() => {});
  console.log(`[AI Answerer] ${message}`);
}

async function startAnsweringQuestions() {
  let questionCount = 0;
  
  while (isRunning) {
    if (isPaused) {
      await sleep(1000);
      continue;
    }
    
    try {
      const question = extractQuestion();
      
      if (question && question.length > 5) {
        questionCount++;
        log(`📝 Question ${questionCount}: ${question.substring(0, 50)}...`, 'info');
        
        const answer = await getAIAnswer(question);
        
        if (answer) {
          log(`✅ Answer received: ${answer.substring(0, 40)}...`, 'success');
          fillAnswer(answer);
          
          if (autoSubmit) {
            const submitBtn = findSubmitButton();
            if (submitBtn) {
              submitBtn.click();
              log('✓ Submitted answer', 'success');
            }
          }
          
          await sleep(delayMs);
          
          if (autoNext) {
            const nextBtn = findNextButton();
            if (nextBtn) {
              nextBtn.click();
              log('→ Clicked next button', 'success');
              await sleep(1000);
            }
          }
        } else {
          log('⚠️ No answer received from AI', 'warning');
        }
      }
      
      await sleep(500);
    } catch (error) {
      log(`❌ Error: ${error}`, 'error');
      await sleep(2000);
    }
  }
}

function extractQuestion(): string {
  // SparkX Maths
  let questionEl = document.querySelector('[data-testid="question-text"]');
  if (questionEl) return questionEl.textContent?.trim() || '';
  
  questionEl = document.querySelector('.question-text');
  if (questionEl) return questionEl.textContent?.trim() || '';
  
  // Century.com
  questionEl = document.querySelector('.question-text, .question-content, [class*="question"]');
  if (questionEl) return questionEl.textContent?.trim() || '';
  
  // Generic fallback
  const headings = document.querySelectorAll('h1, h2, h3, .question, .prompt');
  for (let el of headings) {
    const text = el.textContent?.trim();
    if (text && text.length > 10 && text.length < 500) {
      return text;
    }
  }
  
  return '';
}

function findSubmitButton(): HTMLElement | null {
  const buttons = Array.from(document.querySelectorAll('button')).filter(btn => {
    const text = btn.textContent?.toLowerCase() || '';
    return text.includes('submit') || text.includes('check') || text.includes('enter');
  });
  return buttons[0] || null;
}

function findNextButton(): HTMLElement | null {
  const buttons = Array.from(document.querySelectorAll('button')).filter(btn => {
    const text = btn.textContent?.toLowerCase() || '';
    return text.includes('next') || text.includes('continue') || text.includes('forward');
  });
  return buttons[0] || null;
}

function fillAnswer(answer: string) {
  // Try multiple input methods
  const inputs = document.querySelectorAll('input[type="text"], textarea, [contenteditable="true"]');
  
  for (let input of inputs) {
    if ((input as any).offsetHeight > 0) { // Visible element
      (input as any).value = answer;
      (input as any).textContent = answer;
      (input as any).dispatchEvent(new Event('input', { bubbles: true }));
      (input as any).dispatchEvent(new Event('change', { bubbles: true }));
      (input as any).dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
      return;
    }
  }
  
  log('⚠️ Could not find input field', 'warning');
}

async function getAIAnswer(question: string): Promise<string> {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({
      action: 'getAnswer',
      question,
      apiKey
    }, (response) => {
      if (response && response.answer) {
        resolve(response.answer);
      } else {
        resolve('');
      }
    });
  });
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

log('✅ Content script loaded on ' + window.location.hostname, 'success');