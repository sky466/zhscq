// 账号与姓名生成器 — 全部逻辑在本地运行，不上传任何数据
// 词库与页面同源部署，使用相对路径加载（不要再改回 GitHub Raw 远程地址）
const CHINESE_WORDS_URL = 'chinese-words.json';
const ENGLISH_WORDS_URL = 'english-words.json';
const FEMALE_NAME_URL = 'Female-name.json';
const MALE_NAME_URL = 'Male-name.json';
const FAMILY_NAME_URL = 'family-name.json';

const DEFAULT_CHINESE_WORDS = ["王者", "荣耀", "英雄", "联盟", "和平", "精英", "无畏", "契约"];
const DEFAULT_ENGLISH_WORDS = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf"];

const DEFAULT_FAMILY_NAMES = ['赵', '钱', '孙', '李', '周', '吴', '郑', '王', '张', '陈', '刘', '杨'];
const DEFAULT_MALE_NAMES = ['伟', '强', '磊', '军', '勇', '杰', '涛', '明', '博', '宇', '豪', '轩'];
const DEFAULT_FEMALE_NAMES = ['芳', '秀', '娜', '静', '丽', '敏', '艳', '萍', '婷', '雪', '梅', '琳'];
const PLACEHOLDER_TEXT = '生成结果将显示在此处';
const MAX_BATCH = 50;

let history = [], favorites = [], chineseWords = [], englishWords = [], femaleNames = [], maleNames = [], familyNames = [];
let currentResults = [];

const recentlyUsed = {};
const RECENT_LIST_SIZE = 5;

const $ = id => document.getElementById(id);
const dom = {
    generateBtn: $('generate-btn'), favoriteBtn: $('favorite-btn'), copyBtn: $('copy-btn'), exportBtn: $('export-btn'),
    resultDisplay: $('result-display'), historyList: $('history-list'),
    favoritesList: $('favorites-list'), clearHistoryBtn: $('clear-history'), clearFavoritesBtn: $('clear-favorites'),
    exportHistoryBtn: $('export-history'), exportFavoritesBtn: $('export-favorites'),
    notification: $('notification'), notificationText: $('notification-text'),

    // Account options
    chineseCheckbox: $('chinese'), englishCheckbox: $('english'),
    numbersCheckbox: $('numbers'), doubleCheckbox: $('account-double'),
    separatorSelect: $('account-separator'), caseSelect: $('account-case'), digitsSelect: $('account-digits'),
    batchCountInput: $('batch-count'), batchGenerateBtn: $('batch-generate'),
    accountBatchContainer: $('account-batch-container'),

    // Name options
    nameMaleCheckbox: $('name-male'), nameFemaleCheckbox: $('name-female'),
    nameSingleCheckbox: $('name-single'), nameDoubleCheckbox: $('name-double'),
    customFamilyNameInput: $('custom-family-name'),
    nameBatchCountInput: $('name-batch-count'),
    nameBatchGenerateBtn: $('name-batch-generate'),
    nameBatchContainer: $('name-batch-container'),

    // Containers
    accountOptions: $('account-options'), nameOptions: $('name-options'),
    generationTypeRadios: document.querySelectorAll('input[name="generation-type"]')
};

let notificationTimer = null;

async function init() {
    await loadWordLibraries();
    loadLocalData();
    updateUI();
    setupEventListeners();
}

function currentMode() {
    return document.querySelector('input[name="generation-type"]:checked').value;
}

function updateUI() {
    const mode = currentMode();
    dom.accountBatchContainer.style.display = (mode === 'account') ? 'block' : 'none';
    dom.nameBatchContainer.style.display = (mode === 'name') ? 'block' : 'none';
    updateFavoriteUI();
    loadHistory();
    loadFavorites();
}

function loadLocalData() {
    try {
        history = JSON.parse(localStorage.getItem('zhscq_history') || '[]');
        favorites = JSON.parse(localStorage.getItem('zhscq_favorites') || '[]');
        if (!Array.isArray(history)) history = [];
        if (!Array.isArray(favorites)) favorites = [];
    } catch (e) {
        history = [];
        favorites = [];
    }
}

function saveLocalData() {
    try {
        localStorage.setItem('zhscq_history', JSON.stringify(history));
        localStorage.setItem('zhscq_favorites', JSON.stringify(favorites));
    } catch (e) {
        console.error('保存本地数据失败:', e);
    }
}

