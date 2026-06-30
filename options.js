// デフォルトのプロンプト（プレースホルダーのみ）
const DEFAULT_PROMPT = "{text}";

// DOMが読み込まれたら設定を復元する
document.addEventListener('DOMContentLoaded', restoreOptions);

// 保存ボタンのクリックイベント
document.getElementById('saveBtn').addEventListener('click', saveOptions);

// テンプレートボタンのクリックイベント
document.querySelectorAll('.preset-btn').forEach(button => {
    button.addEventListener('click', (e) => {
        // ボタンのdata-preset属性からテンプレートを取得
        // HTML属性内では\nがただの文字になっているため改行コードに変換する
        const presetPrompt = e.target.getAttribute('data-preset').replace(/\\n/g, '\n');
        document.getElementById('promptTemplate').value = presetPrompt;
    });
});

// 設定をChromeのstorageに保存する
function saveOptions() {
    const template = document.getElementById('promptTemplate').value;

    chrome.storage.sync.set({
        promptTemplate: template
    }, () => {
        // 保存成功時のメッセージ表示
        const status = document.getElementById('status');
        status.style.opacity = '1';
        setTimeout(() => {
            status.style.opacity = '0';
        }, 2000);
    });
}

// Chromeのstorageから設定を読み込んでUIに反映する
function restoreOptions() {
    chrome.storage.sync.get({
        promptTemplate: DEFAULT_PROMPT // 保存データがない場合のデフォルト値
    }, (items) => {
        document.getElementById('promptTemplate').value = items.promptTemplate;
    });
}
