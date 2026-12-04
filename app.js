// 账号与姓名生成器 — 全部逻辑在本地运行，不上传任何数据
// 词库与页面同源部署，使用相对路径加载（不要再改回 GitHub Raw 远程地址）
const CHINESE_WORDS_URL = 'chinese-words.json';
const ENGLISH_WORDS_URL = 'english-words.json';
const FEMALE_NAME_URL = 'Female-name.json';
const MALE_NAME_URL = 'Male-name.json';
const FAMILY_NAME_URL = 'family-name.json';
const PINYIN_URL = 'pinyin.json';

const DEFAULT_CHINESE_WORDS = ["王者", "荣耀", "英雄", "联盟", "和平", "精英", "无畏", "契约"];
const DEFAULT_ENGLISH_WORDS = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf"];

const DEFAULT_FAMILY_NAMES = ['赵', '钱', '孙', '李', '周', '吴', '郑', '王', '张', '陈', '刘', '杨'];
const DEFAULT_MALE_NAMES = ['伟', '强', '磊', '军', '勇', '杰', '涛', '明', '博', '宇', '豪', '轩'];
const DEFAULT_FEMALE_NAMES = ['芳', '秀', '娜', '静', '丽', '敏', '艳', '萍', '婷', '雪', '梅', '琳'];
const PLACEHOLDER_TEXT = '生成结果将显示在此处';
const MAX_BATCH = 50;

let history = [], favorites = [], chineseWords = [], englishWords = [], femaleNames = [], maleNames = [], familyNames = [];
let chineseCategories = {};
let pinyinMap = {};
let charData = {};
let nameCharData = { chars: {}, surnames: {} };
const STYLE_KEYS = ['cute', 'cool', 'classic', 'neutral', 'funny'];
let currentResults = [];

const recentlyUsed = {};
const RECENT_LIST_SIZE = 30;