function setupEventListeners() {
    dom.generateBtn.addEventListener('click', handleGenerate);
    dom.batchGenerateBtn.addEventListener('click', () => batchGenerate('account'));
    dom.nameBatchGenerateBtn.addEventListener('click', () => batchGenerate('name'));
    dom.copyBtn.addEventListener('click', () => copyToClipboard(currentResults.join('\n')));
    dom.favoriteBtn.addEventListener('click', toggleFavoriteCurrent);
    dom.exportBtn.addEventListener('click', () => downloadTxt(currentResults, currentMode() === 'account' ? 'accounts.txt' : 'names.txt'));
    dom.clearHistoryBtn.addEventListener('click', () => clearList('history'));
    dom.clearFavoritesBtn.addEventListener('click', () => clearList('favorites'));
    dom.exportHistoryBtn.addEventListener('click', () => downloadTxt(history, 'history.txt'));
    dom.exportFavoritesBtn.addEventListener('click', () => downloadTxt(favorites, 'favorites.txt'));
    document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', (e) => {
        document.querySelector('.tab.active').classList.remove('active');
        document.querySelector('.tab-content.active').classList.remove('active');
        e.currentTarget.classList.add('active');
        document.getElementById(`${e.currentTarget.dataset.tab}-content`).classList.add('active');
    }));
    dom.generationTypeRadios.forEach(radio => radio.addEventListener('change', toggleGeneratorMode));
}

function toggleGeneratorMode(event) {
    const mode = event.target.value;
    dom.accountOptions.style.display = (mode === 'account') ? 'block' : 'none';
    dom.nameOptions.style.display = (mode === 'name') ? 'block' : 'none';
    setResults([]);
    updateUI();
}

function setResults(items) {
    currentResults = items;
    dom.resultDisplay.textContent = items.length ? items.join('\n') : PLACEHOLDER_TEXT;
    updateFavoriteUI();
}

function handleGenerate() {
    const mode = currentMode();
    const item = (mode === 'account') ? generateRandomAccountString() : generateRandomNameString();
    if (item === null) return; // 校验失败，生成函数已弹出错误提示
    setResults([item]);
    addToHistory([item]);
    showNotification(mode === 'account' ? '账号已生成' : '姓名已生成');
}

async function fetchWordLibrary(url) {
    try {
        const r = await fetch(url);
        if (!r.ok) { console.error(`Failed to fetch ${url}, status: ${r.status}`); return null; }
        const data = await r.json();
        return Array.isArray(data) && data.length ? data : null;
    } catch (e) {
        console.error(`Error fetching or parsing ${url}:`, e);
        return null;
    }
}

async function loadWordLibraries() {
    [chineseWords, englishWords, femaleNames, maleNames, familyNames] = await Promise.all([
        fetchWordLibrary(CHINESE_WORDS_URL).then(data => data || DEFAULT_CHINESE_WORDS),
        fetchWordLibrary(ENGLISH_WORDS_URL).then(data => data || DEFAULT_ENGLISH_WORDS),
        fetchWordLibrary(FEMALE_NAME_URL).then(data => data || DEFAULT_FEMALE_NAMES),
        fetchWordLibrary(MALE_NAME_URL).then(data => data || DEFAULT_MALE_NAMES),
        fetchWordLibrary(FAMILY_NAME_URL).then(data => data || DEFAULT_FAMILY_NAMES)
    ]);
}

function getUniqueRandomWord(wordList, type) {
    if (!wordList || wordList.length === 0) return '';
    if (!recentlyUsed[type]) recentlyUsed[type] = [];

    let word;
    let attempts = 0;
    const maxAttempts = 10;

    do {
        word = wordList[Math.floor(Math.random() * wordList.length)];
        attempts++;
    } while (recentlyUsed[type].includes(word) && attempts < maxAttempts && wordList.length > RECENT_LIST_SIZE);

    recentlyUsed[type].unshift(word);
    if (recentlyUsed[type].length > RECENT_LIST_SIZE) recentlyUsed[type].pop();
    return word;
}

