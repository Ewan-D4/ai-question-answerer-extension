// Background Service Worker - AI API Handler

interface AIRequest {
  action: string;
  question?: string;
  apiKey?: string;
}

let requestCountToday = 0;
const MAX_REQUESTS = 500;

// Initialize request count
chrome.storage.local.get(['requestCount', 'lastRequestDate'], (result) => {
  const today = new Date().toDateString();
  if (result.lastRequestDate === today) {
    requestCountToday = result.requestCount || 0;
  } else {
    requestCountToday = 0;
    chrome.storage.local.set({ lastRequestDate: today });
  }
});

chrome.runtime.onMessage.addListener((msg: AIRequest, sender, sendResponse) => {
  if (msg.action === 'getAnswer') {
    if (requestCountToday >= MAX_REQUESTS) {
      sendResponse({ answer: '❌ Daily limit reached' });
      return true;
    }
    
    getAIAnswer(msg.question!, msg.apiKey!)
      .then(answer => {
        requestCountToday++;
        chrome.storage.local.set({ requestCount: requestCountToday });
        
        // Notify popup of updated count
        chrome.runtime.sendMessage({
          type: 'updateRequestCount',
          count: requestCountToday
        }).catch(() => {});
        
        sendResponse({ answer });
      })
      .catch(err => {
        console.error('AI Error:', err);
        sendResponse({ answer: '' });
      });
    
    return true; // Keep the channel open for async response
  }
});

async function getAIAnswer(question: string, apiKey: string): Promise<string> {
  try {
    // Use Gemini 2.0 Flash (faster and more capable)
    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + apiKey,
      {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Goog-Request-Params': 'model=models/gemini-2.0-flash'
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `You are a homework helper AI. Answer this question VERY CONCISELY and accurately. Provide ONLY the answer without any explanation or working out.\n\nQuestion: ${question}\n\nAnswer:`
            }]
          }],
          generationConfig: {
            temperature: 0.1,  // Low temperature for consistent answers
            topK: 5,
            topP: 0.8,
            maxOutputTokens: 100
          }
        })
      }
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'API error');
    }

    const data = await response.json();
    
    if (data.candidates && data.candidates[0]?.content?.parts[0]?.text) {
      return data.candidates[0].content.parts[0].text.trim();
    }
    
    return '';
  } catch (error) {
    console.error('API Error:', error);
    throw error;
  }
}

// Periodic cleanup
setInterval(() => {
  const today = new Date().toDateString();
  chrome.storage.local.get('lastRequestDate', (result) => {
    if (result.lastRequestDate !== today) {
      requestCountToday = 0;
      chrome.storage.local.set({ 
        lastRequestDate: today,
        requestCount: 0
      });
    }
  });
}, 60000); // Check every minute