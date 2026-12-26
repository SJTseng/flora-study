(() => {
  'use strict';

  const ERROR_STORAGE_KEY = 'flora_quest_error_log_v1';
  const PROGRESS_STORAGE_KEY = 'flora_quest_progress_v1';
  const ACTIVE_PACK_KEY = 'flora_quest_active_pack_v1';
  const MANIFEST_URL = './content/manifest.json';
  const FALLBACK_LEVELS_URL = './content/weekly_levels.json';

  const state = {
    packs: [], // [{ id, path, folder, label, date, normalized }]
    activePackId: null,
    data: null, // active pack's normalized data
    questionIndex: new Map(), // global across ALL loaded packs for Priority Review!
    view: 'home', // 'home' | 'play' | 'complete'
    uiLang: 'zh', // 'zh' | 'en' (strictly 'en' in English Phonics mode)
    activeSession: null,
    errorLog: loadErrorLog(),
    progress: loadProgress(),
    scratchColor: '#ec4899',
  };

  // DOM Elements
  const mainEl = document.getElementById('main-content');
  const btnHome = document.getElementById('btn-home');
  const btnHomeLabel = document.getElementById('btn-home-label');
  const appTitleEl = document.getElementById('app-title');
  const appSubtitleEl = document.getElementById('app-subtitle');
  const starsCountEl = document.getElementById('stars-count');
  const btnErrorBook = document.getElementById('btn-error-book');
  const btnErrorBookLabel = document.getElementById('btn-error-book-label');
  const errorBadgeEl = document.getElementById('error-badge');

  const errorModal = document.getElementById('error-modal');
  const errorModalTitle = document.getElementById('error-modal-title');
  const errorModalDesc = document.getElementById('error-modal-desc');
  const errorModalBody = document.getElementById('error-modal-body');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const btnStartReviewFromModal = document.getElementById('btn-start-review-from-modal');
  const btnExportErrors = document.getElementById('btn-export-errors');
  const btnClearErrors = document.getElementById('btn-clear-errors');

  // ---------- Phonics Dynamic Engine (100% English, Collision-Proof, Never Leaks Full Word) ----------
  const PHONEME_SPEECH_MAP = {
    ing: 'ing',
    qu: 'kwuh',
    ck: 'kuh',
    ll: 'lll',
    ss: 'sss',
    ff: 'fff',
    zz: 'zzz',
    sh: 'shhh',
    ch: 'chuh',
    th: 'thhh',
    wh: 'wuh',
    ph: 'fff',
    ng: 'nng',
    nk: 'nkk',
    ee: 'eee',
    ea: 'eee',
    oo: 'ooo',
    ow: 'oh',
    aw: 'aww',
    st: 'stuh',
    tr: 'truh',
    sn: 'snuh',
    cr: 'kruh',
    bl: 'bluh',
    sp: 'spuh',
    sl: 'sluh',
    fl: 'fluh',
    cl: 'kluh',
    gr: 'gruh',
    br: 'bruh',
    dr: 'druh',
    fr: 'fruh',
    pr: 'pruh',
    pl: 'pluh',
    gl: 'gluh',
    sw: 'swuh',
    sk: 'skuh',
    mp: 'mmp',
    nt: 'nnt',
    nd: 'nnd',
    lt: 'llt',
    lk: 'llk',
    lp: 'llp',
    ft: 'fft',
    a: 'aa',
    e: 'eh',
    i: 'ih',
    o: 'ah',
    u: 'uh',
    b: 'buh',
    c: 'kuh',
    d: 'duh',
    f: 'fff',
    g: 'guh',
    h: 'huh',
    j: 'juh',
    k: 'kuh',
    l: 'lll',
    m: 'mmm',
    n: 'nnn',
    p: 'puh',
    r: 'rrr',
    s: 'sss',
    t: 'tuh',
    v: 'vvv',
    w: 'wuh',
    x: 'ksss',
    y: 'yuh',
    z: 'zzz',
  };

  // Two distinct example words per phonics sound so we NEVER accidentally mention the target word!
  const ONSET_ANALOGIES = {
    qu: { desc: 'makes a /kw/ sound', examples: ['queen', 'quack'] },
    st: { desc: 'blends two letters together smoothly', examples: ['star', 'stone'] },
    tr: { desc: 'blends two letters together', examples: ['tree', 'train'] },
    sn: { desc: 'blends a snake hiss with a hum', examples: ['snow', 'snail'] },
    cr: { desc: 'blends two crisp sounds together', examples: ['crown', 'crayon'] },
    bl: { desc: 'blends two letters together', examples: ['block', 'blanket'] },
    sp: { desc: 'blends two letters together', examples: ['spoon', 'spider'] },
    sl: { desc: 'blends two letters smoothly', examples: ['slide', 'sleep'] },
    fl: { desc: 'blends two letters smoothly', examples: ['flower', 'fly'] },
    cl: { desc: 'blends two letters together', examples: ['cloud', 'clock'] },
    gr: { desc: 'blends two letters together', examples: ['green', 'grape'] },
    br: { desc: 'blends two letters together', examples: ['bread', 'bridge'] },
    dr: { desc: 'blends two letters together', examples: ['dragon', 'dream'] },
    fr: { desc: 'blends two letters together', examples: ['friend', 'fruit'] },
    pl: { desc: 'blends two letters together', examples: ['plate', 'plum'] },
    sh: { desc: 'makes one quiet /sh/ sound', examples: ['shell', 'shark'] },
    ch: { desc: 'makes one /ch/ sound', examples: ['chair', 'cheese'] },
    th: { desc: 'makes one /th/ sound', examples: ['thumb', 'three'] },
    wh: { desc: 'starts with a soft /w/ digraph sound', examples: ['whale', 'wheel'] },
    b: { desc: 'starts with a bouncy /b/ sound', examples: ['ball', 'banana'] },
    c: { desc: 'starts with a crisp /k/ sound', examples: ['cup', 'cake'] },
    d: { desc: 'starts with a /d/ sound', examples: ['door', 'daisy'] },
    e: { desc: 'starts with a vowel sound', examples: ['egg', 'echo'] },
    f: { desc: 'starts with a gentle wind /f/ sound', examples: ['fan', 'feather'] },
    g: { desc: 'starts with a /g/ sound', examples: ['goat', 'garden'] },
    h: { desc: 'starts with a soft breathy /h/ sound', examples: ['happy', 'heart'] },
    j: { desc: 'starts with a jumping /j/ sound', examples: ['jam', 'jelly'] },
    k: { desc: 'starts with a crisp /k/ sound', examples: ['kite', 'king'] },
    l: { desc: 'starts with a smooth /l/ sound', examples: ['lion', 'lemon'] },
    m: { desc: 'starts with a humming /m/ sound', examples: ['moon', 'mango'] },
    n: { desc: 'starts with a nose-hum /n/ sound', examples: ['night', 'noodle'] },
    o: { desc: 'starts with a round /o/ vowel sound', examples: ['octopus', 'otter'] },
    p: { desc: 'starts with a soft lip-pop /p/ sound', examples: ['panda', 'peach'] },
    r: { desc: 'starts with a /r/ sound', examples: ['rain', 'rabbit'] },
    s: { desc: 'starts with a smooth snake /s/ sound', examples: ['sun', 'smile'] },
    t: { desc: 'starts with a crisp tongue-tap /t/ sound', examples: ['tiger', 'table'] },
    u: { desc: 'starts with a /u/ vowel sound', examples: ['umbrella', 'unicorn'] },
    v: { desc: 'starts with a buzzing /v/ sound', examples: ['van', 'violin'] },
    w: { desc: 'starts with a round-lips /w/ sound', examples: ['water', 'window'] },
    y: { desc: 'starts with a /y/ sound', examples: ['yellow', 'yo-yo'] },
    z: { desc: 'starts with a buzzing /z/ sound', examples: ['zebra', 'zipper'] },
  };

  const VOWEL_ANALOGIES = {
    a: { desc: 'a short /æ/ vowel sound', examples: ['apple', 'ant'] },
    e: { desc: 'a short /ɛ/ vowel sound', examples: ['egg', 'elbow'] },
    i: { desc: 'a short /ɪ/ vowel sound', examples: ['igloo', 'insect'] },
    o: { desc: 'a short /ɒ/ vowel sound', examples: ['octopus', 'olive'] },
    u: { desc: 'a short /ʌ/ vowel sound', examples: ['umbrella', 'up'] },
    ee: { desc: 'a long /ē/ team sound', examples: ['bee', 'tree'] },
    ea: { desc: 'a long /ē/ vowel team sound', examples: ['peach', 'beach'] },
    oo: { desc: 'a smooth /oo/ vowel team sound', examples: ['moon', 'spoon'] },
    aw: { desc: 'an /aw/ vowel team sound', examples: ['paw', 'draw'] },
    ow: { desc: 'a long /ō/ vowel team sound', examples: ['snow', 'rainbow'] },
  };

  const CODA_ANALOGIES = {
    ing: { desc: 'ends with the action ending /-ing/', examples: ['sing', 'ring'] },
    ck: { desc: 'two letters team up at the end for one crisp /k/ sound', examples: ['clock', 'truck'] },
    ll: { desc: 'twin letters team up at the end for one smooth /l/ sound', examples: ['bell', 'shell'] },
    ss: { desc: 'twin letters team up at the end for one /s/ sound', examples: ['grass', 'glass'] },
    sh: { desc: 'two letters team up at the end for one quiet /sh/ sound', examples: ['dish', 'splash'] },
    th: { desc: 'two letters team up at the end for one /th/ sound', examples: ['tooth', 'earth'] },
    ch: { desc: 'two letters team up at the end for one /ch/ sound', examples: ['lunch', 'bench'] },
    ng: { desc: 'two letters blend at the end for a ringing /ng/ sound', examples: ['ring', 'song'] },
    nk: { desc: 'ends with a /nk/ blend', examples: ['pink', 'wink'] },
    mp: { desc: 'ends with a /mp/ blend', examples: ['camp', 'bump'] },
    nt: { desc: 'ends with a /nt/ blend', examples: ['ant', 'mint'] },
    nd: { desc: 'ends with a /nd/ blend', examples: ['hand', 'sand'] },
    sk: { desc: 'ends with a /sk/ blend', examples: ['mask', 'whisk'] },
    st: { desc: 'ends with a /st/ blend', examples: ['fast', 'toast'] },
    lt: { desc: 'ends with a /lt/ blend', examples: ['salt', 'melt'] },
    lk: { desc: 'ends with a /lk/ blend', examples: ['silk', 'chalk'] },
    lp: { desc: 'ends with a /lp/ blend', examples: ['gulp', 'kelp'] },
    ft: { desc: 'ends with a /ft/ blend', examples: ['soft', 'raft'] },
    x: { desc: 'ends with the special /ks/ sound made by one letter', examples: ['sixty', 'exit'] },
    g: { desc: 'ends with a /g/ sound from the back of your throat', examples: ['bag', 'rug'] },
    t: { desc: 'ends with a crisp /t/ tap', examples: ['boat', 'coat'] },
    p: { desc: 'ends with a quick lip-pop /p/', examples: ['cup', 'soap'] },
    m: { desc: 'ends with closed lips humming /m/', examples: ['jam', 'plum'] },
    n: { desc: 'ends with a humming /n/', examples: ['sun', 'moon'] },
    d: { desc: 'ends with a /d/ sound', examples: ['cloud', 'bird'] },
    b: { desc: 'ends with a /b/ sound', examples: ['cub', 'tub'] },
    k: { desc: 'ends with a crisp /k/ sound', examples: ['book', 'cake'] },
    l: { desc: 'ends with a smooth /l/ sound', examples: ['owl', 'bowl'] },
    s: { desc: 'ends with a plural /s/ or /z/ sound', examples: ['stars', 'bees'] },
  };

  const TWO_LETTER_ONSETS = new Set([
    'qu', 'st', 'tr', 'sn', 'cr', 'bl', 'sp', 'sl', 'fl', 'cl', 'gr', 'br', 'dr', 'fr', 'pr', 'pl', 'gl', 'sw', 'sk', 'sh', 'ch', 'th', 'wh',
  ]);
  const TWO_LETTER_CODAS = new Set([
    'ck', 'll', 'ss', 'ff', 'zz', 'sh', 'ch', 'th', 'ng', 'nk', 'mp', 'nt', 'nd', 'sk', 'st', 'lt', 'lk', 'lp', 'ft',
  ]);
  const VOWEL_TEAMS = new Set(['ee', 'ea', 'oo', 'ow', 'aw']);

  function pickSafeExample(examples, targetWord) {
    const lowerTarget = String(targetWord || '').toLowerCase();
    const safe = examples.find(
      (ex) => ex.toLowerCase() !== lowerTarget && !ex.toLowerCase().includes(lowerTarget) && !lowerTarget.includes(ex.toLowerCase())
    );
    return safe || examples[0];
  }

  function splitIntoPhonicsChunks(word) {
    const w = String(word || '').toLowerCase().trim();
    const chunks = [];
    let i = 0;
    while (i < w.length) {
      if (i + 3 === w.length && w.slice(i) === 'ing') {
        chunks.push('ing');
        i += 3;
        continue;
      }
      const pair = w.slice(i, i + 2);
      if (i === 0 && TWO_LETTER_ONSETS.has(pair)) {
        chunks.push(pair);
        i += 2;
      } else if (i + 2 === w.length && TWO_LETTER_CODAS.has(pair)) {
        chunks.push(pair);
        i += 2;
      } else if (VOWEL_TEAMS.has(pair) || pair === 'qu' || pair === 'ck' || pair === 'sh' || pair === 'ch' || pair === 'th' || pair === 'ph') {
        chunks.push(pair);
        i += 2;
      } else {
        chunks.push(w[i]);
        i += 1;
      }
    }
    return chunks;
  }

  function generatePhonicsHints(word, chunks) {
    const w = word.toLowerCase();
    const first = chunks[0] || w[0];
    const last = chunks[chunks.length - 1] || w[w.length - 1];
    const vowel = chunks.find((c) => VOWEL_TEAMS.has(c) || /^[aeiou]$/.test(c)) || (w.match(/[aeiou]/) || [''])[0];

    let tip1 = 'Tap Slow Phonics and focus closely on the very first sound you hear!';
    if (ONSET_ANALOGIES[first]) {
      const info = ONSET_ANALOGIES[first];
      const ex = pickSafeExample(info.examples, w);
      tip1 = `Listen to the beginning! It ${info.desc}, like '${ex}'.`;
    }

    let tip2 = `Count the boxes carefully — this word has ${w.length} letters in total.`;
    if (vowel && VOWEL_ANALOGIES[vowel]) {
      const info = VOWEL_ANALOGIES[vowel];
      const ex = pickSafeExample(info.examples, w);
      tip2 = `Now listen to the vowel sound — it has ${info.desc}, like '${ex}'.`;
    }

    let tip3 = 'Listen to the very last sound of the word and match it to the ending box!';
    if (CODA_ANALOGIES[last]) {
      const info = CODA_ANALOGIES[last];
      const ex = pickSafeExample(info.examples, w);
      tip3 = `Listen to the ending sound: ${info.desc}, like '${ex}'!`;
    }

    return [tip1, tip2, tip3];
  }

  function generateDistractors(word) {
    const w = word.toLowerCase();
    const used = new Set(w.split(''));
    const vowelPool = ['a', 'e', 'i', 'o', 'u'];
    const consonantPool = ['b', 'c', 'd', 'f', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'w'];
    const distractors = [];

    const unusedVowels = shuffleArray(vowelPool.filter((v) => !used.has(v)));
    if (unusedVowels.length > 0) distractors.push(unusedVowels[0]);

    const unusedConsonants = shuffleArray(consonantPool.filter((c) => !used.has(c)));
    const targetDistractorCount = w.length >= 7 ? 2 : w.length >= 5 ? 3 : 4;
    while (distractors.length < targetDistractorCount && unusedConsonants.length > 0) {
      distractors.push(unusedConsonants.shift());
    }
    return distractors;
  }

  function inferUnitVisuals(unitTitle, index) {
    const lower = String(unitTitle || '').toLowerCase();
    const accents = ['#f472b6', '#34d399', '#fbbf24', '#a78bfa', '#38bdf8'];
    let icon = '🌸';
    if (lower.includes('map') || lower.includes('explor')) icon = '🗺️';
    else if (lower.includes('frog') || lower.includes('blend')) icon = '🐸';
    else if (lower.includes('sunflower') || lower.includes('plant')) icon = '🌻';
    else if (lower.includes('animal') || lower.includes('vocabulary')) icon = '🐬';
    else if (lower.includes('digraph') || lower.includes('sh')) icon = '⛵';
    else if (lower.includes('ing')) icon = '✨';
    else if (lower.includes('plural')) icon = '🧺';
    else if (lower.includes('high-frequency')) icon = '📖';
    else if (lower.includes('academic')) icon = '🔍';
    else if (lower.includes('xx') || lower.includes('/ks/')) icon = '📦';
    return { icon, accent: accents[index % accents.length] };
  }

  // ---------- Math Logic Auto-Solver & Visual Diagram Engine (Never Reveals Answer) ----------
  function normalizeChineseNumbers(str) {
    const map = { '一': '1', '二': '2', '兩': '2', '三': '3', '四': '4', '五': '5', '六': '6', '七': '7', '八': '8', '九': '9', '十': '10' };
    return String(str || '').replace(/([一二兩三四五六七八九十])(?=[個人顆朵隻張本片盆條把])/g, (_, ch) => map[ch] || ch);
  }

  function inferMathAnswer(item) {
    if (item.answer !== undefined && item.answer !== null && item.answer !== '') {
      return Number(item.answer);
    }
    const text = normalizeChineseNumbers(String(item.question || item.prompt || '').replace(/\s+/g, ''));
    const M = '[個人顆朵隻張本片盆條把]';

    // 1. Lineup: 前面有 X 人 ... 後面有 Y 人 => X + Y + 1
    let m = text.match(/前面有(\d+)個?人.*?後面有(\d+)個?人/);
    if (m) return Number(m[1]) + Number(m[2]) + 1;

    // 2. Lineup: 第 X 個 ... 後面還有 Y 人 => X + Y
    m = text.match(/第(\d+)個.*?後面還有(\d+)個?人/);
    if (m) return Number(m[1]) + Number(m[2]);

    // 3. Give & Equal: X ... 給了 ... Y ... 一樣多 => X - 2*Y (MUST check before subtraction!)
    m = text.match(new RegExp(`(\\d+)${M}.*?給了[^\\d]*(\\d+)${M}.*?一樣多`));
    if (m) return Number(m[1]) - Number(m[2]) * 2;

    // 4. Compare + Total (more): X ... 比 ... 多 Y ... 一共/總共 => X + (X + Y)
    m = text.match(new RegExp(`(\\d+)${M}.*?比.*?多(\\d+)${M}.*?(?:一共|總共)`));
    if (m) {
      const a = Number(m[1]);
      const diff = Number(m[2]);
      return a + (a + diff);
    }

    // 5. Compare + Total (less): X ... 比 ... 少 Y ... 一共/總共 => X + (X - Y)
    m = text.match(new RegExp(`(\\d+)${M}.*?比.*?少(\\d+)${M}.*?(?:一共|總共)`));
    if (m) {
      const a = Number(m[1]);
      const diff = Number(m[2]);
      return a + Math.max(0, a - diff);
    }

    // 6. Addition: X ... 又[跳來/放進/長出/飛回來/游來/釣到/出生/種了] Y ... 總共/一共 => X + Y
    m = text.match(new RegExp(`(\\d+)${M}.*?又[^\\d]*(\\d+)${M}.*?(?:總共|一共)`));
    if (m) return Number(m[1]) + Number(m[2]);

    // 7. Subtraction: X ... [拿走/掉了/給了/孵出了/分給/賣掉/吹落了/飛走了/吃掉了] Y ... 還剩/還有幾 => X - Y
    m = text.match(new RegExp(`(\\d+)${M}.*?(?:拿走|掉了|給了|孵出了|分給|賣掉|吹落了|飛走了|吃掉了)[^\\d]*(\\d+)${M}.*?(?:還剩|還有幾)`));
    if (m) return Number(m[1]) - Number(m[2]);

    // Fallback: Parent Co-Learning Verification Mode
    return null;
  }

  function inferMathUnit(questionText) {
    const text = String(questionText || '');
    const m = text.match(/幾\s*([個人顆朵隻張本片盆條把元塊枝支])/);
    return m ? m[1] : '';
  }

  function inferObjectEmoji(text) {
    if (text.includes('青蛙')) return '🐸';
    if (text.includes('石頭')) return '🪨';
    if (text.includes('種子') || text.includes('葵花籽')) return '🌱';
    if (text.includes('葉子')) return '🍃';
    if (text.includes('花瓣') || text.includes('向日葵') || text.includes('花')) return '🌻';
    if (text.includes('小鳥')) return '🐦';
    if (text.includes('蛋')) return '🥚';
    if (text.includes('貼紙')) return '⭐';
    if (text.includes('海豚')) return '🐬';
    if (text.includes('蘋果')) return '🍎';
    if (text.includes('魚')) return '🐟';
    if (text.includes('刷子')) return '🖌️';
    if (text.includes('小象')) return '🐘';
    if (text.includes('糖果')) return '🍬';
    return '⭕';
  }

  function inferVisualHint(item) {
    if (item.visualHint) return item.visualHint;
    const text = normalizeChineseNumbers(String(item.question || item.prompt || '').replace(/\s+/g, ''));
    const M = '[個人顆朵隻張本片盆條把]';
    const emoji = inferObjectEmoji(text);

    // 1. Lineup
    let m = text.match(/前面有(\d+)個?人.*?後面有(\d+)個?人/);
    if (m) {
      return {
        type: 'lineup_sides',
        front: Number(m[1]),
        behind: Number(m[2]),
        caption: '左邊畫出前面的小朋友，中間圈出「小福自己」，右邊畫出後面的小朋友，從頭到尾一起數數看！',
      };
    }

    // 2. Give & Equal
    m = text.match(new RegExp(`(\\d+)${M}.*?給了[^\\d]*(\\d+)${M}.*?一樣多`));
    if (m) {
      return {
        type: 'give_equal',
        total: Number(m[1]),
        given: Number(m[2]),
        emoji,
        caption: '先看看給出去之後剩下多少（這就是兩人一樣多的數量），再把剛收到的退回去想想看！',
      };
    }

    // 3. Compare + Total
    m = text.match(new RegExp(`(\\d+)${M}.*?比.*?多(\\d+)${M}.*?(?:一共|總共)`));
    if (m) {
      const a = Number(m[1]);
      const diff = Number(m[2]);
      const isApple = text.includes('蘋果');
      const isFlower = text.includes('紅花') || text.includes('向日葵');
      return {
        type: 'compare_total',
        baseCount: a,
        extraCount: diff,
        firstLabel: isApple ? '紅蘋果' : isFlower ? '第一種花' : '第一位',
        secondLabel: isApple ? '青蘋果' : isFlower ? '第二種花' : '第二位',
        firstEmoji: isApple ? '🍎' : isFlower ? '🌺' : emoji,
        secondEmoji: isApple ? '🍏' : isFlower ? '🌼' : emoji,
        caption: '先看第二排（先畫跟第一排一樣多，再多畫出來），最後把兩排全部合起來數數看！',
      };
    }

    // 4. Addition
    m = text.match(new RegExp(`(\\d+)${M}.*?又[^\\d]*(\\d+)${M}.*?(?:總共|一共)`));
    if (m) {
      return {
        type: 'combine',
        groups: [
          { label: '原本的數量', count: Number(m[1]), emoji },
          { label: '又增加的數量', count: Number(m[2]), emoji },
        ],
        caption: '把兩組圖案合起來，從頭到尾點數看看！',
      };
    }

    // 5. Subtraction
    m = text.match(new RegExp(`(\\d+)${M}.*?(?:拿走|掉了|給了|孵出了|分給|賣掉|吹落了|飛走了|吃掉了)[^\\d]*(\\d+)${M}.*?(?:還剩|還有幾)`));
    if (m) {
      return {
        type: 'take_away',
        total: Number(m[1]),
        removed: Number(m[2]),
        emoji,
        caption: '先畫出原本全部的數量，把拿走／變少的部分劃掉，數數看還留著幾個！',
      };
    }

    return {
      type: 'generic_draw',
      keywords: item.keywords || [],
      caption: '打開「小小思考畫板」，把題目裡的關鍵數量畫成圈圈或圖案，和爸爸媽媽一起數數看！',
    };
  }

  // ---------- Normalize JSON Schema ----------
  function normalizeWeeklyData(raw, packMeta = {}) {
    const packId = packMeta.id || raw.bookmark_date || raw.week || 'default';
    const studentName = raw.student || raw.meta?.studentName || 'Flora';
    const weekLabel = raw.week ? `Week ${raw.week}` : (raw.meta?.weekLabel || 'Weekly Quest');
    const bookmark = raw.bookmark || '';
    const bookmarkDate = raw.bookmark_date || packMeta.date || '';
    const levels = [];

    if (Array.isArray(raw.english_phonics)) {
      raw.english_phonics.forEach((unitObj, uIdx) => {
        const unitTitle = unitObj.unit || `English Unit ${uIdx + 1}`;
        const codeMatch = unitTitle.match(/^([A-Za-z0-9]+)/);
        const unitCode = codeMatch ? codeMatch[1] : `E0${uIdx + 1}`;
        const { icon, accent } = inferUnitVisuals(unitTitle, uIdx);
        const words = Array.isArray(unitObj.words) ? unitObj.words : [];

        const questions = words.map((w) => {
          const cleanWord = String(w).trim().toLowerCase();
          const chunks = splitIntoPhonicsChunks(cleanWord);
          const slowPhonics = chunks.map((ch) => PHONEME_SPEECH_MAP[ch] || ch);
          const qId = packId === '2026-W52' ? `${unitCode}-${cleanWord}` : `${packId}-${unitCode}-${cleanWord}`;
          return {
            id: qId,
            word: cleanWord,
            phonemes: chunks,
            slowPhonics,
            emoji: icon,
            clue: unitObj.story_prompt || 'Listen carefully to the sounds and spell the word!',
            audioText: cleanWord,
            distractorLetters: generateDistractors(cleanWord),
            hints: generatePhonicsHints(cleanWord, chunks),
            _packId: packId,
            _packLabel: packMeta.label || weekLabel,
            _levelId: `${packId}::${unitCode}`,
            _mode: 'english',
            _unitTitle: unitTitle,
            _unitCode: unitCode,
          };
        });

        levels.push({
          id: `${packId}::${unitCode}`,
          mode: 'english',
          title: unitTitle,
          subtitle: unitObj.story_prompt || 'Listen to the sound and spell the word.',
          icon,
          accent,
          questions,
        });
      });
    }

    if (Array.isArray(raw.math_logic) && raw.math_logic.length > 0) {
      const mathLevelId = `${packId}::math-logic`;
      const mathQuestions = raw.math_logic.map((item, idx) => {
        const qText = item.question || item.prompt || '';
        const shortId = item.id || `M0${idx + 1}`;
        const qId = packId === '2026-W52' ? shortId : `${packId}-${shortId}`;
        return {
          id: qId,
          shortId,
          inputType: 'number',
          prompt: qText,
          answer: inferMathAnswer(item),
          unit: item.unit || inferMathUnit(qText),
          keywords: Array.isArray(item.keywords) ? item.keywords : [],
          stepsHint: Array.isArray(item.hint_steps) ? item.hint_steps : (item.stepsHint || []),
          visualHint: inferVisualHint(item),
          allowAnswerReveal: false, // Strictly enforced false per rules
          parentPrompt: item.parentPrompt || '請陪伴 Flora 一起圈出關鍵字、用畫板畫出圈圈，討論每一步的想法（不直接公布答案）！',
          _packId: packId,
          _packLabel: packMeta.label || weekLabel,
          _levelId: mathLevelId,
          _mode: 'math',
        };
      });

      levels.push({
        id: mathLevelId,
        mode: 'math',
        title: `本週數學邏輯大挑戰（${mathQuestions.map((q) => q.shortId).join('・')}）`,
        subtitle: '圈關鍵字、畫圖拆解思考，保留給爸爸媽媽一起討論！',
        icon: '🧩',
        accent: '#34d399',
        questions: mathQuestions,
      });
    }

    return {
      meta: {
        packId,
        projectName: 'Flora Study',
        appTitle: 'Flora Quest',
        studentName,
        weekLabel,
        bookmark,
        bookmarkDate,
      },
      levels,
    };
  }

  // ---------- Storage Helpers ----------
  function loadErrorLog() {
    try {
      const raw = localStorage.getItem(ERROR_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.errors === 'object') {
          return parsed;
        }
      }
    } catch (_) {
      // ignore
    }
    return {
      studentName: 'Flora',
      updatedAt: new Date().toISOString(),
      errors: {},
    };
  }

  function saveErrorLog() {
    state.errorLog.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(ERROR_STORAGE_KEY, JSON.stringify(state.errorLog));
    } catch (_) {
      // ignore
    }
    updateTopBarStats();
  }

  function recordError(question, wrongAttemptValue) {
    const existing = state.errorLog.errors[question.id] || {
      questionId: question.id,
      packId: question._packId,
      levelId: question._levelId,
      mode: question._mode,
      wrongCount: 0,
      resolved: false,
      lastWrongAt: null,
      wrongInputs: [],
    };
    existing.wrongCount += 1;
    existing.resolved = false;
    existing.lastWrongAt = new Date().toISOString();
    if (wrongAttemptValue !== undefined && wrongAttemptValue !== '') {
      existing.wrongInputs = [...existing.wrongInputs.slice(-4), String(wrongAttemptValue)];
    }
    state.errorLog.errors[question.id] = existing;
    saveErrorLog();
  }

  function markErrorResolved(questionId) {
    const entry = state.errorLog.errors[questionId];
    if (entry && !entry.resolved) {
      entry.resolved = true;
      entry.resolvedAt = new Date().toISOString();
      saveErrorLog();
    }
  }

  function getUnresolvedErrors() {
    return Object.values(state.errorLog.errors)
      .filter((e) => !e.resolved && state.questionIndex.has(e.questionId))
      .sort((a, b) => {
        if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
        return String(b.lastWrongAt || '').localeCompare(String(a.lastWrongAt || ''));
      });
  }

  function getAllTrackedErrors() {
    return Object.values(state.errorLog.errors)
      .filter((e) => state.questionIndex.has(e.questionId))
      .sort((a, b) => {
        if (a.resolved !== b.resolved) return a.resolved ? 1 : -1;
        if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
        return String(b.lastWrongAt || '').localeCompare(String(a.lastWrongAt || ''));
      });
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            stars: Number(parsed.stars) || 0,
            clearedLevels: Array.isArray(parsed.clearedLevels) ? parsed.clearedLevels : [],
          };
        }
      }
    } catch (_) {
      // ignore
    }
    return { stars: 0, clearedLevels: [] };
  }

  function saveProgress() {
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state.progress));
    } catch (_) {
      // ignore
    }
    updateTopBarStats();
  }

  function exportErrorLogJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      project: state.data?.meta?.projectName || 'Flora Study',
      activePack: state.activePackId || '',
      studentName: state.data?.meta?.studentName || 'Flora',
      unresolvedCount: getUnresolvedErrors().length,
      totalTrackedCount: Object.keys(state.errorLog.errors).length,
      errors: Object.values(state.errorLog.errors),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'error_log.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- Audio & Speech Helpers ----------
  let audioCtx = null;

  function playTone(freq, duration = 0.14, type = 'sine', gainValue = 0.08) {
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return;
      if (!audioCtx) audioCtx = new AudioContextCtor();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(gainValue, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {
      // optional
    }
  }

  function playSuccessChime() {
    playTone(523.25, 0.14, 'triangle', 0.1);
    setTimeout(() => playTone(659.25, 0.14, 'triangle', 0.1), 110);
    setTimeout(() => playTone(783.99, 0.24, 'triangle', 0.11), 220);
  }

  function playGentleTryAgain() {
    playTone(349.23, 0.15, 'sine', 0.07);
    setTimeout(() => playTone(311.13, 0.18, 'sine', 0.06), 130);
  }

  function speakEnglish(text, rate = 0.88) {
    if (!text) return;
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'en-US';
        utter.rate = rate;
        utter.pitch = 1.05;
        const voices = window.speechSynthesis.getVoices();
        const enVoice = voices.find((v) => /^en[-_]US/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang));
        if (enVoice) utter.voice = enVoice;
        window.speechSynthesis.speak(utter);
      } catch (_) {
        // ignore
      }
    }
  }

  function playSlowPhonicsSequence(question, chipEls) {
    const sounds = question.slowPhonics || question.phonemes || [question.audioText];
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {
        // ignore
      }
    }
    sounds.forEach((soundText, idx) => {
      setTimeout(() => {
        if (chipEls && chipEls[idx]) {
          chipEls.forEach((el) => el.classList.remove('speaking'));
          chipEls[idx].classList.add('speaking');
          setTimeout(() => chipEls[idx]?.classList.remove('speaking'), 550);
        }
        playTone(440 + idx * 65, 0.1, 'sine', 0.05);
        speakEnglish(soundText, 0.7);
      }, idx * 720);
    });
  }

  // ---------- UI Language & Top Bar ----------
  function setUiLanguage(lang) {
    state.uiLang = lang;
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
    if (lang === 'en') {
      appTitleEl.textContent = 'Flora Quest';
      appSubtitleEl.textContent = 'English Phonics Garden';
      btnHomeLabel.textContent = 'Home';
      btnErrorBookLabel.textContent = 'Review Log';
    } else {
      appTitleEl.textContent = state.data?.meta?.appTitle || 'Flora Quest';
      const subParts = [state.data?.meta?.weekLabel || 'Flora Study'];
      if (state.data?.meta?.bookmarkDate) subParts.push(state.data.meta.bookmarkDate);
      appSubtitleEl.textContent = subParts.join(' · ');
      btnHomeLabel.textContent = '首頁';
      btnErrorBookLabel.textContent = '錯題本';
    }
  }

  function updateTopBarStats() {
    starsCountEl.textContent = String(state.progress.stars);
    const unresolved = getUnresolvedErrors().length;
    errorBadgeEl.textContent = String(unresolved);
    btnHome.classList.toggle('hidden', state.view === 'home');
  }

  // ---------- Utilities ----------
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function shuffleArray(items) {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function highlightKeywordsHtml(prompt, keywords = []) {
    const candidates = [];
    keywords.forEach((kw) => {
      const clean = String(kw || '').trim();
      if (!clean) return;
      if (prompt.includes(clean)) {
        candidates.push(clean);
      } else {
        const parts = clean.split(/\s+/);
        if (parts.length >= 2) {
          const swapped = `${parts.slice(1).join(' ')}${parts[0]}`;
          const swappedSpaced = `${parts.slice(1).join(' ')} ${parts[0]}`;
          if (prompt.includes(swapped)) candidates.push(swapped);
          else if (prompt.includes(swappedSpaced)) candidates.push(swappedSpaced);
          else {
            parts.forEach((p) => {
              if (p.length >= 2 && prompt.includes(p)) candidates.push(p);
            });
          }
        }
      }
    });

    const uniqueSorted = [...new Set(candidates)].sort((a, b) => b.length - a.length);
    let html = escapeHtml(prompt);
    uniqueSorted.forEach((phrase) => {
      const safePhrase = escapeHtml(phrase);
      if (!safePhrase) return;
      html = html.split(safePhrase).join(`<mark class="kw-highlight">${safePhrase}</mark>`);
    });
    return html;
  }

  // ---------- Pack Switching & Local Import ----------
  function selectPack(packId) {
    const found = state.packs.find((p) => p.id === packId) || state.packs[0];
    if (!found) return;
    state.activePackId = found.id;
    state.data = found.normalized;
    try {
      localStorage.setItem(ACTIVE_PACK_KEY, found.id);
    } catch (_) {
      // ignore
    }
    renderHome();
  }

  function handleLocalJsonUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const id = file.name.replace(/\.json$/i, '') || `custom-${Date.now()}`;
        const label = `${parsed.bookmark_date || parsed.week || id} · ${parsed.bookmark || file.name}`;
        const normalized = normalizeWeeklyData(parsed, { id, label, date: parsed.bookmark_date || '' });
        const existingIdx = state.packs.findIndex((p) => p.id === id);
        const packEntry = { id, path: 'local', folder: 'imported', label, date: parsed.bookmark_date || '', normalized };
        if (existingIdx >= 0) state.packs[existingIdx] = packEntry;
        else state.packs.unshift(packEntry);

        normalized.levels.forEach((lvl) => {
          lvl.questions.forEach((q) => state.questionIndex.set(q.id, q));
        });
        selectPack(id);
      } catch (err) {
        alert(`JSON 格式解析失敗：${err.message}`);
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  // ---------- Render: Home Screen ----------
  function renderHome() {
    state.view = 'home';
    state.activeSession = null;
    setUiLanguage('zh');
    updateTopBarStats();

    const unresolved = getUnresolvedErrors();
    const enLevels = state.data.levels.filter((l) => l.mode === 'english');
    const mathLevels = state.data.levels.filter((l) => l.mode === 'math');
    const allMathQuestions = mathLevels.flatMap((l) => l.questions);
    const mathLevelId = mathLevels[0]?.id || '';

    mainEl.innerHTML = `
      <section class="hero-banner">
        <div class="hero-copy">
          <h2>Hi ${escapeHtml(state.data.meta.studentName || 'Flora')}! 準備好 ${escapeHtml(state.data.meta.weekLabel)} 的冒險了嗎？🌸</h2>
          <p>英文關卡是全英文 Phonics 聽音拼字，數學邏輯關卡一起圈關鍵字、畫圖拆解，保留給爸爸媽媽共學討論！</p>
          ${
            state.data.meta.bookmark
              ? `<div class="bookmark-pill">📖 ${escapeHtml(state.data.meta.bookmark)}${state.data.meta.bookmarkDate ? ` · ${escapeHtml(state.data.meta.bookmarkDate)}` : ''}</div>`
              : ''
          }
        </div>
        <div style="font-size: 64px; line-height: 1;" aria-hidden="true">🌈🦋</div>
      </section>

      ${
        state.packs.length > 0
          ? `
            <section class="pack-selector-card" aria-label="Curriculum pack selector">
              <div class="pack-selector-header">
                <h3 class="pack-selector-title">📚 切換教材進度（共 ${state.packs.length} 份 JSON 關卡包）</h3>
                <label class="touch-btn btn-ghost" style="cursor: pointer;">
                  <span aria-hidden="true">📂</span>
                  <span>匯入新 JSON</span>
                  <input id="input-import-json" type="file" accept=".json,application/json" style="display:none;">
                </label>
              </div>
              <div class="pack-pills" id="pack-pills">
                ${state.packs
                  .map((p) => {
                    const isActive = p.id === state.activePackId;
                    const errInPack = unresolved.filter((e) => e.packId === p.id).length;
                    const shortLabel = p.folder === 'myview1'
                      ? `📖 ${p.date || p.id}`
                      : `🌟 ${p.id}`;
                    return `
                      <button
                        class="pack-pill-btn ${isActive ? 'active' : ''}"
                        type="button"
                        data-pack-id="${escapeHtml(p.id)}"
                        title="${escapeHtml(p.label)}"
                      >
                        <span>${escapeHtml(shortLabel)}</span>
                        ${errInPack > 0 ? `<span class="count-badge" style="min-width:22px;height:22px;font-size:12px;">${errInPack}</span>` : ''}
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            </section>
          `
          : ''
      }

      <section class="review-banner ${unresolved.length === 0 ? 'empty' : ''}">
        <div class="review-banner-info">
          <div class="review-banner-icon" aria-hidden="true">${unresolved.length > 0 ? '🎯' : '🌟'}</div>
          <div>
            <h3 class="review-banner-title">
              ${unresolved.length > 0 ? `錯題複習特訓（跨週優先複習 ${unresolved.length} 題）` : '錯題複習特訓（目前全數過關！）'}
            </h3>
            <p class="review-banner-sub">
              ${unresolved.length > 0
                ? '所有教材裡答錯的題目 ID 都會優先排在這裡，再挑戰一次把它們變成星星吧！'
                : '太棒了！目前沒有待複習的錯題，快去挑戰下方關卡收集更多星星。'}
            </p>
          </div>
        </div>
        <button id="btn-start-review" class="touch-btn ${unresolved.length > 0 ? 'btn-primary' : 'btn-mint'}" type="button" ${unresolved.length === 0 ? 'disabled' : ''}>
          <span>${unresolved.length > 0 ? '開始複習特訓' : '目前沒有錯題'}</span>
          <span aria-hidden="true">→</span>
        </button>
      </section>

      <div class="section-heading">
        <h3>🎧 English Phonics World</h3>
        <span class="section-tag">100% English · Listen &amp; Spell</span>
      </div>
      <div class="level-grid" id="en-level-grid">
        ${enLevels.map((lvl) => renderLevelCardHtml(lvl)).join('')}
      </div>

      <div class="section-heading">
        <h3>🧩 數學邏輯思考花園</h3>
        <span class="section-tag">圈關鍵字 · 畫圖拆解 · 親子共學</span>
      </div>
      <div class="level-grid" id="math-level-grid">
        ${mathLevels.map((lvl) => renderLevelCardHtml(lvl)).join('')}
      </div>
      ${
        allMathQuestions.length > 0
          ? `
            <div class="math-quick-strip" aria-label="Quick select math logic question">
              ${allMathQuestions
                .map((q) => {
                  const hasErr = unresolved.some((e) => e.questionId === q.id);
                  return `
                    <button class="math-chip-btn" type="button" data-math-qid="${escapeHtml(q.id)}">
                      <span>${hasErr ? '🎯' : '🧩'}</span>
                      <span>直接挑戰 ${escapeHtml(q.shortId || q.id)}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          `
          : ''
      }
    `;

    const importInput = document.getElementById('input-import-json');
    if (importInput) {
      importInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (file) handleLocalJsonUpload(file);
      });
    }

    mainEl.querySelectorAll('.pack-pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const packId = btn.getAttribute('data-pack-id');
        selectPack(packId);
      });
    });

    const reviewBtn = document.getElementById('btn-start-review');
    if (reviewBtn && unresolved.length > 0) {
      reviewBtn.addEventListener('click', startReviewSession);
    }

    mainEl.querySelectorAll('.level-card').forEach((card) => {
      card.addEventListener('click', () => {
        const levelId = card.getAttribute('data-level-id');
        startLevelSession(levelId);
      });
    });

    mainEl.querySelectorAll('.math-chip-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qId = btn.getAttribute('data-math-qid');
        if (mathLevelId) startLevelSession(mathLevelId, qId);
      });
    });
  }

  function renderLevelCardHtml(level) {
    const isCleared = state.progress.clearedLevels.includes(level.id);
    const pendingInLevel = getUnresolvedErrors().filter((e) => e.levelId === level.id).length;
    const isEn = level.mode === 'english';
    const statusLabel = isCleared
      ? (isEn ? 'Cleared ⭐' : '已通關 ⭐')
      : (isEn ? 'Play Now' : '開始挑戰');
    const countLabel = isEn
      ? `${level.questions.length} Phonics Words`
      : `${level.questions.length} 道思考題`;
    const reviewHint = pendingInLevel > 0
      ? (isEn ? `• ${pendingInLevel} to review` : `• ${pendingInLevel} 題待複習`)
      : '';

    return `
      <button class="level-card" type="button" data-level-id="${escapeHtml(level.id)}" style="--card-accent: ${escapeHtml(level.accent || '#ec4899')}">
        <div class="level-card-top">
          <div class="level-icon" aria-hidden="true">${escapeHtml(level.icon || '🌸')}</div>
          <span class="level-status-pill ${isCleared ? 'cleared' : ''}">${statusLabel}</span>
        </div>
        <h4 class="level-title">${escapeHtml(level.title)}</h4>
        <p class="level-sub">${escapeHtml(level.subtitle)}</p>
        <div class="level-meta-row">
          <span>${countLabel} ${reviewHint}</span>
          <span>${isEn ? 'Start →' : '進入關卡 →'}</span>
        </div>
      </button>
    `;
  }

  // ---------- Session Lifecycle ----------
  function startLevelSession(levelId, startQuestionId = null) {
    const level = state.data.levels.find((l) => l.id === levelId);
    if (!level) return;

    let orderedQuestions;
    if (startQuestionId) {
      const targetIdx = level.questions.findIndex((q) => q.id === startQuestionId);
      if (targetIdx >= 0) {
        orderedQuestions = [
          ...level.questions.slice(targetIdx),
          ...level.questions.slice(0, targetIdx),
        ];
      } else {
        orderedQuestions = [...level.questions];
      }
    } else {
      const unresolvedSet = new Set(getUnresolvedErrors().map((e) => e.questionId));
      orderedQuestions = [...level.questions].sort((a, b) => {
        const aErr = unresolvedSet.has(a.id) ? 1 : 0;
        const bErr = unresolvedSet.has(b.id) ? 1 : 0;
        return bErr - aErr;
      });
    }

    state.view = 'play';
    state.activeSession = {
      isReview: false,
      levelId: level.id,
      title: level.title,
      mode: level.mode,
      questions: orderedQuestions,
      currentIndex: 0,
      earnedStars: 0,
      questionState: null,
    };
    initCurrentQuestionState();
    renderPlayStage();
  }

  function startReviewSession() {
    const unresolved = getUnresolvedErrors();
    if (unresolved.length === 0) return;
    const questions = unresolved
      .map((entry) => state.questionIndex.get(entry.questionId))
      .filter(Boolean);

    state.view = 'play';
    state.activeSession = {
      isReview: true,
      levelId: 'review-mission',
      title: '錯題複習特訓',
      mode: 'mixed',
      questions,
      currentIndex: 0,
      earnedStars: 0,
      questionState: null,
    };
    initCurrentQuestionState();
    renderPlayStage();
  }

  function initCurrentQuestionState() {
    const session = state.activeSession;
    const q = session.questions[session.currentIndex];
    if (!q) return;

    if (q._mode === 'english') {
      const targetLetters = q.word.toLowerCase().split('');
      const distractors = (q.distractorLetters || ['m', 's', 'r']).map((c) => c.toLowerCase());
      const bank = shuffleArray([...targetLetters, ...distractors]).map((letter, idx) => ({
        tileId: `tile-${idx}-${letter}`,
        letter,
        used: false,
      }));
      session.questionState = {
        slots: Array(targetLetters.length).fill(null),
        bank,
        attempts: 0,
        hintLevel: 0,
        solved: false,
        feedbackType: null,
        feedbackMessage: '',
      };
    } else {
      session.questionState = {
        inputValue: '',
        attempts: 0,
        activeScaffoldTab: 'keywords',
        revealedSteps: 1,
        showScratchpad: false,
        awaitingParentConfirm: false,
        solved: false,
        feedbackType: null,
      };
    }
  }

  function advanceToNextQuestion() {
    const session = state.activeSession;
    if (session.currentIndex + 1 < session.questions.length) {
      session.currentIndex += 1;
      initCurrentQuestionState();
      renderPlayStage();
    } else {
      finishSession();
    }
  }

  function finishSession() {
    const session = state.activeSession;
    state.view = 'complete';
    if (!session.isReview && !state.progress.clearedLevels.includes(session.levelId)) {
      state.progress.clearedLevels.push(session.levelId);
      saveProgress();
    }
    const isEn = !session.isReview && session.mode === 'english';
    setUiLanguage(isEn ? 'en' : 'zh');
    updateTopBarStats();
    playSuccessChime();

    mainEl.innerHTML = `
      <section class="stage-card complete-card">
        <div class="complete-trophy" aria-hidden="true">🏆✨</div>
        <h2 class="complete-title">
          ${isEn ? `Amazing Job, ${escapeHtml(state.data.meta.studentName)}!` : `太棒了，${escapeHtml(state.data.meta.studentName)} 通關成功！`}
        </h2>
        <p class="complete-sub">
          ${isEn
            ? `You completed "${escapeHtml(session.title)}" and earned ${session.earnedStars} stars!`
            : `你完成了「${escapeHtml(session.title)}」，收集了 ${session.earnedStars} 顆閃亮星星！`}
        </p>
        <div class="action-row">
          <button id="btn-complete-home" class="touch-btn btn-primary" type="button">
            <span>${isEn ? 'Back to Map' : '回到冒險地圖'}</span>
          </button>
          <button id="btn-complete-replay" class="touch-btn btn-secondary" type="button">
            <span>${isEn ? 'Play Again' : '再玩一次'}</span>
          </button>
        </div>
      </section>
    `;

    document.getElementById('btn-complete-home').addEventListener('click', renderHome);
    document.getElementById('btn-complete-replay').addEventListener('click', () => {
      if (session.isReview) {
        if (getUnresolvedErrors().length > 0) startReviewSession();
        else renderHome();
      } else {
        startLevelSession(session.levelId);
      }
    });
  }

  // ---------- Render: Play Stage ----------
  function renderPlayStage() {
    const session = state.activeSession;
    const question = session.questions[session.currentIndex];
    if (!question) {
      renderHome();
      return;
    }

    const isEn = question._mode === 'english';
    setUiLanguage(isEn ? 'en' : 'zh');
    updateTopBarStats();

    if (isEn) {
      renderEnglishPhonicsStage(session, question);
    } else {
      renderMathLogicStage(session, question);
    }
  }

  // ---------- English Phonics Stage (100% English, NO full-word hints) ----------
  function renderEnglishPhonicsStage(session, q) {
    const qs = session.questionState;
    const total = session.questions.length;
    const pct = Math.round(((session.currentIndex + (qs.solved ? 1 : 0)) / total) * 100);
    const phonemes = q.slowPhonics || q.phonemes || [];
    const filledCount = qs.slots.filter(Boolean).length;
    const isAllFilled = filledCount === qs.slots.length;
    const hints = q.hints || ['Listen closely to each sound and try again!'];
    const currentHintText = hints[Math.min(Math.max(qs.hintLevel - 1, 0), hints.length - 1)];

    mainEl.innerHTML = `
      <section id="phonics-stage" class="stage-card">
        <div class="stage-header">
          <div class="stage-title-group">
            <span class="stage-badge ${session.isReview ? 'review-tag' : ''}">
              ${session.isReview ? `🎯 Priority Review · ${escapeHtml(q._unitTitle || 'Phonics')}` : `🎧 ${escapeHtml(session.title)}`}
            </span>
          </div>
          <div class="progress-wrap">
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%"></div>
            </div>
            <span class="progress-text">Word ${session.currentIndex + 1} / ${total}</span>
          </div>
        </div>

        <div class="phonics-hero">
          <div class="phonics-emoji" aria-hidden="true">${escapeHtml(q.emoji || '🌸')}</div>
          <p class="phonics-clue">${escapeHtml(q.clue)}</p>

          <div class="audio-controls">
            <button id="btn-listen-word" class="touch-btn btn-primary" type="button">
              <span aria-hidden="true">🔊</span>
              <span>Listen to Word</span>
            </button>
            <button id="btn-slow-phonics" class="touch-btn btn-secondary" type="button">
              <span aria-hidden="true">🐢</span>
              <span>Slow Phonics</span>
            </button>
          </div>

          <div class="phoneme-bubbles" aria-label="Sound parts">
            ${phonemes
              .map(
                (_, idx) => `
                  <button class="phoneme-chip" type="button" data-phoneme-idx="${idx}">
                    <span aria-hidden="true">🎵</span>
                    <span>Sound ${idx + 1}</span>
                  </button>
                `
              )
              .join('')}
          </div>
        </div>

        <div class="spell-slots" aria-label="Spelling slots">
          ${qs.slots
            .map((tileId, idx) => {
              const tile = qs.bank.find((t) => t.tileId === tileId);
              const cls = qs.solved ? 'filled correct' : tile ? 'filled' : '';
              return `
                <button class="letter-slot ${cls}" type="button" data-slot-idx="${idx}" ${qs.solved ? 'disabled' : ''} aria-label="Letter slot ${idx + 1}">
                  ${tile ? escapeHtml(tile.letter) : ''}
                </button>
              `;
            })
            .join('')}
        </div>

        <p class="letter-bank-label">Tap the letter tiles to build the ${qs.slots.length}-letter word you hear:</p>
        <div class="letter-bank">
          ${qs.bank
            .map(
              (tile) => `
                <button
                  class="letter-tile ${tile.used ? 'used' : ''}"
                  type="button"
                  data-tile-id="${escapeHtml(tile.tileId)}"
                  ${tile.used || qs.solved ? 'disabled' : ''}
                >
                  ${escapeHtml(tile.letter)}
                </button>
              `
            )
            .join('')}
        </div>

        <div class="action-row">
          ${
            qs.solved
              ? `
                <button id="btn-next-question" class="touch-btn btn-mint" type="button">
                  <span>${session.currentIndex + 1 < total ? 'Next Word' : 'Finish Level'}</span>
                  <span aria-hidden="true">→</span>
                </button>
              `
              : `
                <button id="btn-en-backspace" class="touch-btn btn-ghost" type="button" ${filledCount === 0 ? 'disabled' : ''}>
                  <span aria-hidden="true">⌫</span>
                  <span>Backspace</span>
                </button>
                <button id="btn-en-clear" class="touch-btn btn-ghost" type="button" ${filledCount === 0 ? 'disabled' : ''}>
                  <span aria-hidden="true">↺</span>
                  <span>Clear</span>
                </button>
                <button id="btn-en-check" class="touch-btn btn-mint" type="button" ${!isAllFilled ? 'disabled' : ''}>
                  <span aria-hidden="true">✨</span>
                  <span>Check Spelling</span>
                </button>
              `
          }
        </div>

        ${
          qs.feedbackType === 'success'
            ? `
              <div class="feedback-box success" role="status">
                <h3 class="feedback-title">🎉 Super Speller, ${escapeHtml(state.data.meta.studentName)}!</h3>
                <p class="feedback-text">${escapeHtml(qs.feedbackMessage)}</p>
              </div>
            `
            : ''
        }

        ${
          qs.feedbackType === 'hint'
            ? `
              <div class="feedback-box hint" role="status">
                <h3 class="feedback-title">🎧 Listen &amp; Try Again!</h3>
                <p class="feedback-text">${escapeHtml(qs.feedbackMessage)}</p>
                <p class="feedback-text"><strong>Phonics Tip ${Math.min(qs.hintLevel, hints.length)} of ${hints.length}:</strong> ${escapeHtml(currentHintText)}</p>
                <div class="action-row" style="justify-content: flex-start;">
                  <button id="btn-hint-replay" class="touch-btn btn-amber" type="button">
                    <span aria-hidden="true">🐢</span>
                    <span>Hear Slow Sounds</span>
                  </button>
                  ${
                    qs.hintLevel < hints.length
                      ? `
                        <button id="btn-more-phonics-tip" class="touch-btn btn-ghost" type="button">
                          <span aria-hidden="true">💡</span>
                          <span>Next Phonics Tip</span>
                        </button>
                      `
                      : ''
                  }
                </div>
              </div>
            `
            : ''
        }
      </section>
    `;

    const chipEls = Array.from(mainEl.querySelectorAll('.phoneme-chip'));

    document.getElementById('btn-listen-word').addEventListener('click', () => {
      playTone(520, 0.08, 'sine', 0.05);
      speakEnglish(q.audioText || q.word, 0.88);
    });

    document.getElementById('btn-slow-phonics').addEventListener('click', () => {
      playSlowPhonicsSequence(q, chipEls);
    });

    chipEls.forEach((chip) => {
      chip.addEventListener('click', () => {
        const idx = Number(chip.getAttribute('data-phoneme-idx'));
        chip.classList.add('speaking');
        setTimeout(() => chip.classList.remove('speaking'), 500);
        playTone(460 + idx * 60, 0.08, 'sine', 0.05);
        speakEnglish(phonemes[idx], 0.68);
      });
    });

    mainEl.querySelectorAll('.letter-tile').forEach((tileBtn) => {
      tileBtn.addEventListener('click', () => {
        const tileId = tileBtn.getAttribute('data-tile-id');
        const emptyIdx = qs.slots.findIndex((s) => s === null);
        if (emptyIdx === -1) return;
        const tile = qs.bank.find((t) => t.tileId === tileId);
        if (!tile || tile.used) return;
        tile.used = true;
        qs.slots[emptyIdx] = tileId;
        playTone(580, 0.07, 'triangle', 0.06);
        renderPlayStage();
      });
    });

    mainEl.querySelectorAll('.letter-slot').forEach((slotBtn) => {
      slotBtn.addEventListener('click', () => {
        const slotIdx = Number(slotBtn.getAttribute('data-slot-idx'));
        const tileId = qs.slots[slotIdx];
        if (!tileId) return;
        const tile = qs.bank.find((t) => t.tileId === tileId);
        if (tile) tile.used = false;
        qs.slots[slotIdx] = null;
        playTone(400, 0.06, 'sine', 0.05);
        renderPlayStage();
      });
    });

    const backspaceBtn = document.getElementById('btn-en-backspace');
    if (backspaceBtn) {
      backspaceBtn.addEventListener('click', () => {
        for (let i = qs.slots.length - 1; i >= 0; i -= 1) {
          if (qs.slots[i]) {
            const tile = qs.bank.find((t) => t.tileId === qs.slots[i]);
            if (tile) tile.used = false;
            qs.slots[i] = null;
            break;
          }
        }
        renderPlayStage();
      });
    }

    const clearBtn = document.getElementById('btn-en-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        qs.slots = qs.slots.map(() => null);
        qs.bank.forEach((t) => {
          t.used = false;
        });
        renderPlayStage();
      });
    }

    const checkBtn = document.getElementById('btn-en-check');
    if (checkBtn) {
      checkBtn.addEventListener('click', () => handleEnglishCheck(session, q));
    }

    const nextBtn = document.getElementById('btn-next-question');
    if (nextBtn) {
      nextBtn.addEventListener('click', advanceToNextQuestion);
    }

    const hintReplayBtn = document.getElementById('btn-hint-replay');
    if (hintReplayBtn) {
      hintReplayBtn.addEventListener('click', () => playSlowPhonicsSequence(q, chipEls));
    }

    const moreTipBtn = document.getElementById('btn-more-phonics-tip');
    if (moreTipBtn) {
      moreTipBtn.addEventListener('click', () => {
        qs.hintLevel = Math.min(qs.hintLevel + 1, hints.length);
        renderPlayStage();
      });
    }
  }

  function handleEnglishCheck(session, q) {
    const qs = session.questionState;
    const spelled = qs.slots
      .map((tileId) => qs.bank.find((t) => t.tileId === tileId)?.letter || '')
      .join('')
      .toLowerCase();
    const target = q.word.toLowerCase();

    if (spelled === target) {
      qs.solved = true;
      qs.feedbackType = 'success';
      qs.feedbackMessage = 'Awesome listening! You matched every sound and earned a shiny star!';
      session.earnedStars += 1;
      state.progress.stars += 1;
      saveProgress();
      if (session.isReview) {
        markErrorResolved(q.id);
      }
      playSuccessChime();
      speakEnglish(`Great job! ${q.audioText || q.word}!`, 0.92);
      renderPlayStage();
    } else {
      qs.attempts += 1;
      qs.hintLevel = Math.min(qs.hintLevel + 1, (q.hints || []).length || 1);
      qs.feedbackType = 'hint';

      let matchedPositions = 0;
      for (let i = 0; i < target.length; i += 1) {
        if (spelled[i] === target[i]) matchedPositions += 1;
      }
      qs.feedbackMessage =
        matchedPositions > 0
          ? `Nice try! ${matchedPositions} of ${target.length} sounds are in the right spot. Listen carefully and adjust the other sounds!`
          : 'Good effort! Tap Slow Phonics to listen to each sound from start to finish.';

      recordError(q, spelled);
      playGentleTryAgain();
      renderPlayStage();
      const stageEl = document.getElementById('phonics-stage');
      if (stageEl) {
        stageEl.classList.add('shake');
        setTimeout(() => stageEl.classList.remove('shake'), 400);
      }
    }
  }

  // ---------- Math Logic Stage (NO direct reveal-answer button; Scaffolding Hints + Scratchpad) ----------
  function renderMathLogicStage(session, q) {
    const qs = session.questionState;
    const total = session.questions.length;
    const pct = Math.round(((session.currentIndex + (qs.solved ? 1 : 0)) / total) * 100);
    const shouldHighlightPrompt = qs.feedbackType === 'hint';
    const promptHtml = shouldHighlightPrompt
      ? highlightKeywordsHtml(q.prompt, q.keywords)
      : escapeHtml(q.prompt);

    const canSubmit = qs.inputValue.trim().length > 0;
    const displayTag = q.shortId || q.id;

    mainEl.innerHTML = `
      <section id="math-stage" class="stage-card">
        <div class="stage-header">
          <div class="stage-title-group">
            <span class="stage-badge ${session.isReview ? 'review-tag' : 'math-tag'}">
              ${session.isReview ? `🎯 錯題複習特訓 · ${escapeHtml(q.id)}` : `🧩 數學邏輯 · ${escapeHtml(displayTag)}`}
            </span>
          </div>
          <div class="progress-wrap">
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%"></div>
            </div>
            <span class="progress-text">第 ${session.currentIndex + 1} / ${total} 題</span>
          </div>
        </div>

        <div class="math-prompt-box">
          <p class="math-prompt-text">${promptHtml}</p>
        </div>

        <div class="math-answer-area">
          ${renderNumberInputHtml(q, qs)}
        </div>

        <div class="action-row">
          ${
            qs.solved
              ? `
                <button id="btn-next-question" class="touch-btn btn-mint" type="button">
                  <span>${session.currentIndex + 1 < total ? '下一題' : '完成關卡'}</span>
                  <span aria-hidden="true">→</span>
                </button>
              `
              : `
                <button id="btn-toggle-scratchpad" class="touch-btn btn-secondary" type="button">
                  <span aria-hidden="true">✏️</span>
                  <span>${qs.showScratchpad ? '收起思考畫板' : '打開思考畫板'}</span>
                </button>
                <button id="btn-math-check" class="touch-btn btn-mint" type="button" ${!canSubmit ? 'disabled' : ''}>
                  <span aria-hidden="true">✅</span>
                  <span>送出答案</span>
                </button>
              `
          }
        </div>

        ${qs.showScratchpad ? renderScratchpadHtml() : ''}

        ${
          qs.awaitingParentConfirm && !qs.solved
            ? `
              <div class="parent-verify-card" role="status">
                <h3 class="feedback-title">👨‍👩‍👧 親子共學確認（無預設標準答案題）</h3>
                <p class="feedback-text">
                  ${escapeHtml(state.data.meta.studentName)} 填的答案是 <strong>${escapeHtml(qs.inputValue)} ${escapeHtml(q.unit || '')}</strong>！請爸爸媽媽聽聽她的想法後再確認：
                </p>
                <div class="action-row" style="justify-content: flex-start;">
                  <button id="btn-parent-correct" class="touch-btn btn-mint" type="button">
                    <span>✅ 想法正確，過關！</span>
                  </button>
                  <button id="btn-parent-hint" class="touch-btn btn-amber" type="button">
                    <span>💡 還差一點，一起看提示</span>
                  </button>
                </div>
              </div>
            `
            : ''
        }

        ${
          qs.feedbackType === 'success'
            ? `
              <div class="feedback-box success" role="status">
                <h3 class="feedback-title">🌟 答對了！${escapeHtml(state.data.meta.studentName)} 邏輯超清楚！</h3>
                <p class="feedback-text">你靠自己思考解出 ${escapeHtml(displayTag)}，獲得 1 顆星星！可以和爸爸媽媽分享你是怎麼畫圖想出來的喔！</p>
              </div>
            `
            : ''
        }

        ${qs.feedbackType === 'hint' ? renderMathScaffoldingHtml(q, qs) : ''}
      </section>
    `;

    if (!qs.solved) {
      mainEl.querySelectorAll('.num-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.getAttribute('data-num');
          if (val === 'clear') {
            qs.inputValue = '';
          } else if (val === 'back') {
            qs.inputValue = qs.inputValue.slice(0, -1);
          } else if (qs.inputValue.length < 3) {
            qs.inputValue += val;
          }
          qs.awaitingParentConfirm = false;
          playTone(500, 0.05, 'sine', 0.05);
          renderPlayStage();
        });
      });
    }

    const scratchToggle = document.getElementById('btn-toggle-scratchpad');
    if (scratchToggle) {
      scratchToggle.addEventListener('click', () => {
        qs.showScratchpad = !qs.showScratchpad;
        renderPlayStage();
      });
    }

    const mathCheckBtn = document.getElementById('btn-math-check');
    if (mathCheckBtn) {
      mathCheckBtn.addEventListener('click', () => handleMathCheck(session, q));
    }

    const parentCorrectBtn = document.getElementById('btn-parent-correct');
    if (parentCorrectBtn) {
      parentCorrectBtn.addEventListener('click', () => markMathSolved(session, q));
    }

    const parentHintBtn = document.getElementById('btn-parent-hint');
    if (parentHintBtn) {
      parentHintBtn.addEventListener('click', () => markMathWrong(session, q, qs.inputValue));
    }

    const nextBtn = document.getElementById('btn-next-question');
    if (nextBtn) {
      nextBtn.addEventListener('click', advanceToNextQuestion);
    }

    mainEl.querySelectorAll('.scaffold-tab-btn').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        qs.activeScaffoldTab = tabBtn.getAttribute('data-tab');
        renderPlayStage();
      });
    });

    const moreStepBtn = document.getElementById('btn-next-step-hint');
    if (moreStepBtn) {
      moreStepBtn.addEventListener('click', () => {
        qs.revealedSteps = Math.min(qs.revealedSteps + 1, (q.stepsHint || []).length);
        renderPlayStage();
      });
    }

    if (qs.showScratchpad) {
      initScratchpadCanvas();
    }
  }

  function renderNumberInputHtml(q, qs) {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'];
    return `
      <div class="number-display" aria-label="Entered answer">
        <span>${qs.inputValue ? escapeHtml(qs.inputValue) : '?'}</span>
        ${q.unit ? `<span class="number-display-unit">${escapeHtml(q.unit)}</span>` : ''}
      </div>
      ${
        qs.solved
          ? ''
          : `
            <div class="numpad-grid">
              ${keys
                .map((k) => {
                  const isAction = k === 'clear' || k === 'back';
                  const label = k === 'clear' ? '清除' : k === 'back' ? '⌫' : k;
                  return `
                    <button class="num-btn ${isAction ? 'num-action' : ''}" type="button" data-num="${k}">
                      ${label}
                    </button>
                  `;
                })
                .join('')}
            </div>
          `
      }
    `;
  }

  function renderMathScaffoldingHtml(q, qs) {
    const tab = qs.activeScaffoldTab;
    const steps = q.stepsHint || [];
    const shownSteps = steps.slice(0, qs.revealedSteps);

    let panelHtml = '';
    if (tab === 'keywords') {
      panelHtml = `
        <p class="feedback-text" style="margin-bottom: 6px;">
          上面題目已經幫你把重要線索亮起來了！一起念出這些關鍵字：
        </p>
        <div class="keyword-chips">
          ${(q.keywords || []).map((kw) => `<span class="keyword-chip">🖍️ ${escapeHtml(kw)}</span>`).join('')}
        </div>
      `;
    } else if (tab === 'visual') {
      panelHtml = renderVisualHintHtml(q.visualHint);
    } else {
      panelHtml = `
        <ol class="steps-list">
          ${shownSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
        </ol>
        ${
          qs.revealedSteps < steps.length
            ? `
              <div style="margin-top: 12px;">
                <button id="btn-next-step-hint" class="touch-btn btn-amber" type="button">
                  <span aria-hidden="true">🧩</span>
                  <span>看下一個拆解提示（${qs.revealedSteps}/${steps.length}）</span>
                </button>
              </div>
            `
            : ''
        }
      `;
    }

    return `
      <div class="feedback-box hint" role="status">
        <h3 class="feedback-title">💡 先別急，我們一起圈關鍵字、畫圖想一想！</h3>
        <p class="feedback-text">這題還差一點點就想通了！這裡不會直接公布答案，先看看提示，也可以找爸爸媽媽一起討論喔。</p>

        <div class="scaffold-tabs" role="tablist">
          <button class="scaffold-tab-btn ${tab === 'keywords' ? 'active' : ''}" type="button" data-tab="keywords">
            🖍️ 圈關鍵字
          </button>
          <button class="scaffold-tab-btn ${tab === 'visual' ? 'active' : ''}" type="button" data-tab="visual">
            🎨 畫圖提示
          </button>
          <button class="scaffold-tab-btn ${tab === 'steps' ? 'active' : ''}" type="button" data-tab="steps">
            🧩 拆解提示
          </button>
        </div>

        <div class="scaffold-panel">
          ${panelHtml}
        </div>

        <div class="parent-colearn-card">
          <span style="font-size: 28px; line-height: 1;" aria-hidden="true">👨‍👩‍👧</span>
          <div>
            <strong>家長共學小提醒（保留思考空間，不直接給答案）</strong>
            <span>${escapeHtml(q.parentPrompt)}</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderVisualHintHtml(vh) {
    if (!vh) {
      return '<p class="feedback-text">試著打開「思考畫板」，把題目裡的數量畫成圈圈數數看！</p>';
    }

    if (vh.type === 'lineup_sides') {
      const frontHtml = Array(vh.front).fill('<span>🧒</span>').join('');
      const behindHtml = Array(vh.behind).fill('<span>🧒</span>').join('');
      return `
        <div class="visual-diagram">
          <div class="visual-row">
            <span class="visual-row-label">排隊隊伍</span>
            <div class="emoji-strip">
              ${frontHtml}
              <span class="emoji-self">👧 小福自己</span>
              ${behindHtml}
            </div>
          </div>
          <p class="feedback-text">✨ ${escapeHtml(vh.caption)}</p>
        </div>
      `;
    }

    if (vh.type === 'compare_total') {
      return `
        <div class="visual-diagram">
          <div class="visual-row">
            <span class="visual-row-label">${escapeHtml(vh.firstLabel)}</span>
            <div class="emoji-strip">${Array(vh.baseCount).fill(escapeHtml(vh.firstEmoji)).join(' ')}</div>
          </div>
          <div class="visual-row">
            <span class="visual-row-label">${escapeHtml(vh.secondLabel)}</span>
            <div class="emoji-strip">
              ${Array(vh.baseCount).fill(escapeHtml(vh.secondEmoji)).join(' ')}
              <span class="visual-pill-highlight">再多畫 ${vh.extraCount} 個：${Array(vh.extraCount).fill(escapeHtml(vh.secondEmoji)).join(' ')}</span>
            </div>
          </div>
          <p class="feedback-text">✨ ${escapeHtml(vh.caption)}</p>
        </div>
      `;
    }

    if (vh.type === 'give_equal') {
      const remainVisual = Math.max(0, vh.total - vh.given);
      return `
        <div class="visual-diagram">
          <div class="visual-row">
            <span class="visual-row-label">原本的數量</span>
            <div class="emoji-strip">
              ${Array(remainVisual).fill(escapeHtml(vh.emoji)).join(' ')}
              <span class="visual-pill-highlight">給出去：${Array(vh.given).fill(escapeHtml(vh.emoji)).join(' ')} ➔</span>
            </div>
          </div>
          <div class="visual-row">
            <span class="visual-row-label">倒推想想看</span>
            <strong>現在兩個人一樣多 ⚖️ → 把剛拿到的 ${vh.given} 個退回去 ⬅️</strong>
          </div>
          <p class="feedback-text">✨ ${escapeHtml(vh.caption)}</p>
        </div>
      `;
    }

    if (vh.type === 'combine') {
      return `
        <div class="visual-diagram">
          ${(vh.groups || [])
            .map(
              (g) => `
                <div class="visual-row">
                  <span class="visual-row-label">${escapeHtml(g.label)}</span>
                  <div class="emoji-strip">${Array(g.count).fill(escapeHtml(g.emoji)).join(' ')}</div>
                </div>
              `
            )
            .join('')}
          <p class="feedback-text">✨ ${escapeHtml(vh.caption || '')}</p>
        </div>
      `;
    }

    if (vh.type === 'take_away') {
      const remainVisual = Math.max(0, vh.total - vh.removed);
      const items = [];
      for (let i = 0; i < vh.total; i += 1) {
        if (i >= remainVisual) {
          items.push(`<span class="emoji-crossed" title="劃掉">${escapeHtml(vh.emoji)}</span>`);
        } else {
          items.push(`<span>${escapeHtml(vh.emoji)}</span>`);
        }
      }
      return `
        <div class="visual-diagram">
          <div class="visual-row">
            <span class="visual-row-label">全部畫出來</span>
            <div class="emoji-strip">${items.join('')}</div>
          </div>
          <p class="feedback-text">✨ ${escapeHtml(vh.caption || '')}</p>
        </div>
      `;
    }

    return `
      <div class="visual-diagram">
        <div class="keyword-chips">
          ${(vh.keywords || []).map((k) => `<span class="keyword-chip">✏️ ${escapeHtml(k)}</span>`).join('')}
        </div>
        <p class="feedback-text">✨ ${escapeHtml(vh.caption || '打開「思考畫板」畫畫看吧！')}</p>
      </div>
    `;
  }

  function handleMathCheck(session, q) {
    const qs = session.questionState;
    const submitted = Number(qs.inputValue);
    if (!Number.isFinite(submitted)) return;

    if (q.answer === null || q.answer === undefined) {
      qs.awaitingParentConfirm = true;
      renderPlayStage();
      return;
    }

    if (submitted === Number(q.answer)) {
      markMathSolved(session, q);
    } else {
      markMathWrong(session, q, submitted);
    }
  }

  function markMathSolved(session, q) {
    const qs = session.questionState;
    qs.solved = true;
    qs.awaitingParentConfirm = false;
    qs.feedbackType = 'success';
    session.earnedStars += 1;
    state.progress.stars += 1;
    saveProgress();
    if (session.isReview) {
      markErrorResolved(q.id);
    }
    playSuccessChime();
    renderPlayStage();
  }

  function markMathWrong(session, q, submitted) {
    const qs = session.questionState;
    qs.attempts += 1;
    qs.awaitingParentConfirm = false;
    qs.feedbackType = 'hint';
    if (qs.attempts === 1) qs.activeScaffoldTab = 'keywords';
    else if (qs.attempts === 2) qs.activeScaffoldTab = 'visual';
    else qs.activeScaffoldTab = 'steps';

    recordError(q, submitted);
    playGentleTryAgain();
    renderPlayStage();
    const stageEl = document.getElementById('math-stage');
    if (stageEl) {
      stageEl.classList.add('shake');
      setTimeout(() => stageEl.classList.remove('shake'), 400);
    }
  }

  // ---------- Interactive Scratchpad ----------
  function renderScratchpadHtml() {
    const colors = [
      { hex: '#ec4899', label: '粉紅色畫筆' },
      { hex: '#2563eb', label: '藍色畫筆' },
      { hex: '#10b981', label: '綠色畫筆' },
    ];
    return `
      <div class="scratchpad-card">
        <div class="scratchpad-toolbar">
          <div class="scratchpad-colors">
            <strong style="font-size: 15px;">✏️ 小小思考畫板（可以用手指畫圈圈算喔！）</strong>
            ${colors
              .map(
                (c) => `
                  <button
                    class="swatch-btn ${state.scratchColor === c.hex ? 'active' : ''}"
                    type="button"
                    data-color="${c.hex}"
                    style="background: ${c.hex}"
                    aria-label="${c.label}"
                  ></button>
                `
              )
              .join('')}
          </div>
          <button id="btn-clear-scratchpad" class="touch-btn btn-ghost" type="button">
            <span>清除畫板</span>
          </button>
        </div>
        <canvas id="scratchpad-canvas" class="scratchpad-canvas"></canvas>
      </div>
    `;
  }

  function initScratchpadCanvas() {
    const canvas = document.getElementById('scratchpad-canvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(300, Math.floor(rect.width * dpr));
    canvas.height = Math.max(180, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;

    let drawing = false;
    const getPos = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    canvas.addEventListener('pointerdown', (e) => {
      drawing = true;
      canvas.setPointerCapture(e.pointerId);
      const { x, y } = getPos(e);
      ctx.strokeStyle = state.scratchColor;
      ctx.beginPath();
      ctx.moveTo(x, y);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const { x, y } = getPos(e);
      ctx.lineTo(x, y);
      ctx.stroke();
    });

    const stopDraw = () => {
      drawing = false;
    };
    canvas.addEventListener('pointerup', stopDraw);
    canvas.addEventListener('pointercancel', stopDraw);

    mainEl.querySelectorAll('.swatch-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.scratchColor = btn.getAttribute('data-color');
        mainEl.querySelectorAll('.swatch-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    const clearBtn = document.getElementById('btn-clear-scratchpad');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      });
    }
  }

  // ---------- Error Book Modal ----------
  function openErrorModal() {
    const isEn = state.uiLang === 'en';
    const items = getAllTrackedErrors();
    const unresolvedCount = getUnresolvedErrors().length;

    errorModalTitle.textContent = isEn ? '📒 Phonics & Quest Review Log' : '📒 錯題追蹤與家長共學本';
    errorModalDesc.textContent = isEn
      ? 'Missed questions are saved automatically and appear first in Priority Review.'
      : '所有教材中答錯的題目 ID 都會寫入 localStorage，並優先出現在「錯題複習特訓」中，也可匯出 error_log.json。';

    btnStartReviewFromModal.querySelector('span:last-child').textContent = isEn ? 'Start Priority Review' : '進入複習關卡';
    btnExportErrors.querySelector('span:last-child').textContent = isEn ? 'Export error_log.json' : '匯出 error_log.json';
    btnClearErrors.querySelector('span:last-child').textContent = isEn ? 'Clear Log' : '清除紀錄';
    btnStartReviewFromModal.disabled = unresolvedCount === 0;

    if (items.length === 0) {
      errorModalBody.innerHTML = `
        <div class="loading-card" style="padding: 28px 18px;">
          <div style="font-size: 40px; margin-bottom: 8px;">🌸</div>
          <p style="margin: 0; font-weight: 800;">
            ${isEn ? `No missed questions yet! Great job, ${escapeHtml(state.data.meta.studentName)}!` : `目前還沒有錯題紀錄，${escapeHtml(state.data.meta.studentName)} 表現超棒！`}
          </p>
        </div>
      `;
    } else {
      errorModalBody.innerHTML = items
        .map((entry) => {
          const q = state.questionIndex.get(entry.questionId);
          // Mask English target word so UI never leaks full word!
          const safeDisplayId = q._mode === 'english'
            ? `${q._packId} · ${q._unitCode || 'Phonics'} Word`
            : entry.questionId;
          const label = q._mode === 'english'
            ? `${escapeHtml(q.emoji || '🎧')} ${escapeHtml(q._unitTitle || 'Phonics')} — ${escapeHtml(q.clue)}`
            : escapeHtml(q.prompt);
          const statusText = entry.resolved
            ? (isEn ? 'Mastered ⭐' : '已複習過關 ⭐')
            : (isEn ? 'Priority Review 🎯' : '待優先複習 🎯');
          return `
            <div class="error-item ${entry.resolved ? 'resolved' : ''}">
              <div class="error-item-meta">
                <span class="error-item-id">${escapeHtml(safeDisplayId)} · ${statusText}</span>
                <span class="error-item-prompt">${label}</span>
                <span class="error-item-stats">
                  ${isEn ? `Missed ${entry.wrongCount} time(s)` : `累計答錯 ${entry.wrongCount} 次`}
                </span>
              </div>
            </div>
          `;
        })
        .join('');
    }

    errorModal.classList.remove('hidden');
  }

  function closeErrorModal() {
    errorModal.classList.add('hidden');
  }

  // ---------- Bootstrap (Loads content/manifest.json + all packs, or falls back to weekly_levels.json) ----------
  async function loadAllPacks() {
    let entries = [];
    try {
      const mRes = await fetch(MANIFEST_URL, { cache: 'no-cache' });
      if (mRes.ok) {
        const mJson = await mRes.json();
        if (Array.isArray(mJson.packs) && mJson.packs.length > 0) {
          entries = mJson.packs;
        }
      }
    } catch (_) {
      // Fallback below
    }

    if (entries.length === 0) {
      entries = [{ id: '2026-W52', path: FALLBACK_LEVELS_URL, folder: 'content', label: 'Weekly Levels', date: '' }];
    }

    const loaded = await Promise.all(
      entries.map(async (entry) => {
        try {
          const res = await fetch(entry.path, { cache: 'no-cache' });
          if (!res.ok) return null;
          const raw = await res.json();
          const normalized = normalizeWeeklyData(raw, entry);
          return { ...entry, normalized };
        } catch (_) {
          return null;
        }
      })
    );

    state.packs = loaded.filter(Boolean);
    state.questionIndex.clear();
    state.packs.forEach((pack) => {
      pack.normalized.levels.forEach((lvl) => {
        lvl.questions.forEach((q) => state.questionIndex.set(q.id, q));
      });
    });

    if (state.packs.length === 0) {
      throw new Error('找不到可用的關卡 JSON 檔案');
    }

    let savedPackId = null;
    try {
      savedPackId = localStorage.getItem(ACTIVE_PACK_KEY);
    } catch (_) {
      // ignore
    }
    const initialPack = state.packs.find((p) => p.id === savedPackId) || state.packs[0];
    state.activePackId = initialPack.id;
    state.data = initialPack.normalized;
  }

  async function init() {
    btnHome.addEventListener('click', renderHome);
    btnErrorBook.addEventListener('click', openErrorModal);
    btnCloseModal.addEventListener('click', closeErrorModal);
    errorModal.addEventListener('click', (e) => {
      if (e.target === errorModal) closeErrorModal();
    });
    btnExportErrors.addEventListener('click', exportErrorLogJson);
    btnStartReviewFromModal.addEventListener('click', () => {
      closeErrorModal();
      startReviewSession();
    });
    btnClearErrors.addEventListener('click', () => {
      state.errorLog = {
        studentName: state.data?.meta?.studentName || 'Flora',
        updatedAt: new Date().toISOString(),
        errors: {},
      };
      saveErrorLog();
      openErrorModal();
      if (state.view === 'home') renderHome();
    });

    try {
      await loadAllPacks();
      renderHome();
    } catch (err) {
      mainEl.innerHTML = `
        <div class="loading-card">
          <div style="font-size: 44px; margin-bottom: 10px;">⚠️</div>
          <h2>無法讀取關卡檔案</h2>
          <p style="color: var(--ink-muted); font-weight: 700;">
            請透過靜態網頁伺服器開啟本專案，以正常讀取 JSON 關卡設定。<br>
            詳細錯誤：${escapeHtml(err.message)}
          </p>
        </div>
      `;
    }
  }

  init();
})();