// 用 DOM API 渲染，文本一律走 textContent，避免词库内容破坏页面结构
function renderList(listEl, accounts, type) {
    listEl.textContent = '';
    if (accounts.length === 0) {
        const li = document.createElement('li');
        li.className = 'history-item';
        const span = document.createElement('span');
        span.textContent = `暂无${type}`;
        li.appendChild(span);
        listEl.appendChild(li);
        return;
    }
    accounts.forEach(item => {
        const isFavorite = favorites.includes(item);
        const li = document.createElement('li');
        li.className = 'history-item';

        const span = document.createElement('span');
        span.textContent = item;
        li.appendChild(span);

        const actions = document.createElement('div');
        actions.className = 'history-actions';

        const favBtn = document.createElement('button');
        favBtn.className = 'icon-btn favorite';
        favBtn.setAttribute('aria-label', isFavorite ? '取消收藏' : '收藏');
        const favIcon = document.createElement('i');
        favIcon.className = `${isFavorite ? 'fas' : 'far'} fa-heart`;
        favBtn.appendChild(favIcon);
        favBtn.addEventListener('click', () => toggleFavorite(item));

        const copyBtn = document.createElement('button');
        copyBtn.className = 'icon-btn copy';
        copyBtn.setAttribute('aria-label', '复制');
        const copyIcon = document.createElement('i');
        copyIcon.className = 'fas fa-copy';
        copyBtn.appendChild(copyIcon);
        copyBtn.addEventListener('click', () => copyToClipboard(item));

        actions.appendChild(favBtn);
        actions.appendChild(copyBtn);
        li.appendChild(actions);
        listEl.appendChild(li);
    });
}
function loadHistory() { renderList(dom.historyList, history, '历史记录'); }
function loadFavorites() { renderList(dom.favoritesList, favorites, '收藏'); }

function applyCase(word) {
    if (!word) return word;
    return dom.caseSelect.value === 'capital'
        ? word.charAt(0).toUpperCase() + word.slice(1)
        : word.toLowerCase();
}

function randomDigits(length) {
    let out = String(Math.floor(Math.random() * 9) + 1);
    for (let i = 1; i < length; i++) out += Math.floor(Math.random() * 10);
    return out;
}

// 校验失败时返回 null 并弹出提示，调用方不得再显示“已生成”
function generateRandomAccountString() {
    if (!dom.chineseCheckbox.checked && !dom.englishCheckbox.checked && !dom.numbersCheckbox.checked) {
        showNotification('请至少选择一种账号类型', 'error');
        return null;
    }
    const sep = dom.separatorSelect.value;
    const parts = [];
    if (dom.chineseCheckbox.checked) {
        parts.push(getUniqueRandomWord(chineseWords, 'chinese'));
        if (dom.doubleCheckbox.checked) parts.push(getUniqueRandomWord(chineseWords, 'chinese'));
    }
    if (dom.englishCheckbox.checked) {
        parts.push(applyCase(getUniqueRandomWord(englishWords, 'english')));
        if (dom.doubleCheckbox.checked) parts.push(applyCase(getUniqueRandomWord(englishWords, 'english')));
    }
    if (dom.numbersCheckbox.checked) parts.push(randomDigits(parseInt(dom.digitsSelect.value, 10) || 3));
    return parts.filter(Boolean).join(sep);
}

function generateRandomNameString() {
    const maleChecked = dom.nameMaleCheckbox.checked;
    const femaleChecked = dom.nameFemaleCheckbox.checked;
    const singleChecked = dom.nameSingleCheckbox.checked;
    const doubleChecked = dom.nameDoubleCheckbox.checked;

    if (!maleChecked && !femaleChecked) {
        showNotification('请至少选择男性或女性', 'error');
        return null;
    }
    if (!singleChecked && !doubleChecked) {
        showNotification('请至少选择单字或双字', 'error');
        return null;
    }

    let nameList, genderType;
    if (maleChecked && !femaleChecked) { nameList = maleNames; genderType = 'male'; }
    else if (!maleChecked && femaleChecked) { nameList = femaleNames; genderType = 'female'; }
    else if (Math.random() < 0.5) { nameList = maleNames; genderType = 'male'; }
    else { nameList = femaleNames; genderType = 'female'; }

    let length;
    if (singleChecked && !doubleChecked) { length = 1; }
    else if (!singleChecked && doubleChecked) { length = 2; }
    else { length = Math.random() < 0.5 ? 1 : 2; }

    const customFamily = dom.customFamilyNameInput.value.trim();
    const familyName = customFamily || getUniqueRandomWord(familyNames, 'family');
    let givenName = '';

    if (length === 1) {
        givenName = getUniqueRandomWord(nameList, genderType);
    } else {
        const name1 = getUniqueRandomWord(nameList, genderType);
        let name2 = getUniqueRandomWord(nameList, genderType);
        let guard = 0;
        while (nameList.length > 1 && name1 === name2 && guard++ < 10) {
            name2 = getUniqueRandomWord(nameList, genderType);
        }
        givenName = name1 + name2;
    }
    return familyName + givenName;
}

