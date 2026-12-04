// 八字计算（离线）：太阳视黄经推节气 + 干支历公式
// 干支序号 0-59：天干 = n % 10（甲乙丙丁戊己庚辛壬癸），地支 = n % 12（子丑寅卯辰巳午未申酉戌亥）
(function (global) {
    'use strict';
    const STEMS = '甲乙丙丁戊己庚辛壬癸';
    const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
    const STEM_EL = ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水'];
    const BRANCH_EL = ['水', '土', '木', '木', '土', '火', '火', '土', '金', '金', '土', '水'];
    // 地支藏干（本气/中气/余气，天干序号），权重 1 / 0.6 / 0.3
    const HIDDEN = [
        [9], [5, 9, 7], [0, 2, 4], [1], [4, 1, 9], [2, 6, 4],
        [3, 5], [5, 3, 1], [6, 8, 4], [7], [4, 7, 3], [8, 0]
    ];
    const HIDDEN_W = [1, 0.6, 0.3];

    function julianDay(date) {
        return date.getTime() / 86400000 + 2440587.5;
    }

    // 太阳视黄经（度），低精度天文公式，精度约 0.01°
    function sunLongitude(date) {
        const jd = julianDay(date);
        const T = (jd - 2451545.0) / 36525;
        const L0 = 280.46646 + T * (36000.76983 + 0.0003032 * T);
        const M = (357.52911 + T * (35999.05029 - 0.0001537 * T)) * Math.PI / 180;
        const C = (1.914602 - T * (0.004817 + 0.000014 * T)) * Math.sin(M)
            + (0.019993 - 0.000101 * T) * Math.sin(2 * M)
            + 0.000289 * Math.sin(3 * M);
        const omega = (125.04 - 1934.136 * T) * Math.PI / 180;
        let lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega);
        lambda = ((lambda % 360) + 360) % 360;
        return lambda;
    }

    // 求太阳黄经到达 target（度）的时刻，在 guess 前后 ±4 天内二分
    function termTime(year, target, roughMonth, roughDay) {
        let lo = new Date(year, roughMonth - 1, roughDay - 4, 0, 0, 0);
        let hi = new Date(year, roughMonth - 1, roughDay + 4, 0, 0, 0);
        const diff = t => {
            let d = sunLongitude(t) - target;
            if (d > 180) d -= 360;
            if (d < -180) d += 360;
            return d;
        };
        if (diff(lo) > 0) lo = new Date(lo.getTime() - 5 * 86400000);
        if (diff(hi) < 0) hi = new Date(hi.getTime() + 5 * 86400000);
        for (let i = 0; i < 40; i++) {
            const mid = new Date((lo.getTime() + hi.getTime()) / 2);
            if (diff(mid) < 0) lo = mid; else hi = mid;
        }
        return hi;
    }

    // 12 个「节」：[黄经, 大致月, 大致日, 月支序号(0=子)] —— 寅月始于立春
    const JIE = [
        [315, 2, 4], [345, 3, 6], [15, 4, 5], [45, 5, 6],
        [75, 6, 6], [105, 7, 7], [135, 8, 8], [165, 9, 8],
        [195, 10, 8], [225, 11, 7], [255, 12, 7], [285, 1, 6]
    ];

    function jdn(y, m, d) {
        const a = Math.floor((14 - m) / 12);
        const y2 = y + 4800 - a;
        const m2 = m + 12 * a - 3;
        return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2
            + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
    }

    function computeBazi(date) {
        const y = date.getFullYear(), mo = date.getMonth() + 1, d = date.getDate(), h = date.getHours();

        // 年柱：立春为界
        const lichun = termTime(y, 315, 2, 4);
        const pillarYear = date >= lichun ? y : y - 1;
        const yearIdx = ((pillarYear - 4) % 60 + 60) % 60;

        // 月柱：找出生时刻之前最近的一个「节」
        let jieIdx = -1, jieYear = y;
        const candidates = [];
        for (const yy of [y - 1, y]) {
            JIE.forEach((j, i) => candidates.push({ t: termTime(yy, j[0], j[1], j[2]), i, yy }));
        }
        candidates.sort((a, b) => a.t - b.t);
        for (const c of candidates) {
            if (date >= c.t) { jieIdx = c.i; jieYear = c.yy; }
        }
        // jieIdx: 0=立春(寅月) 1=惊蛰(卯月) ... 11=小寒(丑月)
        const monthBranch = (2 + jieIdx) % 12; // 寅=2
        const yearStem = yearIdx % 10;
        // 五虎遁：甲己之年丙作首
        const yinStemBase = [2, 4, 6, 8, 0][yearStem % 5];
        const monthStem = (yinStemBase + jieIdx) % 10;
        const monthIdx = [...Array(60).keys()].find(n => n % 10 === monthStem && n % 12 === monthBranch);

        // 日柱：儒略日锚点（2000-01-01 为戊午，序号 54）
        const dayIdx = ((jdn(y, mo, d) + 49) % 60 + 60) % 60;

        // 时柱：五鼠遁（23 点晚子时按次日日干起时干，与主流历法库一致）
        const hourBranch = Math.floor(((h + 1) % 24) / 2);
        const dayStem = (h === 23 ? (dayIdx + 1) % 60 : dayIdx) % 10;
        const ziStemBase = [0, 2, 4, 6, 8][dayStem % 5];
        const hourStem = (ziStemBase + hourBranch) % 10;
        const hourIdx = [...Array(60).keys()].find(n => n % 10 === hourStem && n % 12 === hourBranch);

        const pillars = [yearIdx, monthIdx, dayIdx, hourIdx];
        // 五行计数：天干按 1 计，地支按藏干加权（本气 1 / 中气 0.6 / 余气 0.3）
        const counts = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
        for (const n of pillars) {
            counts[STEM_EL[n % 10]] += 1;
            HIDDEN[n % 12].forEach((stem, i) => {
                counts[STEM_EL[stem]] += HIDDEN_W[i];
            });
        }
        for (const e of Object.keys(counts)) counts[e] = Math.round(counts[e] * 10) / 10;
        const missing = Object.keys(counts).filter(e => counts[e] < 0.5);
        const minCount = Math.min(...Object.values(counts));
        const weakest = Object.keys(counts).filter(e => counts[e] === minCount);
        const text = pillars.map(n => STEMS[n % 10] + BRANCHES[n % 12]);
        return { pillars, text, counts, missing, weakest };
    }

    global.Bazi = { compute: computeBazi, STEMS, BRANCHES };
})(window);
