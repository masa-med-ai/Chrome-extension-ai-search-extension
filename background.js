// === AI Web Search Context Menu - Background Script ===
// 初期の動作していた方式に戻し、DOM調査で判明した正しいセレクタを適用

const AI_SERVICES = {
  chatgpt: {
    id: 'ai-search-chatgpt',
    title: 'ChatGPT',
    urlPattern: 'https://chatgpt.com/?q={query}'
  },
  claude: {
    id: 'ai-search-claude',
    title: 'Claude',
    urlPattern: 'https://claude.ai/new?q={query}'
  },
  gemini: {
    id: 'ai-search-gemini',
    title: 'Gemini',
    urlPattern: 'https://gemini.google.com/app'
  },
  grok: {
    id: 'ai-search-grok',
    title: 'Grok',
    urlPattern: 'https://grok.com/?q={query}'
  }
};

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'ai-search-parent',
    title: 'Search AI with "%s"',
    contexts: ['selection']
  });

  Object.values(AI_SERVICES).forEach(service => {
    chrome.contextMenus.create({
      id: service.id,
      parentId: 'ai-search-parent',
      title: service.title,
      contexts: ['selection']
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!info.selectionText) return;

  const selectedText = info.selectionText;
  let targetService = null;

  for (const key in AI_SERVICES) {
    if (AI_SERVICES[key].id === info.menuItemId) {
      targetService = key;
      break;
    }
  }

  if (targetService) {
    chrome.storage.sync.get({
      promptTemplate: "{text}"
    }, (items) => {
      const finalPrompt = items.promptTemplate.replace('{text}', selectedText);
      const encodedQuery = encodeURIComponent(finalPrompt);
      let url = AI_SERVICES[targetService].urlPattern.replace('{query}', encodedQuery);

      chrome.tabs.create({ url: url }, (newTab) => {
        chrome.tabs.onUpdated.addListener(function listener(tabId, changeInfo) {
          if (tabId === newTab.id && changeInfo.status === 'complete') {
            chrome.tabs.onUpdated.removeListener(listener);
            injectScript(tabId, targetService, finalPrompt);
          }
        });
      });
    });
  }
});

function injectScript(tabId, service, rawQuery) {
  let funcToInject;

  switch (service) {
    case 'chatgpt':
      funcToInject = autoSelectChatGPT;
      break;
    case 'claude':
      funcToInject = autoSelectClaude;
      break;
    case 'gemini':
      funcToInject = autoSelectGemini;
      break;
    case 'grok':
      funcToInject = autoSelectGrok;
      break;
  }

  if (funcToInject) {
    setTimeout(() => {
      chrome.scripting.executeScript({
        target: { tabId: tabId },
        func: funcToInject,
        args: [rawQuery]
      }).catch(err => console.error("Script injection error:", err));
    }, 2000);
  }
}

// ============================================
// 各サービスのDOM操作（ページ上で実行される）
// ============================================

function autoSelectChatGPT(query) {
  // ChatGPTは ?q= で入力済み。送信ボタンを探してクリック
  const interval = setInterval(() => {
    const submitBtn = document.querySelector('button[data-testid="send-button"]');
    if (submitBtn && !submitBtn.disabled) {
      submitBtn.click();
      clearInterval(interval);
    }
  }, 500);
  setTimeout(() => clearInterval(interval), 5000);
}

function autoSelectClaude(query) {
  // Claudeは ?q= で入力済み。送信ボタンを探してクリック
  // aria-labelがロケール依存なので複数のセレクタを試す
  const interval = setInterval(() => {
    const submitBtn =
      document.querySelector('button[aria-label="Send Message"]') ||
      document.querySelector('button[aria-label="メッセージを送信"]') ||
      document.querySelector('button[aria-label="送信"]') ||
      document.querySelector('fieldset button[type="button"]');
    if (submitBtn && !submitBtn.disabled) {
      submitBtn.click();
      clearInterval(interval);
    }
  }, 500);
  setTimeout(() => clearInterval(interval), 8000);
}

function autoSelectGemini(query) {
  // GeminiはURLパラメータが使えないため、DOMに直接入力する
  // DOM調査で判明したセレクタを使用
  const interval = setInterval(() => {
    // 入力エリア: div.ql-editor.textarea（role=textbox）
    const inputArea =
      document.querySelector('div.ql-editor.textarea') ||
      document.querySelector('div.ql-editor[contenteditable="true"]') ||
      document.querySelector('div[role="textbox"][contenteditable="true"]');

    if (inputArea) {
      clearInterval(interval);

      // 初期バージョンと同じ方式: innerHTMLで入力 + inputイベント発火
      inputArea.innerHTML = `<p>${query}</p>`;
      inputArea.dispatchEvent(new Event('input', { bubbles: true }));

      // 送信ボタン: button.send-button（DOM調査で判明したクラスベースセレクタ）
      let attempt = 0;
      const clickInterval = setInterval(() => {
        const submitBtn =
          document.querySelector('button.send-button') ||
          document.querySelector('button[aria-label="プロンプトを送信"]') ||
          document.querySelector('button[aria-label="Send prompt"]');
        if (submitBtn && !submitBtn.disabled) {
          submitBtn.click();
          clearInterval(clickInterval);
        }
        attempt++;
        if (attempt > 20) clearInterval(clickInterval);
      }, 500);
    }
  }, 500);
  setTimeout(() => clearInterval(interval), 8000);
}

function autoSelectGrok(query) {
  // Grokは ?q= で入力済み。送信ボタンを探してクリック
  const interval = setInterval(() => {
    const submitBtn =
      document.querySelector('form button[type="submit"]') ||
      document.querySelector('button[aria-label="Grok something"]');

    // formの中のbuttonをフォールバックで探す
    if (!submitBtn) {
      const formBtn = document.querySelector('form button:not([disabled])');
      if (formBtn) {
        formBtn.click();
        clearInterval(interval);
        return;
      }
    }

    if (submitBtn && !submitBtn.disabled) {
      submitBtn.click();
      clearInterval(interval);
    }
  }, 500);
  setTimeout(() => clearInterval(interval), 5000);
}