function clampBatchCount(input) {
    const n = parseInt(input.value, 10);
    if (isNaN(n) || n < 1) return 1;
    return Math.min(n, MAX_BATCH);
}

// 批量生成内部去重，尽量凑满请求数量
function batchGenerate(mode) {
    const count = clampBatchCount(mode === 'account' ? dom.batchCountInput : dom.nameBatchCountInput);
    const gen = (mode === 'account') ? generateRandomAccountString : generateRandomNameString;
    const seen = new Set();
    const items = [];
    let attempts = 0;
    while (items.length < count && attempts < count * 30) {
        attempts++;
        const item = gen();
        if (item === null) return; // 校验失败，已提示
        if (!seen.has(item)) { seen.add(item); items.push(item); }
    }
    setResults(items);
    addToHistory(items);
    showNotification(`已生成${items.length}个${mode === 'account' ? '账号' : '姓名'}`);
}

function addToHistory(items) {
    const valid = items.filter(item => item && item !== PLACEHOLDER_TEXT);
    if (!valid.length) return;
    history = [...valid, ...history.filter(h => !valid.includes(h))].slice(0, 100);
    saveLocalData();
    loadHistory();
}

function updateFavoriteUI() {
    const hasResults = currentResults.length > 0;
    dom.favoriteBtn.disabled = !hasResults;
    dom.exportBtn.disabled = !hasResults;
    dom.favoriteBtn.textContent = '';
    const icon = document.createElement('i');
    if (!hasResults) {
        icon.className = 'far fa-heart';
        dom.favoriteBtn.appendChild(icon);
        dom.favoriteBtn.appendChild(document.createTextNode('收藏'));
        return;
    }
    const allFav = currentResults.every(item => favorites.includes(item));
    icon.className = `${allFav ? 'fas' : 'far'} fa-heart`;
    dom.favoriteBtn.appendChild(icon);
    dom.favoriteBtn.appendChild(document.createTextNode(
        currentResults.length > 1 ? (allFav ? '已收藏全部' : '收藏全部') : (allFav ? '已收藏' : '收藏')
    ));
}

function toggleFavoriteCurrent() {
    if (!currentResults.length) return;
    const allFav = currentResults.every(item => favorites.includes(item));
    if (allFav) {
        favorites = favorites.filter(f => !currentResults.includes(f));
    } else {
        favorites = [...currentResults.filter(item => !favorites.includes(item)), ...favorites].slice(0, 100);
    }
    saveLocalData();
    loadFavorites();
    loadHistory();
    updateFavoriteUI();
}

function toggleFavorite(text) {
    if (!text || text === PLACEHOLDER_TEXT) return;
    const index = favorites.indexOf(text);
    if (index > -1) favorites.splice(index, 1);
    else favorites = [text, ...favorites].slice(0, 100);
    saveLocalData();
    loadFavorites();
    loadHistory();
    updateFavoriteUI();
}

function copyToClipboard(text) {
    if (!text || text === PLACEHOLDER_TEXT) { showNotification('没有可复制的内容', 'warning'); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showNotification('已复制到剪贴板')).catch(() => fallbackCopy(text));
    } else {
        fallbackCopy(text);
    }
}

function fallbackCopy(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
        document.execCommand('copy');
        showNotification('已复制到剪贴板');
    } catch (e) {
        showNotification('复制失败，请手动复制', 'error');
    }
    document.body.removeChild(textarea);
}

// 一行一个导出为 TXT
function downloadTxt(items, filename) {
    if (!items || !items.length) { showNotification('没有可导出的内容', 'warning'); return; }
    const blob = new Blob([items.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showNotification(`已导出 ${items.length} 条`);
}

function clearList(type) {
    const name = type === 'history' ? '历史记录' : '收藏';
    const list = type === 'history' ? history : favorites;
    if (!list.length) { showNotification(`${name}已经是空的`, 'warning'); return; }
    if (!window.confirm(`确定要清空${name}吗？此操作不可恢复。`)) return;
    if (type === 'history') history = []; else favorites = [];
    saveLocalData();
    if (type === 'history') loadHistory(); else loadFavorites();
    updateFavoriteUI();
    showNotification(`${name}已清空`);
}

function showNotification(message, type = 'success') {
    dom.notificationText.textContent = message;
    dom.notification.className = 'notification';
    dom.notification.classList.add(type, 'show');
    if (notificationTimer) clearTimeout(notificationTimer);
    notificationTimer = setTimeout(() => dom.notification.classList.remove('show'), 3000);
}

init();