const $ = id => document.getElementById(id);
const dom = {
    generateBtn: $('generate-btn'), favoriteBtn: $('favorite-btn'), copyBtn: $('copy-btn'), exportBtn: $('export-btn'),
    resultDisplay: $('result-display'), historyList: $('history-list'),
    favoritesList: $('favorites-list'), clearHistoryBtn: $('clear-history'), clearFavoritesBtn: $('clear-favorites'),
    exportHistoryBtn: $('export-history'), exportFavoritesBtn: $('export-favorites'),
    notification: $('notification'), notificationText: $('notification-text'),

    // Account options
    chineseCheckbox: $('chinese'), englishCheckbox: $('english'),
    numbersCheckbox: $('numbers'), doubleCheckbox: $('account-double'), pinyinCheckbox: $('account-pinyin'),
    craftCheckbox: $('craft-mode'),
    separatorSelect: $('account-separator'), caseSelect: $('account-case'), digitsSelect: $('account-digits'),
    maxlengthSelect: $('account-maxlength'), presetSelect: $('account-preset'),
    styleBoxes: { cute: $('style-cute'), cool: $('style-cool'), classic: $('style-classic'), neutral: $('style-neutral'), funny: $('style-funny') },
    batchCountInput: $('batch-count'), batchGenerateBtn: $('batch-generate'),
    accountBatchContainer: $('account-batch-container'),

    // Password options
    pwdLowerCheckbox: $('pwd-lower'), pwdUpperCheckbox: $('pwd-upper'),
    pwdDigitsCheckbox: $('pwd-digits'), pwdSymbolsCheckbox: $('pwd-symbols'),
    pwdNoAmbiguousCheckbox: $('pwd-no-ambiguous'), pwdLengthInput: $('pwd-length'),
    pwdBatchCountInput: $('password-batch-count'), pwdBatchGenerateBtn: $('password-batch-generate'),
    passwordBatchContainer: $('password-batch-container'),

    // Name options
    nameMaleCheckbox: $('name-male'), nameFemaleCheckbox: $('name-female'),
    nameSingleCheckbox: $('name-single'), nameDoubleCheckbox: $('name-double'),
    nameCraftCheckbox: $('name-craft'),
    customFamilyNameInput: $('custom-family-name'),
    nameBatchCountInput: $('name-batch-count'),
    nameBatchGenerateBtn: $('name-batch-generate'),
    nameBatchContainer: $('name-batch-container'),

    // Containers
    accountOptions: $('account-options'), nameOptions: $('name-options'), passwordOptions: $('password-options'),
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
    dom.passwordBatchContainer.style.display = (mode === 'password') ? 'block' : 'none';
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
    dom.pwdBatchGenerateBtn.addEventListener('click', () => batchGenerate('password'));
    dom.presetSelect.addEventListener('change', applyPreset);
    dom.copyBtn.addEventListener('click', () => copyToClipboard(currentResults.join('\n')));
    dom.favoriteBtn.addEventListener('click', toggleFavoriteCurrent);
    dom.exportBtn.addEventListener('click', () => downloadTxt(currentResults, { account: 'accounts.txt', name: 'names.txt', password: 'passwords.txt' }[currentMode()]));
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
    dom.accountOptions.style.display = (mode === 'account') ? '' : 'none';
    dom.nameOptions.style.display = (mode === 'name') ? 'block' : 'none';
    dom.passwordOptions.style.display = (mode === 'password') ? 'block' : 'none';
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
    const item = { account: generateRandomAccountString, name: generateRandomNameString, password: generatePassword }[mode]();
    if (item === null) return; // 校验失败，生成函数已弹出错误提示
    setResults([item]);
    if (mode !== 'password') addToHistory([item]); // 密码不落本地存储
    showNotification({ account: '账号已生成', name: '姓名已生成', password: '密码已生成' }[mode]);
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
    [englishWords, femaleNames, maleNames, familyNames] = await Promise.all([
        fetchWordLibrary(ENGLISH_WORDS_URL).then(data => data || DEFAULT_ENGLISH_WORDS),
        fetchWordLibrary(FEMALE_NAME_URL).then(data => data || DEFAULT_FEMALE_NAMES),
        fetchWordLibrary(MALE_NAME_URL).then(data => data || DEFAULT_MALE_NAMES),
        fetchWordLibrary(FAMILY_NAME_URL).then(data => data || DEFAULT_FAMILY_NAMES)
    ]);
    // 中文词库是分类结构 {cute:[...], cool:[...], ...}，兼容旧版纯数组
    chineseCategories = { cute: DEFAULT_CHINESE_WORDS };
    try {
        const r = await fetch(CHINESE_WORDS_URL);
        if (r.ok) {
            const data = await r.json();
            if (Array.isArray(data) && data.length) {
                chineseCategories = { cute: data };
            } else if (data && typeof data === 'object') {
                const cats = {};
                for (const key of STYLE_KEYS) {
                    if (Array.isArray(data[key]) && data[key].length) cats[key] = data[key];
                }
                if (Object.keys(cats).length) chineseCategories = cats;
            }
        }
    } catch (e) {
        console.error('中文词库加载失败:', e);
    }
    chineseWords = STYLE_KEYS.flatMap(key => chineseCategories[key] || []);
    // 拼音映射（词 -> 无声调拼音），加载失败时拼音模式自动回退为中文原文
    try {
        const r = await fetch(PINYIN_URL);
        if (r.ok) {
            const data = await r.json();
            if (data && typeof data === 'object') pinyinMap = data;
        }
    } catch (e) {
        console.error('拼音库加载失败:', e);
    }
    // 造词字根数据（字 -> 拼音/声调/风格/语义组），加载失败时造词模式自动回退为词库抽词
    try {
        const r = await fetch('char-data.json');
        if (r.ok) {
            const data = await r.json();
            if (data && typeof data === 'object') charData = data;
        }
    } catch (e) {
        console.error('字根数据加载失败:', e);
    }
    // 造名字根数据（名字用字 -> 性别倾向/声调/语义组 + 姓氏声调），加载失败时造名自动回退
    try {
        const r = await fetch('name-char-data.json');
        if (r.ok) {
            const data = await r.json();
            if (data && data.chars) nameCharData = data;
        }
    } catch (e) {
        console.error('造名数据加载失败:', e);
    }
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

// ===== 造词引擎（离线）：拆字重组，生成词库之外的新词 =====
const CRAFT_BAD_CHARS = new Set('死屎病傻逼丧葬粪毒瘟');
// 这些字只在固定搭配里成立，单独重组容易出怪词，造词时不用
const CRAFT_EXCLUDE_CHARS = new Set('煤机宙曲团疾痕疏既断敏摸拾扶卷临征包壶单博北半巷州入分初刀刃啸圈铃干对李周徐上里');
// 语义组相性：相邻字优先同组，其次相性组
const CRAFT_GROUP_COMPAT = {
    sky: ['weather', 'water', 'time'],
    weather: ['sky', 'nature', 'water'],
    water: ['sky', 'nature', 'flora'],
    nature: ['flora', 'animal', 'weather'],
    flora: ['nature', 'food', 'color'],
    food: ['flora', 'animal'],
    animal: ['nature', 'flora'],
    emotion: ['time', 'sky'],
    gem: ['sky', 'color'],
    color: ['flora', 'sky', 'gem'],
    time: ['sky', 'emotion'],
    fire: ['sky', 'time'],
    motion: ['sky', 'weather', 'water']
};
let craftLibrarySet = null;

function craftLibrary() {
    if (!craftLibrarySet) {
        craftLibrarySet = new Set(STYLE_KEYS.flatMap(key => chineseCategories[key] || []));
    }
    return craftLibrarySet;
}

function craftTonesOk(word) {
    const tones = [...word].map(ch => (charData[ch] ? charData[ch].t : null)).filter(t => t !== null);
    if (tones.length < 2) return true;
    return !tones.every(t => t === tones[0]);
}

function craftValid(word, styleKeys) {
    if (!word || word.length < 2 || word.length > 4) return false;
    if (craftLibrary().has(word)) return false;                 // 必须是词库外的新词
    if ([...word].some(ch => CRAFT_BAD_CHARS.has(ch))) return false;
    if (recentlyUsed.chinese && recentlyUsed.chinese.includes(word)) return false;
    if (!craftTonesOk(word)) return false;                        // 声调不全同
    return true;
}

function craftCharsForStyles(styleKeys) {
    return Object.keys(charData).filter(ch => {
        if (CRAFT_BAD_CHARS.has(ch) || CRAFT_EXCLUDE_CHARS.has(ch)) return false;
        if (ch === '小') return false; // 「小」只作前缀，不进词身
        const styles = charData[ch].s || [];
        return styles.some(s => styleKeys.includes(s));
    });
}

// 变体造词：拿现成词换一个同语义组的字，自然度最高
function craftByMutation(pool, styleKeys) {
    const word = pool[Math.floor(Math.random() * pool.length)];
    if (!word) return null;
    const chars = [...word];
    const positions = chars.map((ch, i) => i).filter(i => {
        if (chars[0] === '小' && i === 0) return false;           // 保留「小」前缀
        return charData[chars[i]] && charData[chars[i]].g;
    });
    if (!positions.length) return null;
    const pos = positions[Math.floor(Math.random() * positions.length)];
    const group = charData[chars[pos]].g;
    const candidates = craftCharsForStyles(styleKeys).filter(ch =>
        ch !== chars[pos] && charData[ch].g === group);
    if (!candidates.length) return null;
    chars[pos] = candidates[Math.floor(Math.random() * candidates.length)];
    return chars.join('');
}

// 自由造词：按语义组就近拼字（70% 同组衔接）
function craftByCompose(styleKeys) {
    const all = craftCharsForStyles(styleKeys);
    if (all.length < 2) return null;
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const pattern = Math.random();
    const prefix = pattern < 0.15 ? '小' : '';
    const bodyLen = pattern < 0.65 ? 2 : 3;
    const chars = [];
    for (let i = 0; i < bodyLen; i++) {
        let next = null;
        if (i === 0) {
            // 首字必须带语义组，给整个词定调
            const anchored = all.filter(ch => charData[ch].g);
            if (anchored.length) next = pick(anchored);
        }
        const prev = chars[chars.length - 1];
        const prevGroup = prev && charData[prev] ? charData[prev].g : null;
        if (prevGroup) {
            const roll = Math.random();
            if (roll < 0.55) {
                const sameGroup = all.filter(ch => charData[ch].g === prevGroup && !chars.includes(ch));
                if (sameGroup.length) next = pick(sameGroup);
            } else if (roll < 0.85) {
                const compat = CRAFT_GROUP_COMPAT[prevGroup] || [];
                const compatChars = all.filter(ch => compat.includes(charData[ch].g) && !chars.includes(ch));
                if (compatChars.length) next = pick(compatChars);
            }
        }
        if (!next) {
            const rest = all.filter(ch => !chars.includes(ch));
            if (!rest.length) break;
            next = pick(rest);
        }
        chars.push(next);
    }
    return prefix + chars.join('');
}

function craftWord(pool, styleKeys) {
    if (!Object.keys(charData).length || !pool.length) return null;
    for (let attempt = 0; attempt < 60; attempt++) {
        const word = Math.random() < 0.8
            ? craftByMutation(pool, styleKeys)
            : craftByCompose(styleKeys);
        if (craftValid(word, styleKeys)) {
            if (!recentlyUsed.chinese) recentlyUsed.chinese = [];
            recentlyUsed.chinese.unshift(word);
            if (recentlyUsed.chinese.length > RECENT_LIST_SIZE) recentlyUsed.chinese.pop();
            return word;
        }
    }
    return null;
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

function renderChineseWord(raw) {
    if (!raw) return raw;
    if (dom.pinyinCheckbox.checked && pinyinMap[raw]) {
        const py = pinyinMap[raw];
        return dom.caseSelect.value === 'capital' ? py.charAt(0).toUpperCase() + py.slice(1) : py;
    }
    // 造词新词不在拼音映射里时，用字根拼音逐字拼出
    if (dom.pinyinCheckbox.checked) {
        const chars = [...raw];
        if (chars.length && chars.every(ch => charData[ch])) {
            const py = chars.map(ch => charData[ch].y).join('');
            return dom.caseSelect.value === 'capital' ? py.charAt(0).toUpperCase() + py.slice(1) : py;
        }
    }
    return raw;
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
        const styleKeys = STYLE_KEYS.filter(key => dom.styleBoxes[key] && dom.styleBoxes[key].checked);
        const pool = styleKeys.flatMap(key => chineseCategories[key] || []);
        if (!pool.length) {
            showNotification('请至少选择一种中文风格', 'error');
            return null;
        }
        const nextWord = () => {
            if (dom.craftCheckbox && dom.craftCheckbox.checked) {
                return craftWord(pool, styleKeys) ?? getUniqueRandomWord(pool, 'chinese');
            }
            return getUniqueRandomWord(pool, 'chinese');
        };
        parts.push(renderChineseWord(nextWord()));
        if (dom.doubleCheckbox.checked) parts.push(renderChineseWord(nextWord()));
    }
    if (dom.englishCheckbox.checked) {
        parts.push(applyCase(getUniqueRandomWord(englishWords, 'english')));
        if (dom.doubleCheckbox.checked) parts.push(applyCase(getUniqueRandomWord(englishWords, 'english')));
    }
    if (dom.numbersCheckbox.checked) parts.push(randomDigits(parseInt(dom.digitsSelect.value, 10) || 3));
    let result = parts.filter(Boolean).join(sep);
    const maxLen = parseInt(dom.maxlengthSelect.value, 10) || 0;
    if (maxLen > 0 && result.length > maxLen) {
        result = result.slice(0, maxLen).replace(/[._-]+$/, '');
    }
    return result;
}

// 平台预设：一键套用一组已验证可用的组合
const PRESETS = {
    game:     { label: '游戏 ID',   chinese: true,  english: false, numbers: true,  double: false, pinyin: false, separator: '',  case: 'lower',   digits: '4', maxlength: '16', styles: ['cool'] },
    enuser:   { label: '英文用户名', chinese: false, english: true,  numbers: true,  double: true,  pinyin: false, separator: '_', case: 'lower',   digits: '3', maxlength: '16', styles: [] },
    email:    { label: '邮箱前缀',   chinese: false, english: true,  numbers: false, double: true,  pinyin: false, separator: '.', case: 'lower',   digits: '3', maxlength: '20', styles: [] },
    nickname: { label: '中文昵称',   chinese: true,  english: false, numbers: false, double: true,  pinyin: false, separator: '',  case: 'lower',   digits: '3', maxlength: '0', styles: ['cute'] },
    pinyin:   { label: '拼音账号',   chinese: true,  english: false, numbers: true,  double: false, pinyin: true,  separator: '',  case: 'lower',   digits: '3', maxlength: '20', styles: ['cute', 'cool', 'classic', 'neutral', 'funny'] }
};

function applyPreset() {
    const preset = PRESETS[dom.presetSelect.value];
    if (!preset) return; // custom：不动任何选项
    dom.chineseCheckbox.checked = preset.chinese;
    dom.englishCheckbox.checked = preset.english;
    dom.numbersCheckbox.checked = preset.numbers;
    dom.doubleCheckbox.checked = preset.double;
    dom.pinyinCheckbox.checked = preset.pinyin;
    dom.separatorSelect.value = preset.separator;
    dom.caseSelect.value = preset.case;
    dom.digitsSelect.value = preset.digits;
    dom.maxlengthSelect.value = preset.maxlength;
    if (preset.styles && preset.styles.length) {
        for (const key of STYLE_KEYS) {
            if (dom.styleBoxes[key]) dom.styleBoxes[key].checked = preset.styles.includes(key);
        }
    }
    showNotification(`已套用预设：${preset.label}`, 'info');
}

// 密码生成：crypto 安全随机 + 拒绝采样，避免取模偏差
function secureRandomInt(max) {
    const array = new Uint32Array(1);
    const limit = Math.floor(0xFFFFFFFF / max) * max;
    let value;
    do {
        crypto.getRandomValues(array);
        value = array[0];
    } while (value >= limit);
    return value % max;
}

function generatePassword() {
    const sets = [];
    let lower = 'abcdefghijklmnopqrstuvwxyz';
    let upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let digits = '0123456789';
    if (dom.pwdNoAmbiguousCheckbox.checked) {
        lower = lower.replace('l', '');
        upper = upper.replace('O', '').replace('I', '');
        digits = digits.replace('0', '').replace('1', '');
    }
    if (dom.pwdLowerCheckbox.checked) sets.push(lower);
    if (dom.pwdUpperCheckbox.checked) sets.push(upper);
    if (dom.pwdDigitsCheckbox.checked) sets.push(digits);
    if (dom.pwdSymbolsCheckbox.checked) sets.push('!@#$%^&*_-+=?');
    if (!sets.length) {
        showNotification('请至少选择一种字符类型', 'error');
        return null;
    }
    let length = parseInt(dom.pwdLengthInput.value, 10);
    if (isNaN(length)) length = 16;
    length = Math.min(64, Math.max(8, length));

    const all = sets.join('');
    const chars = sets.map(set => set[secureRandomInt(set.length)]); // 每类至少一个
    while (chars.length < length) chars.push(all[secureRandomInt(all.length)]);
    for (let i = chars.length - 1; i > 0; i--) { // Fisher-Yates 洗牌
        const j = secureRandomInt(i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
}

// ===== 造名引擎（离线）：按性别倾向/声调平仄/语义组拼出新名字 =====
const NAME_CRAFT_BAD = new Set('断决绝杀亡丧病死残缺孤独瑁');
function craftGivenName(genderType, length, familyName) {
    const chars = nameCharData.chars || {};
    const all = Object.keys(chars);
    if (!all.length) return null;
    const want = genderType === 'male' ? 'm' : 'f';
    const pool = all.filter(ch => (chars[ch].g === want || chars[ch].g === 'n') && !NAME_CRAFT_BAD.has(ch));
    if (pool.length < 2) return null;
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const isPing = t => t === 1 || t === 2;
    const surnameTone = (nameCharData.surnames && nameCharData.surnames[familyName])
        ? nameCharData.surnames[familyName].t
        : (chars[familyName] ? chars[familyName].t : null);
    const recent = recentlyUsed[genderType] || [];
    const register = value => {
        if (!recentlyUsed[genderType]) recentlyUsed[genderType] = [];
        recentlyUsed[genderType].unshift(value);
        if (recentlyUsed[genderType].length > RECENT_LIST_SIZE) recentlyUsed[genderType].pop();
    };

    if (length === 1) {
        for (let i = 0; i < 25; i++) {
            const ch = pick(pool);
            if (recent.includes(ch)) continue;
            if (surnameTone !== null && chars[ch].t === surnameTone && i < 18) continue; // 优先与姓不同调
            register(ch);
            return ch;
        }
        return pick(pool);
    }
    for (let attempt = 0; attempt < 60; attempt++) {
        const c1 = pick(pool);
        const c2 = pick(pool);
        if (c2 === c1) continue;
        const t1 = chars[c1].t, t2 = chars[c2].t;
        if (surnameTone !== null && t1 === surnameTone && t2 === surnameTone) continue; // 三字同调淘汰
        const g1 = chars[c1].grp, g2 = chars[c2].grp;
        const grouped = g1 && g2 && (g1 === g2 || (CRAFT_GROUP_COMPAT[g1] || []).includes(g2) || g1 === 'jade' || g2 === 'jade' || g1 === 'virtue' || g2 === 'virtue');
        const candidate = c1 + c2;
        if (recent.includes(candidate)) continue;
        if (grouped || isPing(t1) !== isPing(t2) || attempt > 40) {
            register(candidate);
            return candidate;
        }
    }
    return null;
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

    if (dom.nameCraftCheckbox && dom.nameCraftCheckbox.checked) {
        givenName = craftGivenName(genderType, length, familyName) ?? '';
    }
    if (!givenName && length === 1) {
        givenName = getUniqueRandomWord(nameList, genderType);
    } else if (!givenName) {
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
    const countInput = { account: dom.batchCountInput, name: dom.nameBatchCountInput, password: dom.pwdBatchCountInput }[mode];
    const count = clampBatchCount(countInput);
    const gen = { account: generateRandomAccountString, name: generateRandomNameString, password: generatePassword }[mode];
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
    if (mode !== 'password') addToHistory(items); // 密码不落本地存储
    showNotification(`已生成${items.length}个${{ account: '账号', name: '姓名', password: '密码' }[mode]}`);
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
    // 密码模式禁用收藏：收藏会写入 localStorage，密码不应落盘
    dom.favoriteBtn.disabled = !hasResults || currentMode() === 'password';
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

// PWA：注册 Service Worker（仅 https / localhost 生效，失败不影响使用）
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(e => console.error('Service Worker 注册失败:', e));
    });
}
