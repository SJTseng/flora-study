(() => {
  'use strict';

  const ERROR_STORAGE_KEY = 'flora_quest_error_log_v1';
  const PROGRESS_STORAGE_KEY = 'flora_quest_progress_v1';
  const ACTIVE_PACK_KEY = 'flora_quest_active_pack_v1';
  const MANIFEST_URL = './content/manifest.json';
  const FALLBACK_LEVELS_URL = './content/weekly_levels.json';

  const state = {
    packs: [], // [{ id, path, folder, series, chapter, label, shortLabel, date, normalized }]
    activeSeries: null,
    activePackId: null,
    data: null,
    questionIndex: new Map(), // global across all packs for cross-pack Priority Review
    view: 'home', // 'home' | 'play' | 'complete'
    activeSession: null,
    errorLog: loadErrorLog(),
    progress: loadProgress(),
    scratchColor: '#ec4899',
    idiomTableCollapsed: false,
    idiomSearchQuery: '',
  };

  // DOM Elements
  const mainEl = document.getElementById('main-content');
  const btnHome = document.getElementById('btn-home');
  const appTitleEl = document.getElementById('app-title');
  const appSubtitleEl = document.getElementById('app-subtitle');
  const starsCountEl = document.getElementById('stars-count');
  const btnErrorBook = document.getElementById('btn-error-book');
  const errorBadgeEl = document.getElementById('error-badge');

  const errorModal = document.getElementById('error-modal');
  const errorModalBody = document.getElementById('error-modal-body');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const btnStartReviewFromModal = document.getElementById('btn-start-review-from-modal');
  const btnExportErrors = document.getElementById('btn-export-errors');
  const btnClearErrors = document.getElementById('btn-clear-errors');

  // ---------- Phonics Dynamic Engine (100% English, Collision-Proof, Supports Multi-Word Phrases) ----------
  const PHONEME_SPEECH_MAP = {
    ing: 'ing', qu: 'kwuh', ck: 'kuh', ll: 'lll', ss: 'sss', ff: 'fff', zz: 'zzz',
    sh: 'shhh', ch: 'chuh', th: 'thhh', wh: 'wuh', ph: 'fff', ng: 'nng', nk: 'nkk',
    ee: 'eee', ea: 'eee', oo: 'ooo', ow: 'oh', aw: 'aww', ou: 'oww',
    st: 'stuh', tr: 'truh', sn: 'snuh', cr: 'kruh', bl: 'bluh', sp: 'spuh', sl: 'sluh',
    fl: 'fluh', cl: 'kluh', gr: 'gruh', br: 'bruh', dr: 'druh', fr: 'fruh', pr: 'pruh',
    pl: 'pluh', gl: 'gluh', sw: 'swuh', sk: 'skuh', sm: 'smuh', sq: 'skwuh', wr: 'rrr',
    mp: 'mmp', nt: 'nnt', nd: 'nnd', lt: 'llt', lk: 'llk', lp: 'llp', ft: 'fft',
    a: 'aa', e: 'eh', i: 'ih', o: 'ah', u: 'uh', b: 'buh', c: 'kuh', d: 'duh', f: 'fff',
    g: 'guh', h: 'huh', j: 'juh', k: 'kuh', l: 'lll', m: 'mmm', n: 'nnn', p: 'puh',
    r: 'rrr', s: 'sss', t: 'tuh', v: 'vvv', w: 'wuh', x: 'ksss', y: 'yuh', z: 'zzz',
  };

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
    sm: { desc: 'blends two letters together', examples: ['smile', 'smooth'] },
    sq: { desc: 'starts with a /skw/ blend', examples: ['squirrel', 'squid'] },
    wr: { desc: 'starts with a silent letter before /r/', examples: ['wrist', 'wrap'] },
    sh: { desc: 'makes one quiet /sh/ sound', examples: ['shell', 'shark'] },
    ch: { desc: 'makes one /ch/ sound', examples: ['chair', 'cheese'] },
    th: { desc: 'makes one /th/ sound', examples: ['thumb', 'three'] },
    wh: { desc: 'starts with a soft /w/ digraph sound', examples: ['whale', 'wheel'] },
    a: { desc: 'starts with an /a/ vowel sound', examples: ['apple', 'acorn'] },
    b: { desc: 'starts with a bouncy /b/ sound', examples: ['ball', 'banana'] },
    c: { desc: 'starts with a /k/ or soft /s/ sound', examples: ['cup', 'city'] },
    d: { desc: 'starts with a /d/ sound', examples: ['door', 'daisy'] },
    e: { desc: 'starts with an /e/ vowel sound', examples: ['egg', 'echo'] },
    f: { desc: 'starts with a gentle wind /f/ sound', examples: ['fan', 'feather'] },
    g: { desc: 'starts with a /g/ sound', examples: ['goat', 'garden'] },
    h: { desc: 'starts with a soft breathy /h/ sound', examples: ['happy', 'heart'] },
    i: { desc: 'starts with an /i/ vowel sound', examples: ['igloo', 'island'] },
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
    a: { desc: 'an /a/ vowel sound', examples: ['apple', 'ant'] },
    e: { desc: 'an /e/ vowel sound', examples: ['egg', 'elbow'] },
    i: { desc: 'an /i/ vowel sound', examples: ['igloo', 'insect'] },
    o: { desc: 'an /o/ vowel sound', examples: ['octopus', 'olive'] },
    u: { desc: 'a /u/ vowel sound', examples: ['umbrella', 'up'] },
    ee: { desc: 'a long /ē/ team sound', examples: ['bee', 'tree'] },
    ea: { desc: 'a long /ē/ vowel team sound', examples: ['peach', 'beach'] },
    oo: { desc: 'a smooth /oo/ vowel team sound', examples: ['moon', 'spoon'] },
    aw: { desc: 'an /aw/ vowel team sound', examples: ['paw', 'draw'] },
    ow: { desc: 'a long /ō/ vowel team sound', examples: ['snow', 'rainbow'] },
    ou: { desc: 'an /ou/ vowel team sound', examples: ['cloud', 'house'] },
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
    s: { desc: 'ends with a /s/ or /z/ sound', examples: ['stars', 'bees'] },
    e: { desc: 'ends with a silent helper vowel at the end', examples: ['cake', 'kite'] },
    r: { desc: 'ends with an /r/ sound', examples: ['star', 'bear'] },
  };

  const TWO_LETTER_ONSETS = new Set([
    'qu', 'st', 'tr', 'sn', 'cr', 'bl', 'sp', 'sl', 'fl', 'cl', 'gr', 'br', 'dr', 'fr', 'pr', 'pl', 'gl', 'sw', 'sk', 'sm', 'sq', 'wr', 'sh', 'ch', 'th', 'wh',
  ]);
  const TWO_LETTER_CODAS = new Set([
    'ck', 'll', 'ss', 'ff', 'zz', 'sh', 'ch', 'th', 'ng', 'nk', 'mp', 'nt', 'nd', 'sk', 'st', 'lt', 'lk', 'lp', 'ft',
  ]);
  const VOWEL_TEAMS = new Set(['ee', 'ea', 'oo', 'ow', 'aw', 'ou']);

  function pickSafeExample(examples, targetWord) {
    const lowerTarget = String(targetWord || '').toLowerCase();
    const safe = examples.find(
      (ex) => ex.toLowerCase() !== lowerTarget && !ex.toLowerCase().includes(lowerTarget) && !lowerTarget.includes(ex.toLowerCase())
    );
    return safe || examples[0];
  }

  function splitIntoPhonicsChunks(word) {
    const raw = String(word || '').toLowerCase().trim();
    if (raw.includes(' ')) {
      return raw.split(/\s+/).filter(Boolean);
    }
    const w = raw;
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
    const raw = word.toLowerCase().trim();
    if (raw.includes(' ')) {
      const parts = raw.split(/\s+/).filter(Boolean);
      const firstWord = parts[0] || '';
      const lastWord = parts[parts.length - 1] || '';
      const fChunk = splitIntoPhonicsChunks(firstWord)[0] || firstWord[0];
      const tip1 = /\d/.test(firstWord)
        ? `This is a ${parts.length}-word phrase starting with a number! Tap Sound 1 to hear it slowly.`
        : ONSET_ANALOGIES[fChunk]
          ? `This is a ${parts.length}-word phrase! The first word ${ONSET_ANALOGIES[fChunk].desc}, like '${pickSafeExample(ONSET_ANALOGIES[fChunk].examples, raw)}'.`
          : `This is a ${parts.length}-word phrase! Tap Sound 1 to hear the first word slowly.`;
      const tip2 = `Listen closely to each word separately using the Sound 1..${parts.length} buttons.`;
      const tip3 = /\d/.test(lastWord)
        ? 'The last part of this phrase includes a number! Listen carefully.'
        : `Focus on the last word (${lastWord.length} letters) — tap Sound ${parts.length} again!`;
      return [tip1, tip2, tip3];
    }

    const w = raw;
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
    const compact = word.toLowerCase().replace(/\s+/g, '');
    const used = new Set(compact.split(''));
    const vowelPool = ['a', 'e', 'i', 'o', 'u'];
    const consonantPool = ['b', 'c', 'd', 'f', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'w'];
    const distractors = [];

    const unusedVowels = shuffleArray(vowelPool.filter((v) => !used.has(v)));
    if (unusedVowels.length > 0) distractors.push(unusedVowels[0]);

    const unusedConsonants = shuffleArray(consonantPool.filter((c) => !used.has(c)));
    const targetDistractorCount = compact.length >= 9 ? 1 : compact.length >= 7 ? 2 : compact.length >= 5 ? 3 : 4;
    while (distractors.length < targetDistractorCount && unusedConsonants.length > 0) {
      distractors.push(unusedConsonants.shift());
    }
    return distractors;
  }

  function inferUnitVisuals(unitTitle, index) {
    const lower = String(unitTitle || '').toLowerCase();
    const accents = ['#f472b6', '#34d399', '#fbbf24', '#a78bfa', '#38bdf8'];
    let icon = '🌸';
    if (lower.includes('math vocab') || lower.includes('vocabulary')) icon = '🧮';
    else if (lower.includes('map') || lower.includes('explor')) icon = '🗺️';
    else if (lower.includes('frog') || lower.includes('blend')) icon = '🐸';
    else if (lower.includes('sunflower') || lower.includes('plant')) icon = '🌻';
    else if (lower.includes('animal')) icon = '🐬';
    else if (lower.includes('digraph') || lower.includes('sh')) icon = '⛵';
    else if (lower.includes('ing')) icon = '✨';
    else if (lower.includes('plural')) icon = '🧺';
    else if (lower.includes('high-frequency')) icon = '📖';
    else if (lower.includes('academic')) icon = '🔍';
    else if (lower.includes('poetry')) icon = '📝';
    else if (lower.includes('xx') || lower.includes('/ks/')) icon = '📦';
    return { icon, accent: accents[index % accents.length] };
  }

  // ---------- Math Logic Auto-Solver & Visual Diagram Engine (English-First + Never Leaks Answer) ----------
  function parseStructuredMathAnswer(rawAnswer) {
    if (rawAnswer === undefined || rawAnswer === null || rawAnswer === '') return null;
    if (typeof rawAnswer === 'number' && Number.isFinite(rawAnswer)) {
      return { value: rawAnswer, prefix: '', unit: '' };
    }
    const str = String(rawAnswer).trim();
    if (/^\d+$/.test(str)) {
      return { value: Number(str), prefix: '', unit: '' };
    }
    // Single numeric answer with optional simple prefix (第 / 答對) and short unit (1-3 CJK chars)
    const m = str.match(/^(?:(第|答對)\s*)?(\d+)\s*([\u4e00-\u9fff]{1,3})$/);
    if (m) {
      return {
        value: Number(m[2]),
        prefix: m[1] || '',
        unit: m[3] || '',
      };
    }
    return null;
  }

  function extractChineseKeywords(prompt, existingKeywords = []) {
    const base = Array.isArray(existingKeywords)
      ? existingKeywords.map((k) => String(k || '').trim()).filter(Boolean)
      : [];
    const text = String(prompt || '');
    if (!/[\u4e00-\u9fff]/.test(text)) return base;

    const hasInTextKeyword = base.some((k) => text.includes(k));
    if (hasInTextKeyword && base.length >= 2) return base;

    const extras = [];
    const numUnitRe = /\d+\s*(?:人|隻|個|條|顆|張|根|種|元|歲|塊|次|棵|段|階|公尺|公分|公斤|盆|級|分鐘|筆|秒|分|天|年|倍|樓|層|箱|袋|組|名|下|題|輛|位|本|平方公分)/g;
    let match;
    while ((match = numUnitRe.exec(text)) !== null && extras.length < 4) {
      const val = match[0].trim();
      if (!extras.includes(val)) extras.push(val);
    }

    const cluePhrases = [
      '兩端都種', '每隔', '共有', '一共有', '相距', '一樣多', '相差', '還剩',
      '最多', '最少', '平均', '每邊', '周長', '面積', '從前面數', '從後面數',
      '第幾天', '找規律', '巧算', '共用',
    ];
    for (const phrase of cluePhrases) {
      if (extras.length >= 5) break;
      if (text.includes(phrase) && !extras.includes(phrase)) {
        extras.push(phrase);
      }
    }

    return [...new Set([...base, ...extras])];
  }

  function inferMathAnswer(item) {
    if (item.answer !== undefined && item.answer !== null && item.answer !== '') {
      const parsed = parseStructuredMathAnswer(item.answer);
      return parsed ? parsed.value : null;
    }
    const raw = String(item.question || item.prompt || '').trim();
    const lower = raw.toLowerCase();

    // Open-ended / multi-part / non-numeric reasoning -> Parent Co-Learning Scratchpad Mode
    if (
      /which fruit (?:has|is) more|who has more|who is last|most.*fewest|sides and corners|what (?:new )?shape|what shape comes next|write a fact family|write two addition|from (?:the )?smallest to (?:the )?greatest|how many tens and (?:how many )?ones/.test(lower)
    ) {
      return null;
    }

    // 1. Arithmetic number pattern: "number pattern: 2, 4, 6, 8" or "pattern 2, 4, 6, 8"
    let m = lower.match(/pattern:?\s*(\d+),\s*(\d+),\s*(\d+),\s*(\d+)/);
    if (m) {
      const nums = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
      const step = nums[1] - nums[0];
      if (nums[2] - nums[1] === step && nums[3] - nums[2] === step) return nums[3] + step;
    }

    // 2. Queue both sides: "3 people in front of her and 4 people behind her"
    m = lower.match(/(\d+)\s+people in front.*?(\d+)\s+people behind/);
    if (m) return Number(m[1]) + Number(m[2]) + 1;

    // 3. Queue ordinal position: "3 people in front of her. What is Flora's position"
    m = lower.match(/(\d+)\s+people in front.*?position/);
    if (m) return Number(m[1]) + 1;

    // 4. Queue behind: "8 animals in a row. The rabbit is 5th ... behind"
    m = lower.match(/(\d+)\s+animals in a row.*?(\d+)(?:st|nd|rd|th).*?behind/);
    if (m) return Number(m[1]) - Number(m[2]);

    // 5. Two-step walk/go out then walk/come in: "15 students ... 7 students go out ... 4 students come in"
    m = lower.match(/(\d+)\s+students.*?(\d+)\s+students\s+(?:walk|go)\s+out.*?(\d+)\s+students\s+(?:walk|come)\s+in/);
    if (m) return Number(m[1]) - Number(m[2]) + Number(m[3]);

    // 6. Three-way sum: "2 red apples, 3 green apples[,] and 4 yellow apples ... in all"
    m = lower.match(/(\d+)\s+red\s+\w+,\s*(\d+)\s+green\s+\w+,?\s*and\s*(\d+)\s+yellow\s+\w+/);
    if (m) return Number(m[1]) + Number(m[2]) + Number(m[3]);

    // 7. Missing addend: "has 6 candies. How many more ... make/has 10"
    m = lower.match(/has\s+(\d+)\s+\w+.*?how many more.*?(?:make|has)\s+(\d+)/);
    if (m) return Number(m[2]) - Number(m[1]);

    // 8. Missing subtrahend: "has 10 marbles. After giving/gives some ... 6 marbles [are] left"
    m = lower.match(/has\s+(\d+)\s+\w+.*?(?:gives|giving)\s+some.*?(\d+)\s+\w+\s+(?:are\s+)?left/);
    if (m) return Number(m[1]) - Number(m[2]);

    // 9. Give & Equal: "had 8 candies at first. After he gave 2 ... same number"
    m = lower.match(/had\s+(\d+)[\s\S]*?gave\s+(\d+)[\s\S]*?same number/);
    if (m) return Number(m[1]) - Number(m[2]) * 2;

    // 10. Compare + Altogether: "2 red apples ... 3 more green apples than red ... altogether"
    m = lower.match(/(\d+)\s+[^.?]*?\.\s*[^.?]*?(\d+)\s+more\s+[^.?]*?than\s+[\s\S]*?altogether/);
    if (m) {
      const a = Number(m[1]);
      const diff = Number(m[2]);
      return a + (a + diff);
    }

    // 11. Compare difference: "6 apple icons and 4 banana icons" or "6 pictures for apples and 4 pictures for bananas. How many more"
    m = lower.match(/(\d+)\s+(?:pictures for \w+|\w+\s+icons).*?(\d+)\s+(?:pictures for \w+|\w+\s+icons).*?how many more/);
    if (m) return Math.abs(Number(m[1]) - Number(m[2]));

    // 12. Picture graph sum: "7 cat icons and 9 dog icons" or "7 pictures for cats and 9 pictures for dogs ... altogether/in all"
    m = lower.match(/(\d+)\s+(?:pictures for \w+|\w+\s+icons).*?(\d+)\s+(?:pictures for \w+|\w+\s+icons).*?(?:altogether|in all)/);
    if (m) return Number(m[1]) + Number(m[2]);

    // 13. Simple addition: "4 ducks ... 3 more ducks ... altogether/in all"
    m = lower.match(/(\d+)\s+[a-z\s']+\.\s*[^.?]*?(\d+)\s+more\s+[\s\S]*?(?:altogether|in all)/);
    if (m) return Number(m[1]) + Number(m[2]);

    // 14. Simple subtraction: "8 birds ... 3 birds fly away ... left" / "6 chocolates are eaten" / "eats 6" / "takes away 4" / "blows away 4"
    m = lower.match(/(\d+)\s+[a-z\s']+\.\s*[^.?]*?(?:(\d+)\s+[a-z\s]+?(?:fly away|falls off|hatch|are eaten)|(?:eats|takes away|gives|sells|blows away)\s+(\d+))[\s\S]*?(?:left|not hatched)/);
    if (m) {
      const removed = Number(m[2] || m[3]);
      return Number(m[1]) - removed;
    }

    return null;
  }

  function inferMathUnit(questionText) {
    const lower = String(questionText || '').toLowerCase();
    const m = lower.match(/how many\s+(?:more\s+)?([a-z]+)/);
    if (!m) return '';
    const candidate = m[1];
    if (['are', 'does', 'did', 'is', 'were', 'do', 'people'].includes(candidate)) {
      return candidate === 'people' ? 'people' : '';
    }
    return candidate;
  }

  function inferObjectEmoji(text) {
    const lower = String(text || '').toLowerCase();
    if (lower.includes('frog')) return '🐸';
    if (lower.includes('duck')) return '🦆';
    if (lower.includes('stone')) return '🪨';
    if (lower.includes('marble')) return '🔮';
    if (lower.includes('chocolate')) return '🍫';
    if (lower.includes('seed')) return '🌱';
    if (lower.includes('lea')) return '🍃';
    if (lower.includes('petal') || lower.includes('sunflower') || lower.includes('flower')) return '🌻';
    if (lower.includes('bird') || lower.includes('chick')) return '🐦';
    if (lower.includes('egg')) return '🥚';
    if (lower.includes('sticker')) return '⭐';
    if (lower.includes('dolphin')) return '🐬';
    if (lower.includes('apple')) return '🍎';
    if (lower.includes('fish')) return '🐟';
    if (lower.includes('brush')) return '🖌️';
    if (lower.includes('elephant')) return '🐘';
    if (lower.includes('cand')) return '🍬';
    if (lower.includes('student')) return '🧒';
    if (lower.includes('cat')) return '🐱';
    if (lower.includes('dog')) return '🐶';
    return '⭕';
  }

  function inferVisualHint(item) {
    if (item.visualHint) return item.visualHint;
    const raw = String(item.question || item.prompt || '').trim();
    const lower = raw.toLowerCase();
    const emoji = inferObjectEmoji(lower);

    // Number pattern
    let m = lower.match(/pattern:?\s*(\d+),\s*(\d+),\s*(\d+),\s*(\d+)/);
    if (m) {
      return {
        type: 'sequence',
        items: [m[1], m[2], m[3], m[4], '?'],
        caption: 'Look at how much the number jumps each time, then continue the pattern!',
      };
    }

    // Shape pattern
    if (lower.includes('circle') && lower.includes('triangle') && lower.includes('comes next')) {
      return {
        type: 'pattern',
        groups: [['⚪', '🔺'], ['⚪', '🔺'], ['⚪', '❓']],
        caption: 'Group the shapes in pairs and see which shape is missing at the end!',
      };
    }

    // Queue both sides
    m = lower.match(/(\d+)\s+people in front.*?(\d+)\s+people behind/);
    if (m) {
      return {
        type: 'lineup_sides',
        front: Number(m[1]),
        behind: Number(m[2]),
        selfLabel: '👧 Flora',
        caption: 'Count the people in front, count Flora in the middle, and count the people behind!',
      };
    }

    // Queue ordinal position
    m = lower.match(/(\d+)\s+people in front.*?position/);
    if (m) {
      return {
        type: 'lineup_sides',
        front: Number(m[1]),
        behind: 0,
        selfLabel: '👧 Flora',
        caption: 'Count from the 1st person in front all the way to Flora!',
      };
    }

    // Queue behind (rabbit 5th of 8)
    m = lower.match(/(\d+)\s+animals in a row.*?(\d+)(?:st|nd|rd|th).*?behind/);
    if (m) {
      const total = Number(m[1]);
      const pos = Number(m[2]);
      return {
        type: 'lineup_sides',
        front: Math.max(0, pos - 1),
        behind: Math.max(0, total - pos),
        selfLabel: '🐰 Rabbit (5th)',
        caption: 'Find the rabbit, then count only the animals standing behind it!',
      };
    }

    // Three-way addition
    m = lower.match(/(\d+)\s+red\s+\w+,\s*(\d+)\s+green\s+\w+,?\s*and\s*(\d+)\s+yellow\s+\w+/);
    if (m) {
      return {
        type: 'combine',
        groups: [
          { label: 'Red Apples', count: Number(m[1]), emoji: '🍎' },
          { label: 'Green Apples', count: Number(m[2]), emoji: '🍏' },
          { label: 'Yellow Apples', count: Number(m[3]), emoji: '🍋' },
        ],
        caption: 'Add the first two groups, then add the third group to count them all!',
      };
    }

    // Give & Equal
    m = lower.match(/had\s+(\d+)[\s\S]*?gave\s+(\d+)[\s\S]*?same number/);
    if (m) {
      return {
        type: 'give_equal',
        total: Number(m[1]),
        given: Number(m[2]),
        emoji,
        caption: 'First find how many are left after giving away — now both have the same amount. Then take back what was just given!',
      };
    }

    // Compare + Altogether
    m = lower.match(/(\d+)\s+[^.?]*?\.\s*[^.?]*?(\d+)\s+more\s+[^.?]*?than\s+[\s\S]*?altogether/);
    if (m) {
      const a = Number(m[1]);
      const diff = Number(m[2]);
      const isApple = lower.includes('apple');
      const isFlower = lower.includes('flower') || lower.includes('sunflower');
      return {
        type: 'compare_total',
        baseCount: a,
        extraCount: diff,
        firstLabel: isApple ? 'Red Apples' : isFlower ? 'Group 1' : 'Flora',
        secondLabel: isApple ? 'Green Apples' : isFlower ? 'Group 2' : 'Mom',
        firstEmoji: isApple ? '🍎' : isFlower ? '🌺' : emoji,
        secondEmoji: isApple ? '🍏' : isFlower ? '🌼' : emoji,
        caption: 'Look at the second row (same as row 1, plus the extra ones), then count BOTH rows altogether!',
      };
    }

    // Compare two groups (apples vs pears / apples vs bananas)
    m = lower.match(/(\d+)\s+(?:pictures for \w+|\w+(?:\s+icons)?)\s+and\s+(\d+)\s+(?:pictures for \w+|\w+(?:\s+icons)?).*?(?:which fruit (?:has|is) more|how many more)/);
    if (m) {
      const e1 = lower.includes('apple') ? '🍎' : emoji;
      const e2 = lower.includes('banana') ? '🍌' : lower.includes('pear') ? '🍐' : '⭐';
      return {
        type: 'combine',
        groups: [
          { label: 'Group 1', count: Number(m[1]), emoji: e1 },
          { label: 'Group 2', count: Number(m[2]), emoji: e2 },
        ],
        caption: 'Match top and bottom one-to-one. Count the extra ones left over!',
      };
    }

    // Picture graph total (cats + dogs)
    m = lower.match(/(\d+)\s+(?:pictures for \w+|\w+\s+icons).*?(\d+)\s+(?:pictures for \w+|\w+\s+icons).*?(?:altogether|in all)/);
    if (m) {
      return {
        type: 'combine',
        groups: [
          { label: 'Cats', count: Number(m[1]), emoji: '🐱' },
          { label: 'Dogs', count: Number(m[2]), emoji: '🐶' },
        ],
        caption: 'Put both groups together and count! Try making 10 first!',
      };
    }

    // Simple addition
    m = lower.match(/(\d+)\s+[a-z\s']+\.\s*[^.?]*?(\d+)\s+more\s+[\s\S]*?(?:altogether|in all)/);
    if (m) {
      return {
        type: 'combine',
        groups: [
          { label: 'At first', count: Number(m[1]), emoji },
          { label: 'Added more', count: Number(m[2]), emoji },
        ],
        caption: 'Put both groups together and count on to find the total!',
      };
    }

    // Simple subtraction
    m = lower.match(/(\d+)\s+[a-z\s']+\.\s*[^.?]*?(?:(\d+)\s+[a-z\s]+?(?:fly away|falls off|hatch|are eaten)|(?:eats|takes away|gives|sells|blows away)\s+(\d+))[\s\S]*?(?:left|not hatched)/);
    if (m) {
      return {
        type: 'take_away',
        total: Number(m[1]),
        removed: Number(m[2] || m[3]),
        emoji,
        caption: 'Start with all of them, cross out the ones taken away, and count what is left!',
      };
    }

    return {
      type: 'generic_draw',
      keywords: item.keywords || [],
      caption: 'Open the Thinking Scratchpad to draw circles, shapes, or number bonds and discuss with Mom or Dad!',
    };
  }

  // ---------- Normalize JSON Schema ----------
  function parseIdiomMatchPairs(options) {
    if (!Array.isArray(options)) return [];
    const pairs = [];
    options.forEach((rawOpt) => {
      const str = String(rawOpt || '').trim();
      const idx = str.indexOf('＝');
      if (idx > 0) {
        const idiom = str.slice(0, idx).trim();
        const meaning = str.slice(idx + 1).trim();
        if (idiom && meaning) pairs.push({ idiom, meaning });
      }
    });
    return pairs;
  }

  function normalizeWeeklyData(raw, packMeta = {}) {
    const packId = packMeta.id || raw.bookmark_date || (raw.grade !== undefined ? `grade${raw.grade}` : raw.chapter ? `ch${raw.chapter}` : raw.week) || 'default';
    const studentName = raw.student || raw.meta?.studentName || 'Flora';
    const isIdiomPack = packMeta.folder === 'idioms' || (Array.isArray(raw.idioms) && raw.idioms.length > 0 && Array.isArray(raw.questions));
    const isOlympiadPack = !isIdiomPack && (packMeta.folder === 'math-olympiad' || (raw.grade !== undefined && raw.grade !== null));
    const isChapterPack = !isIdiomPack && !isOlympiadPack && raw.chapter !== undefined && raw.chapter !== null;
    const weekLabel = isIdiomPack
      ? `${raw.subject || '國語成語複習'} · ${raw.chapter_title || `${(raw.idioms || []).length} 個成語`}`
      : isOlympiadPack
        ? `Grade ${raw.grade} · ${raw.chapter_title || raw.subject || '奧數練習'}`
        : isChapterPack
          ? `Chapter ${raw.chapter}: ${raw.chapter_title || ''}`
          : (raw.week ? `Week ${raw.week}` : (raw.meta?.weekLabel || 'Weekly Quest'));
    const bookmark = isIdiomPack
      ? `${(raw.idioms || []).length} 個成語 · ${(raw.questions || []).length} 題練習`
      : isOlympiadPack
        ? `${raw.subject || '數學奧林匹克'} · ${(raw.math_logic || []).length} 題`
        : isChapterPack
          ? `${raw.subject || 'My Pals 1A'} · ${raw.page_range || ''}`.replace(/\s*·\s*$/, '')
          : (raw.bookmark || '');
    const bookmarkDate = raw.bookmark_date || packMeta.date || '';
    const sections = Array.isArray(raw.sections) ? raw.sections : [];
    const idioms = isIdiomPack
      ? (raw.idioms || []).map((item, idx) => ({
          id: String(item.id || `I${String(idx + 1).padStart(2, '0')}`),
          idiom: String(item.idiom || '').trim(),
          zhuyin: String(item.zhuyin || '').trim(),
          meaning: String(item.meaning || '').trim(),
          example: String(item.example || '').trim(),
        })).filter((it) => it.idiom)
      : [];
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
          const slowPhonics = cleanWord.includes(' ')
            ? chunks
            : chunks.map((ch) => PHONEME_SPEECH_MAP[ch] || ch);
          const qId = packId === '2026-W52' ? `${unitCode}-${cleanWord}` : `${packId}-${unitCode}-${cleanWord.replace(/\s+/g, '_')}`;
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

    if (Array.isArray(raw.vocabulary) && raw.vocabulary.length > 0) {
      const unitCode = `V${raw.chapter || 1}`;
      const unitTitle = `Ch.${raw.chapter || 1} Math Vocabulary: ${raw.chapter_title || 'Key Words'}`;
      const storyPrompt = `Listen to the math word from "${raw.chapter_title || 'this chapter'}" and spell it!`;
      const questions = raw.vocabulary.map((w) => {
        const cleanWord = String(w).trim().toLowerCase();
        const chunks = splitIntoPhonicsChunks(cleanWord);
        const slowPhonics = cleanWord.includes(' ')
          ? chunks
          : chunks.map((ch) => PHONEME_SPEECH_MAP[ch] || ch);
        const qId = `${packId}-${unitCode}-${cleanWord.replace(/\s+/g, '_')}`;
        return {
          id: qId,
          word: cleanWord,
          phonemes: chunks,
          slowPhonics,
          emoji: '🧮',
          clue: storyPrompt,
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
        subtitle: storyPrompt,
        icon: '🧮',
        accent: '#a78bfa',
        questions,
      });
    }

    if (Array.isArray(raw.math_logic) && raw.math_logic.length > 0) {
      const mathLevelId = `${packId}::math-logic`;
      const mathQuestions = raw.math_logic.map((item, idx) => {
        const qText = item.question || item.prompt || '';
        const shortId = item.id || `M0${idx + 1}`;
        const qId = packId === '2026-W52' ? shortId : `${packId}-${shortId}`;
        const parsedAnswer = parseStructuredMathAnswer(item.answer);
        const inferredAns = item.answer !== undefined && item.answer !== null && item.answer !== ''
          ? (parsedAnswer ? parsedAnswer.value : null)
          : inferMathAnswer(item);
        const rawAnswerDisplay = item.answer !== undefined && item.answer !== null && String(item.answer).trim() !== ''
          ? String(item.answer).trim()
          : '';
        const rawExplanation = item.explanation !== undefined && item.explanation !== null && String(item.explanation).trim() !== ''
          ? String(item.explanation).trim()
          : '';
        const topicType = item.type ? String(item.type).trim() : '';
        const enrichedKeywords = extractChineseKeywords(qText, item.keywords);

        return {
          id: qId,
          shortId,
          inputType: inferredAns !== null ? 'number' : 'colearn_open',
          prompt: qText,
          answer: inferredAns,
          answerPrefix: parsedAnswer ? parsedAnswer.prefix : '',
          answerDisplay: rawAnswerDisplay, // Never displayed before solved!
          explanation: rawExplanation, // Never displayed before solved!
          topicType,
          isOlympiad: isOlympiadPack,
          unit: item.unit || (parsedAnswer ? parsedAnswer.unit : '') || inferMathUnit(qText),
          keywords: enrichedKeywords,
          stepsHint: Array.isArray(item.hint_steps) ? item.hint_steps : (item.stepsHint || []),
          visualHint: inferVisualHint({ ...item, keywords: enrichedKeywords }),
          allowAnswerReveal: false, // Strictly enforced false
          parentPrompt: item.parentPrompt || (
            isOlympiadPack
              ? '陪孩子一起讀懂題意、圈出數字與關鍵條件，在畫板上畫圖、列表或倒推思考，引導孩子自己找出方法，不直接給答案！'
              : 'Read the English question together, circle keywords, and draw a picture on the board — guide Flora to think it through without giving away the answer!'
          ),
          _packId: packId,
          _packLabel: packMeta.label || weekLabel,
          _levelId: mathLevelId,
          _mode: 'math',
        };
      });

      const mathRangeLabel = mathQuestions.length > 5
        ? `${mathQuestions[0].shortId}–${mathQuestions[mathQuestions.length - 1].shortId}`
        : mathQuestions.map((q) => q.shortId).join(' · ');
      const mathTitle = isOlympiadPack
        ? `Grade ${raw.grade} · ${raw.chapter_title || '奧數練習'} (${mathRangeLabel})`
        : isChapterPack
          ? `Ch.${raw.chapter} Math Logic Quest (${mathRangeLabel})`
          : `Math Logic Quest (${mathRangeLabel})`;

      levels.push({
        id: mathLevelId,
        mode: 'math',
        title: mathTitle,
        subtitle: isOlympiadPack
          ? `${raw.subject || '數學奧林匹克'} · 逐題練習，善用提示與畫板思考！`
          : isChapterPack
            ? `${raw.chapter_title || ''} · Circle keywords, draw a picture & discuss together!`
            : 'Circle keywords, draw a picture & discuss together with Mom or Dad!',
        icon: isOlympiadPack ? '🏆' : '🧩',
        accent: isOlympiadPack ? '#f59e0b' : '#34d399',
        questions: mathQuestions,
      });
    }

    if (isIdiomPack && Array.isArray(raw.questions) && raw.questions.length > 0) {
      const typeOrder = [];
      const typeBuckets = new Map();
      raw.questions.forEach((item) => {
        const t = String(item.type || '成語練習').trim();
        if (!typeBuckets.has(t)) {
          typeBuckets.set(t, []);
          typeOrder.push(t);
        }
        typeBuckets.get(t).push(item);
      });

      const idiomTypeMeta = {
        '看意思選成語': {
          slug: 'meaning-to-idiom',
          icon: '📖',
          accent: '#ec4899',
          subtitle: '看白話意思，選出最貼切的成語！',
        },
        '看例句填成語': {
          slug: 'sentence-fill',
          icon: '✍️',
          accent: '#8b5cf6',
          subtitle: '讀懂生活例句，把最適合的成語放進空格裡！',
        },
        '成語意思配對': {
          slug: 'idiom-matching',
          icon: '🔗',
          accent: '#10b981',
          subtitle: '點選成語和對應的意思，完成配對大挑戰！',
        },
      };

      typeOrder.forEach((typeName, tIdx) => {
        const rawItems = typeBuckets.get(typeName) || [];
        const meta = idiomTypeMeta[typeName] || {
          slug: `idiom-type-${tIdx + 1}`,
          icon: '📜',
          accent: '#f59e0b',
          subtitle: '細心讀題，選出正確答案！',
        };
        const levelId = `${packId}::${meta.slug}`;

        const idiomQuestions = rawItems.map((item, idx) => {
          const shortId = String(item.id || `ID${tIdx + 1}-${idx + 1}`);
          const qId = `${packId}-${shortId}`;
          const parsedPairs = parseIdiomMatchPairs(item.options);
          const isMatch = parsedPairs.length >= 2 && (typeName.includes('配對') || parsedPairs.length === (item.options || []).length);
          const rawQuestion = String(item.question || item.prompt || '').trim();
          const prompt = isMatch
            ? `請點選左邊的成語，再點選右邊對應的意思，完成 ${parsedPairs.length} 組配對！`
            : rawQuestion;

          return {
            id: qId,
            shortId,
            questionType: isMatch ? 'idiom_match' : 'idiom_mc',
            topicType: typeName,
            prompt,
            options: isMatch ? [] : (Array.isArray(item.options) ? item.options.map((o) => String(o).trim()).filter(Boolean) : []),
            matchPairs: isMatch ? parsedPairs : [],
            answer: String(item.answer || '').trim(), // Strictly hidden until solved or Parent Check!
            explanation: String(item.explanation || '').trim(), // Strictly hidden until solved or Parent Check!
            stepsHint: Array.isArray(item.hint_steps)
              ? item.hint_steps.map((s) => String(s).trim()).filter(Boolean)
              : [],
            allowAnswerReveal: false, // Strictly enforced false
            parentPrompt: '陪孩子一起讀題並回想成語表中的意思與例句，引導孩子自己思考判斷，不直接說出答案；口頭確認孩子理解後再按「Parent Check」。',
            _packId: packId,
            _packLabel: packMeta.label || weekLabel,
            _levelId: levelId,
            _mode: 'idiom',
          };
        });

        const rangeLabel = idiomQuestions.length > 1
          ? `${idiomQuestions[0].shortId}–${idiomQuestions[idiomQuestions.length - 1].shortId}`
          : (idiomQuestions[0]?.shortId || '');

        levels.push({
          id: levelId,
          mode: 'idiom',
          topicType: typeName,
          title: `${typeName}${rangeLabel ? ` (${rangeLabel})` : ''}`,
          subtitle: meta.subtitle,
          icon: meta.icon,
          accent: meta.accent,
          questions: idiomQuestions,
        });
      });
    }

    const reading = raw.reading && typeof raw.reading === 'object'
      ? {
          title: raw.reading.title || '',
          genre: raw.reading.genre || '',
          weeklyQuestion: raw.reading.weekly_question || '',
          keySentences: Array.isArray(raw.reading.key_sentences) ? raw.reading.key_sentences.filter(Boolean) : [],
          sentencePatterns: Array.isArray(raw.reading.sentence_patterns) ? raw.reading.sentence_patterns.filter(Boolean) : [],
          sourceNote: raw.reading.source_note || '',
        }
      : null;
    const keySentences = Array.isArray(raw.key_sentences) ? raw.key_sentences.filter(Boolean) : [];
    const sourceNote = raw.source_note || '';

    return {
      meta: {
        packId,
        projectName: 'Flora Study',
        appTitle: 'Flora Quest',
        studentName,
        weekLabel,
        bookmark,
        bookmarkDate,
        sections,
        isChapterPack,
        isOlympiadPack,
        isIdiomPack,
        grade: raw.grade ?? null,
      },
      idioms,
      reading,
      keySentences,
      sourceNote,
      levels,
    };
  }

  // ---------- Storage Helpers ----------
  function loadErrorLog() {
    try {
      const raw = localStorage.getItem(ERROR_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.errors === 'object') return parsed;
      }
    } catch (_) {
      // ignore
    }
    return { studentName: 'Flora', updatedAt: new Date().toISOString(), errors: {} };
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

  let activeSpeechRunId = 0;

  function stopSpeech() {
    activeSpeechRunId += 1;
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {
        // ignore
      }
    }
  }

  function speakEnglish(text, rate = 0.88) {
    if (!text) return;
    stopSpeech();
    if ('speechSynthesis' in window) {
      try {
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

  function speakText(text, rate = 0.88) {
    if (!text) return;
    if (!/[\u4e00-\u9fff]/.test(String(text))) {
      speakEnglish(text, rate);
      return;
    }
    stopSpeech();
    if ('speechSynthesis' in window) {
      try {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'zh-TW';
        utter.rate = rate;
        utter.pitch = 1.02;
        const voices = window.speechSynthesis.getVoices();
        const zhVoice =
          voices.find((v) => /^zh[-_]TW/i.test(v.lang)) ||
          voices.find((v) => /^zh[-_]Hant/i.test(v.lang)) ||
          voices.find((v) => /^zh/i.test(v.lang));
        if (zhVoice) utter.voice = zhVoice;
        window.speechSynthesis.speak(utter);
      } catch (_) {
        // ignore
      }
    }
  }

  function speakSentenceSequence(sentences, rowEls = [], rate = 0.86) {
    if (!Array.isArray(sentences) || sentences.length === 0) return;
    stopSpeech();
    const runId = activeSpeechRunId;
    const clearHighlights = () => rowEls.forEach((el) => el.classList.remove('speaking'));
    clearHighlights();

    if (!('speechSynthesis' in window)) return;

    const voices = window.speechSynthesis.getVoices();
    const enVoice = voices.find((v) => /^en[-_]US/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang));

    const speakAt = (idx) => {
      if (runId !== activeSpeechRunId || idx >= sentences.length) {
        clearHighlights();
        return;
      }
      clearHighlights();
      if (rowEls[idx]) rowEls[idx].classList.add('speaking');
      try {
        const utter = new SpeechSynthesisUtterance(sentences[idx]);
        utter.lang = 'en-US';
        utter.rate = rate;
        utter.pitch = 1.04;
        if (enVoice) utter.voice = enVoice;
        utter.onend = () => {
          if (runId !== activeSpeechRunId) return;
          setTimeout(() => speakAt(idx + 1), 240);
        };
        utter.onerror = () => {
          if (runId === activeSpeechRunId) clearHighlights();
        };
        window.speechSynthesis.speak(utter);
      } catch (_) {
        clearHighlights();
      }
    };

    speakAt(0);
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

  // ---------- Top Bar ----------
  function updateTopBarHeader() {
    appTitleEl.textContent = state.data?.meta?.appTitle || 'Flora Quest';
    const subParts = [state.data?.meta?.weekLabel || 'Flora Study'];
    if (state.data?.meta?.bookmarkDate) subParts.push(state.data.meta.bookmarkDate);
    appSubtitleEl.textContent = subParts.join(' · ');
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

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
    const uniqueSorted = [...new Set(keywords.map((k) => String(k || '').trim()).filter(Boolean))]
      .sort((a, b) => b.length - a.length);
    let html = escapeHtml(prompt);
    uniqueSorted.forEach((phrase) => {
      const safePhrase = escapeHtml(phrase);
      if (!safePhrase) return;
      const re = new RegExp(`(${escapeRegExp(safePhrase)})`, 'gi');
      html = html.replace(re, '<mark class="kw-highlight">$1</mark>');
    });
    return html;
  }

  // ---------- Series & Pack Switching ----------
  function getSeriesList() {
    const order = [];
    state.packs.forEach((p) => {
      const s = p.series || (
        p.folder === 'mypals'
          ? 'My Pals 1A'
          : p.folder === 'math-olympiad'
            ? 'Math Olympiad'
            : p.folder === 'idioms'
              ? '國語成語'
              : p.folder === 'myview1'
                ? 'MyView 1'
                : 'Weekly'
      );
      if (!order.includes(s)) order.push(s);
    });
    return order;
  }

  function selectSeries(seriesName) {
    state.activeSeries = seriesName;
    const firstInSeries = state.packs.find((p) => (p.series || 'Weekly') === seriesName);
    if (firstInSeries) selectPack(firstInSeries.id);
    else renderHome();
  }

  function selectPack(packId) {
    const found = state.packs.find((p) => p.id === packId) || state.packs[0];
    if (!found) return;
    state.activePackId = found.id;
    state.activeSeries = found.series || 'Weekly';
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
        const isIdiom = Array.isArray(parsed.idioms) && parsed.idioms.length > 0 && Array.isArray(parsed.questions);
        const isOlympiad = !isIdiom && parsed.grade !== undefined && parsed.grade !== null;
        const folder = isIdiom ? 'idioms' : isOlympiad ? 'math-olympiad' : 'imported';
        const series = isIdiom ? '國語成語' : isOlympiad ? 'Math Olympiad' : parsed.chapter ? 'My Pals 1A' : 'Imported';
        const shortLabel = isIdiom
          ? `${parsed.idioms.length} 個成語複習 (${parsed.questions.length}題)`
          : isOlympiad
            ? `Grade ${parsed.grade} · ${parsed.chapter_title || '奧數練習'}`
            : parsed.chapter ? `Ch.${parsed.chapter} ${parsed.chapter_title || ''}` : (parsed.bookmark_date || id);
        const label = isIdiom
          ? `${parsed.subject || '國語成語複習'} · ${parsed.chapter_title || file.name} (${parsed.questions.length}題)`
          : isOlympiad
            ? `Grade ${parsed.grade} · ${parsed.subject || parsed.chapter_title || file.name}`
            : parsed.chapter
              ? `Ch.${parsed.chapter} ${parsed.chapter_title || ''} (${parsed.page_range || ''})`
              : `${parsed.bookmark_date || parsed.week || id} · ${parsed.bookmark || file.name}`;
        const normalized = normalizeWeeklyData(parsed, { id, folder, series, label, shortLabel, date: parsed.bookmark_date || '' });
        const existingIdx = state.packs.findIndex((p) => p.id === id);
        const packEntry = { id, path: 'local', folder, series, label, shortLabel, date: parsed.bookmark_date || '', normalized };
        if (existingIdx >= 0) state.packs[existingIdx] = packEntry;
        else state.packs.unshift(packEntry);

        normalized.levels.forEach((lvl) => {
          lvl.questions.forEach((q) => state.questionIndex.set(q.id, q));
        });
        selectPack(id);
      } catch (err) {
        alert(`Could not read JSON file: ${err.message}`);
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  // ---------- Render: Home Screen (100% English-First Teaching UI) ----------
  function renderHome() {
    stopSpeech();
    state.view = 'home';
    state.activeSession = null;
    updateTopBarHeader();
    updateTopBarStats();

    const unresolved = getUnresolvedErrors();
    const enLevels = state.data.levels.filter((l) => l.mode === 'english');
    const mathLevels = state.data.levels.filter((l) => l.mode === 'math');
    const idiomLevels = state.data.levels.filter((l) => l.mode === 'idiom');
    const allMathQuestions = mathLevels.flatMap((l) => l.questions);
    const allIdiomQuestions = idiomLevels.flatMap((l) => l.questions);
    const mathLevelId = mathLevels[0]?.id || '';
    const idiomsList = state.data.idioms || [];
    const readingData = state.data.reading;
    const chapterKeySentences = state.data.keySentences || [];
    const seriesList = getSeriesList();
    const visiblePacks = state.packs.filter((p) => (p.series || 'Weekly') === state.activeSeries);

    mainEl.innerHTML = `
      <section class="hero-banner">
        <div class="hero-copy">
          <h2>Hi ${escapeHtml(state.data.meta.studentName || 'Flora')}! Ready for ${escapeHtml(state.data.meta.weekLabel)}? 🌸</h2>
          <p>${
            state.data.meta.isIdiomPack
              ? '先看下方的成語學習表（含注音、意思與例句），熟悉後再開始做題！選擇題點選項作答、配對題點選連連看，提示不洩漏答案！'
              : state.data.meta.isOlympiadPack
                ? 'Choose a grade (Grade 1–3) and solve Math Olympiad challenges one by one! Use step-by-step hints and the drawing scratchpad — no direct answer reveals!'
                : mathLevels.length > 0 && enLevels.length > 0
                  ? 'Read the key math sentences, practice Phonics vocabulary, then read English math stories, circle keywords, and draw pictures to solve!'
                  : mathLevels.length > 0
                    ? 'Read the key math sentences, then solve English math stories by circling keywords and drawing pictures!'
                    : readingData
                      ? 'Read the story sentences aloud, explore the weekly question, then listen closely to each Phonics sound and spell the words!'
                      : 'Listen closely to each Phonics sound and spell the words to complete your English reading quest!'
          }</p>
          ${
            state.data.meta.bookmark
              ? `<div class="bookmark-pill">📖 ${escapeHtml(state.data.meta.bookmark)}${state.data.meta.bookmarkDate ? ` · ${escapeHtml(state.data.meta.bookmarkDate)}` : ''}</div>`
              : ''
          }
          ${
            state.data.meta.sections && state.data.meta.sections.length > 0
              ? `
                <div class="sections-outline" aria-label="Chapter sections">
                  ${state.data.meta.sections
                    .map(
                      (s) => `
                        <span class="section-chip">
                          <strong>${escapeHtml(s.code)}</strong>
                          <span>${escapeHtml(s.title)}</span>
                          <span style="opacity:0.75;">(${escapeHtml(s.page_range || '')})</span>
                        </span>
                      `
                    )
                    .join('')}
                </div>
              `
              : ''
          }
        </div>
        <div style="font-size: 64px; line-height: 1;" aria-hidden="true">${state.data.meta.isIdiomPack ? '📜🏮' : state.data.meta.isOlympiadPack ? '🏆🧮' : state.data.meta.isChapterPack ? '🧮✨' : '🌈🦋'}</div>
      </section>

      ${
        state.packs.length > 0
          ? `
            <section class="pack-selector-card" aria-label="Curriculum pack selector">
              <div class="pack-selector-header">
                <h3 class="pack-selector-title">📚 Choose Curriculum &amp; Chapter (${state.packs.length} Packs)</h3>
                <label class="touch-btn btn-ghost" style="cursor: pointer;">
                  <span aria-hidden="true">📂</span>
                  <span>Import JSON</span>
                  <input id="input-import-json" type="file" accept=".json,application/json" style="display:none;">
                </label>
              </div>

              <div class="series-tabs" role="tablist" aria-label="Curriculum series">
                ${seriesList
                  .map((series) => {
                    const count = state.packs.filter((p) => (p.series || 'Weekly') === series).length;
                    const errInSeries = unresolved.filter((e) => {
                      const p = state.packs.find((pk) => pk.id === e.packId);
                      return p && (p.series || 'Weekly') === series;
                    }).length;
                    const icon = series === 'My Pals 1A' ? '🧮' : series === 'Math Olympiad' ? '🏆' : series === '國語成語' ? '📜' : series === 'MyView 1' ? '📖' : '🌟';
                    const active = series === state.activeSeries;
                    return `
                      <button
                        class="series-tab-btn ${active ? 'active' : ''}"
                        type="button"
                        role="tab"
                        aria-selected="${active}"
                        data-series="${escapeHtml(series)}"
                      >
                        <span aria-hidden="true">${icon}</span>
                        <span>${escapeHtml(series)} (${count})</span>
                        ${errInSeries > 0 ? `<span class="count-badge" style="min-width:22px;height:22px;font-size:12px;">${errInSeries}</span>` : ''}
                      </button>
                    `;
                  })
                  .join('')}
              </div>

              <div class="pack-pills" id="pack-pills">
                ${visiblePacks
                  .map((p) => {
                    const isActive = p.id === state.activePackId;
                    const errInPack = unresolved.filter((e) => e.packId === p.id).length;
                    const pillText = p.shortLabel
                      ? p.shortLabel
                      : p.folder === 'myview1'
                        ? `📖 ${p.date || p.id}`
                        : `🌟 ${p.id}`;
                    return `
                      <button
                        class="pack-pill-btn ${isActive ? 'active' : ''}"
                        type="button"
                        data-pack-id="${escapeHtml(p.id)}"
                        title="${escapeHtml(p.label)}"
                      >
                        <span>${escapeHtml(pillText)}</span>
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
              ${unresolved.length > 0 ? `Priority Review Quest (${unresolved.length} to practice)` : 'Priority Review Quest (All Clear!)'}
            </h3>
            <p class="review-banner-sub">
              ${unresolved.length > 0
                ? 'Missed questions across all books appear here first. Try them again to turn them into stars!'
                : 'Awesome job! No missed questions waiting right now. Pick a quest below to earn more stars!'}
            </p>
          </div>
        </div>
        <button id="btn-start-review" class="touch-btn ${unresolved.length > 0 ? 'btn-primary' : 'btn-mint'}" type="button" ${unresolved.length === 0 ? 'disabled' : ''}>
          <span>${unresolved.length > 0 ? 'Start Priority Review' : 'All Caught Up'}</span>
          <span aria-hidden="true">→</span>
        </button>
      </section>

      ${
        idiomsList.length > 0
          ? renderIdiomStudySectionHtml(idiomsList, state.data.meta.weekLabel)
          : ''
      }

      ${
        idiomLevels.length > 0
          ? renderIdiomPracticeSectionHtml(idiomLevels, allIdiomQuestions, unresolved)
          : ''
      }

      ${
        readingData && readingData.keySentences.length > 0
          ? renderReadingSectionHtml(readingData)
          : ''
      }

      ${
        mathLevels.length > 0 && (state.data.meta.isChapterPack || state.data.meta.isOlympiadPack)
          ? renderMathSectionHtml(mathLevels, allMathQuestions, unresolved)
          : ''
      }

      ${
        !readingData && chapterKeySentences.length > 0
          ? renderKeySentencesSectionHtml(chapterKeySentences, state.data.sourceNote, state.data.meta.weekLabel)
          : ''
      }

      ${
        enLevels.length > 0
          ? `
            <div class="section-heading">
              <h3>${state.data.meta.isChapterPack ? '🎧 Math Vocabulary Phonics' : '🎧 English Phonics World'}</h3>
              <span class="section-tag">Listen &amp; Spell · No Full-Word Hints</span>
            </div>
            <div class="level-grid" id="en-level-grid">
              ${enLevels.map((lvl) => renderLevelCardHtml(lvl)).join('')}
            </div>
          `
          : ''
      }

      ${
        mathLevels.length > 0 && !state.data.meta.isChapterPack && !state.data.meta.isOlympiadPack
          ? renderMathSectionHtml(mathLevels, allMathQuestions, unresolved)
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

    mainEl.querySelectorAll('.series-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => selectSeries(btn.getAttribute('data-series')));
    });

    mainEl.querySelectorAll('.pack-pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => selectPack(btn.getAttribute('data-pack-id')));
    });

    const reviewBtn = document.getElementById('btn-start-review');
    if (reviewBtn && unresolved.length > 0) {
      reviewBtn.addEventListener('click', startReviewSession);
    }

    mainEl.querySelectorAll('.level-card').forEach((card) => {
      card.addEventListener('click', () => startLevelSession(card.getAttribute('data-level-id')));
    });

    mainEl.querySelectorAll('.math-chip-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qId = btn.getAttribute('data-math-qid');
        if (mathLevelId) startLevelSession(mathLevelId, qId);
      });
    });

    mainEl.querySelectorAll('.idiom-chip-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lvlId = btn.getAttribute('data-idiom-level-id');
        const qId = btn.getAttribute('data-idiom-qid');
        if (lvlId) startLevelSession(lvlId, qId);
      });
    });

    const toggleIdiomTableBtn = document.getElementById('btn-toggle-idiom-table');
    if (toggleIdiomTableBtn) {
      toggleIdiomTableBtn.addEventListener('click', () => {
        state.idiomTableCollapsed = !state.idiomTableCollapsed;
        renderHome();
      });
    }

    const jumpIdiomPracticeBtn = document.getElementById('btn-jump-idiom-practice');
    if (jumpIdiomPracticeBtn) {
      jumpIdiomPracticeBtn.addEventListener('click', () => {
        const target = document.getElementById('idiom-practice-section');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    const idiomSearchInput = document.getElementById('input-idiom-search');
    if (idiomSearchInput) {
      idiomSearchInput.addEventListener('input', (e) => {
        state.idiomSearchQuery = String(e.target.value || '');
        const query = state.idiomSearchQuery.trim();
        const cards = mainEl.querySelectorAll('.idiom-entry-card');
        let visibleCount = 0;
        cards.forEach((card) => {
          const haystack = card.getAttribute('data-search-text') || '';
          const match = !query || haystack.includes(query);
          card.classList.toggle('hidden', !match);
          if (match) visibleCount += 1;
        });
        const countEl = document.getElementById('idiom-search-count');
        if (countEl) {
          countEl.textContent = query ? `符合 ${visibleCount} / ${idiomsList.length} 個成語` : `共 ${idiomsList.length} 個成語`;
        }
      });
    }

    mainEl.querySelectorAll('.btn-speak-idiom').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-idiom-idx'));
        const item = idiomsList[idx];
        if (!item) return;
        playTone(520, 0.06, 'sine', 0.05);
        speakText(`${item.idiom}。意思是：${item.meaning} 例句：${item.example}`, 0.85);
      });
    });

    const activeSentences = readingData && readingData.keySentences.length > 0
      ? readingData.keySentences
      : chapterKeySentences;
    const sentenceRowEls = Array.from(mainEl.querySelectorAll('.story-sentence-item'));

    const btnReadAll = document.getElementById('btn-read-all-sentences');
    if (btnReadAll && activeSentences.length > 0) {
      btnReadAll.addEventListener('click', () => {
        playTone(520, 0.07, 'sine', 0.05);
        speakSentenceSequence(activeSentences, sentenceRowEls, 0.86);
      });
    }

    const btnReadAllSlow = document.getElementById('btn-read-all-sentences-slow');
    if (btnReadAllSlow && activeSentences.length > 0) {
      btnReadAllSlow.addEventListener('click', () => {
        playTone(460, 0.07, 'sine', 0.05);
        speakSentenceSequence(activeSentences, sentenceRowEls, 0.7);
      });
    }

    mainEl.querySelectorAll('.btn-speak-sentence').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-sentence-idx'));
        const text = activeSentences[idx];
        if (!text) return;
        sentenceRowEls.forEach((el) => el.classList.remove('speaking'));
        if (sentenceRowEls[idx]) {
          sentenceRowEls[idx].classList.add('speaking');
          setTimeout(() => sentenceRowEls[idx]?.classList.remove('speaking'), 2400);
        }
        playTone(520, 0.06, 'sine', 0.05);
        speakEnglish(text, 0.84);
      });
    });

    const btnSpeakWeeklyQ = document.getElementById('btn-speak-weekly-question');
    if (btnSpeakWeeklyQ && readingData?.weeklyQuestion) {
      btnSpeakWeeklyQ.addEventListener('click', () => {
        playTone(520, 0.06, 'sine', 0.05);
        speakEnglish(readingData.weeklyQuestion, 0.86);
      });
    }
  }

  function renderReadingSectionHtml(reading) {
    return `
      <div class="section-heading">
        <h3>📖 Story Reading &amp; Sentences</h3>
        <span class="section-tag">${escapeHtml(reading.genre || 'Story Reading')} · Read Aloud</span>
      </div>
      <section id="story-reading-card" class="story-reading-card" aria-label="Story reading sentences">
        <div class="story-reading-header">
          <div>
            <div class="story-reading-badges">
              ${reading.genre ? `<span class="story-genre-badge">${escapeHtml(reading.genre)}</span>` : ''}
              <span class="story-count-badge">${reading.keySentences.length} Story Sentences</span>
            </div>
            <h4 class="story-reading-title">${escapeHtml(reading.title || 'Weekly Story')}</h4>
          </div>
          <div class="story-reading-actions">
            <button id="btn-read-all-sentences" class="touch-btn btn-primary" type="button">
              <span aria-hidden="true">🔊</span>
              <span>Read Story Aloud</span>
            </button>
            <button id="btn-read-all-sentences-slow" class="touch-btn btn-secondary" type="button">
              <span aria-hidden="true">🐢</span>
              <span>Read Slowly</span>
            </button>
          </div>
        </div>

        ${
          reading.weeklyQuestion
            ? `
              <div class="weekly-question-box">
                <div class="weekly-question-copy">
                  <span class="weekly-question-label">❓ Weekly Question</span>
                  <p class="weekly-question-text">${escapeHtml(reading.weeklyQuestion)}</p>
                </div>
                <button id="btn-speak-weekly-question" class="touch-btn btn-ghost" type="button" aria-label="Listen to weekly question">
                  <span aria-hidden="true">🔊</span>
                  <span>Listen</span>
                </button>
              </div>
            `
            : ''
        }

        <ol class="story-sentences-list">
          ${reading.keySentences
            .map(
              (sentence, idx) => `
                <li class="story-sentence-item" data-sentence-row="${idx}">
                  <span class="story-sentence-num">${idx + 1}</span>
                  <p class="story-sentence-text">${escapeHtml(sentence)}</p>
                  <button class="touch-btn btn-ghost btn-speak-sentence" type="button" data-sentence-idx="${idx}" aria-label="Listen to sentence ${idx + 1}">
                    <span aria-hidden="true">🔊</span>
                    <span>Listen</span>
                  </button>
                </li>
              `
            )
            .join('')}
        </ol>

        ${
          reading.sentencePatterns && reading.sentencePatterns.length > 0
            ? `
              <div class="sentence-patterns-box">
                <span class="sentence-patterns-label">✍️ Sentence Patterns</span>
                <div class="sentence-patterns-list">
                  ${reading.sentencePatterns
                    .map((pat) => `<span class="sentence-pattern-chip">${escapeHtml(pat)}</span>`)
                    .join('')}
                </div>
              </div>
            `
            : ''
        }
      </section>
    `;
  }

  function renderKeySentencesSectionHtml(sentences, sourceNote, chapterLabel) {
    return `
      <div class="section-heading">
        <h3>💬 Chapter Key Sentences</h3>
        <span class="section-tag">English Math Language · Read Aloud</span>
      </div>
      <section id="key-sentences-card" class="story-reading-card math-sentences-card" aria-label="Chapter key sentences">
        <div class="story-reading-header">
          <div>
            <div class="story-reading-badges">
              <span class="story-genre-badge math-sentence-badge">Key Math Sentences</span>
              <span class="story-count-badge">${sentences.length} Sentences</span>
            </div>
            <h4 class="story-reading-title">${escapeHtml(chapterLabel || 'Key Sentences')}</h4>
          </div>
          <div class="story-reading-actions">
            <button id="btn-read-all-sentences" class="touch-btn btn-mint" type="button">
              <span aria-hidden="true">🔊</span>
              <span>Read All Aloud</span>
            </button>
            <button id="btn-read-all-sentences-slow" class="touch-btn btn-secondary" type="button">
              <span aria-hidden="true">🐢</span>
              <span>Read Slowly</span>
            </button>
          </div>
        </div>

        <ol class="story-sentences-list">
          ${sentences
            .map(
              (sentence, idx) => `
                <li class="story-sentence-item" data-sentence-row="${idx}">
                  <span class="story-sentence-num">${idx + 1}</span>
                  <p class="story-sentence-text">${escapeHtml(sentence)}</p>
                  <button class="touch-btn btn-ghost btn-speak-sentence" type="button" data-sentence-idx="${idx}" aria-label="Listen to sentence ${idx + 1}">
                    <span aria-hidden="true">🔊</span>
                    <span>Listen</span>
                  </button>
                </li>
              `
            )
            .join('')}
        </ol>
      </section>
    `;
  }

  function renderIdiomStudySectionHtml(idioms, titleLabel) {
    const query = (state.idiomSearchQuery || '').trim();
    const visibleCount = query
      ? idioms.filter((it) => `${it.id} ${it.idiom} ${it.zhuyin} ${it.meaning} ${it.example}`.includes(query)).length
      : idioms.length;

    return `
      <div class="section-heading">
        <h3>📜 成語學習表（先看再做題）</h3>
        <span class="section-tag">共 ${idioms.length} 個成語 · 含注音／意思／例句</span>
      </div>
      <section id="idiom-study-card" class="story-reading-card idiom-study-card" aria-label="成語學習表">
        <div class="story-reading-header">
          <div>
            <div class="story-reading-badges">
              <span class="story-genre-badge idiom-badge">國語成語複習</span>
              <span id="idiom-search-count" class="story-count-badge">${query ? `符合 ${visibleCount} / ${idioms.length} 個成語` : `共 ${idioms.length} 個成語`}</span>
            </div>
            <h4 class="story-reading-title">${escapeHtml(titleLabel || '成語總表')}</h4>
          </div>
          <div class="story-reading-actions">
            <button id="btn-jump-idiom-practice" class="touch-btn btn-primary" type="button">
              <span aria-hidden="true">🎯</span>
              <span>開始做題</span>
            </button>
            <button id="btn-toggle-idiom-table" class="touch-btn btn-secondary" type="button">
              <span aria-hidden="true">${state.idiomTableCollapsed ? '👀' : '🙈'}</span>
              <span>${state.idiomTableCollapsed ? '展開成語表' : '收合成語表'}</span>
            </button>
          </div>
        </div>

        ${
          state.idiomTableCollapsed
            ? `
              <p class="idiom-collapsed-note">成語表已收合，專心做題去吧！需要複習時隨時可按「展開成語表」。</p>
            `
            : `
              <div class="idiom-search-bar">
                <span aria-hidden="true">🔍</span>
                <input
                  id="input-idiom-search"
                  class="idiom-search-input"
                  type="search"
                  placeholder="搜尋成語、注音、意思或例句…"
                  value="${escapeHtml(state.idiomSearchQuery || '')}"
                  aria-label="搜尋成語"
                >
              </div>
              <div class="idiom-grid" id="idiom-table-grid">
                ${idioms
                  .map((item, idx) => {
                    const searchText = `${item.id} ${item.idiom} ${item.zhuyin} ${item.meaning} ${item.example}`;
                    const isHidden = query && !searchText.includes(query);
                    const safeExample = escapeHtml(item.example).replace(
                      new RegExp(escapeRegExp(escapeHtml(item.idiom)), 'g'),
                      `<strong class="idiom-in-example">${escapeHtml(item.idiom)}</strong>`
                    );
                    return `
                      <article class="idiom-entry-card ${isHidden ? 'hidden' : ''}" data-search-text="${escapeHtml(searchText)}">
                        <div class="idiom-entry-top">
                          <div class="idiom-entry-heading">
                            <span class="idiom-entry-num">${escapeHtml(item.id)}</span>
                            <span class="idiom-entry-word">${escapeHtml(item.idiom)}</span>
                            <span class="idiom-entry-zhuyin">${escapeHtml(item.zhuyin)}</span>
                          </div>
                          <button class="touch-btn btn-ghost btn-speak-idiom" type="button" data-idiom-idx="${idx}" aria-label="朗讀 ${escapeHtml(item.idiom)}">
                            <span aria-hidden="true">🔊</span>
                            <span>朗讀</span>
                          </button>
                        </div>
                        <div class="idiom-entry-body">
                          <p class="idiom-entry-row"><span class="idiom-row-label">意思</span><span>${escapeHtml(item.meaning)}</span></p>
                          <p class="idiom-entry-row"><span class="idiom-row-label idiom-row-label-ex">例句</span><span>${safeExample}</span></p>
                        </div>
                      </article>
                    `;
                  })
                  .join('')}
              </div>
            `
        }
      </section>
    `;
  }

  function renderIdiomPracticeSectionHtml(idiomLevels, allIdiomQuestions, unresolved) {
    return `
      <div id="idiom-practice-section" class="section-heading">
        <h3>🎯 成語練習關卡（共 ${allIdiomQuestions.length} 題）</h3>
        <span class="section-tag">點選項作答 · 提示不洩漏答案</span>
      </div>
      <div class="level-grid" id="idiom-level-grid">
        ${idiomLevels.map((lvl) => renderLevelCardHtml(lvl)).join('')}
      </div>
      ${
        allIdiomQuestions.length > 0
          ? `
            <details class="quick-jump-details">
              <summary class="quick-jump-summary">⚡ 快速跳題（全部 ${allIdiomQuestions.length} 題 · 點題號直接開始）</summary>
              <div class="math-quick-strip compact idiom-quick-strip" aria-label="快速選擇成語題目">
                ${allIdiomQuestions
                  .map((q) => {
                    const hasErr = unresolved.some((e) => e.questionId === q.id);
                    const chipTitle = `${q.shortId} · ${q.topicType}`;
                    return `
                      <button
                        class="math-chip-btn compact idiom-chip-btn"
                        type="button"
                        data-idiom-level-id="${escapeHtml(q._levelId)}"
                        data-idiom-qid="${escapeHtml(q.id)}"
                        title="${escapeHtml(chipTitle)}"
                      >
                        <span>${hasErr ? '🎯' : q.questionType === 'idiom_match' ? '🔗' : '📜'}</span>
                        <span>${escapeHtml(q.shortId)}</span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            </details>
          `
          : ''
      }
    `;
  }

  function renderMathSectionHtml(mathLevels, allMathQuestions, unresolved) {
    const isOlympiad = Boolean(state.data?.meta?.isOlympiadPack);
    const isCompact = allMathQuestions.length > 12;
    return `
      <div class="section-heading">
        <h3>${isOlympiad ? '🏆 Math Olympiad Practice (數學奧林匹克)' : '🧩 Math Logic Garden'}</h3>
        <span class="section-tag">${isOlympiad ? 'Select Grade · Step-by-Step Hints · No Direct Answer' : 'Circle Keywords · Draw a Picture · Parent Co-Learning'}</span>
      </div>
      <div class="level-grid" id="math-level-grid">
        ${mathLevels.map((lvl) => renderLevelCardHtml(lvl)).join('')}
      </div>
      ${
        allMathQuestions.length > 0
          ? `
            <div class="math-quick-strip ${isCompact ? 'compact' : ''}" aria-label="Quick select math logic question">
              ${allMathQuestions
                .map((q) => {
                  const hasErr = unresolved.some((e) => e.questionId === q.id);
                  const chipTitle = q.topicType ? `${q.shortId || q.id} · ${q.topicType}` : (q.shortId || q.id);
                  return `
                    <button class="math-chip-btn ${isCompact ? 'compact' : ''}" type="button" data-math-qid="${escapeHtml(q.id)}" title="${escapeHtml(chipTitle)}">
                      <span>${hasErr ? '🎯' : isOlympiad ? '🏆' : '🧩'}</span>
                      <span>${isCompact ? escapeHtml(q.shortId || q.id) : `Jump to ${escapeHtml(q.shortId || q.id)}`}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          `
          : ''
      }
    `;
  }

  function renderLevelCardHtml(level) {
    const isCleared = state.progress.clearedLevels.includes(level.id);
    const pendingInLevel = getUnresolvedErrors().filter((e) => e.levelId === level.id).length;
    const isEn = level.mode === 'english';
    const isIdiom = level.mode === 'idiom';
    const statusLabel = isIdiom
      ? (isCleared ? '已通關 ⭐' : '開始練習')
      : (isCleared ? 'Cleared ⭐' : 'Play Now');
    const countLabel = isEn
      ? `${level.questions.length} Phonics Words`
      : isIdiom
        ? `${level.questions.length} 題成語練習`
        : `${level.questions.length} Math Challenges`;
    const reviewHint = pendingInLevel > 0 ? (isIdiom ? `• ${pendingInLevel} 題待複習` : `• ${pendingInLevel} to review`) : '';
    const startText = isIdiom ? '開始 →' : 'Start →';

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
          <span>${startText}</span>
        </div>
      </button>
    `;
  }

  // ---------- Session Lifecycle ----------
  function startLevelSession(levelId, startQuestionId = null) {
    stopSpeech();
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
    stopSpeech();
    const unresolved = getUnresolvedErrors();
    if (unresolved.length === 0) return;
    const questions = unresolved
      .map((entry) => state.questionIndex.get(entry.questionId))
      .filter(Boolean);

    state.view = 'play';
    state.activeSession = {
      isReview: true,
      levelId: 'review-mission',
      title: 'Priority Review Quest',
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
      const rawChars = q.word.toLowerCase().split('');
      const playableChars = rawChars.filter((ch) => ch !== ' ');
      const distractors = (q.distractorLetters || ['m', 's', 'r']).map((c) => c.toLowerCase());
      const bank = shuffleArray([...playableChars, ...distractors]).map((letter, idx) => ({
        tileId: `tile-${idx}-${letter}`,
        letter,
        used: false,
      }));
      session.questionState = {
        rawChars,
        slots: Array(playableChars.length).fill(null),
        bank,
        attempts: 0,
        hintLevel: 0,
        solved: false,
        feedbackType: null,
        feedbackMessage: '',
      };
    } else if (q._mode === 'idiom') {
      if (q.questionType === 'idiom_match') {
        const leftIdioms = (q.matchPairs || []).map((p) => p.idiom);
        let rightMeanings = shuffleArray((q.matchPairs || []).map((p) => p.meaning));
        if (
          rightMeanings.length > 1 &&
          rightMeanings.every((m, idx) => m === q.matchPairs[idx].meaning)
        ) {
          rightMeanings = [...rightMeanings.slice(1), rightMeanings[0]];
        }
        session.questionState = {
          questionType: 'idiom_match',
          leftIdioms,
          rightMeanings,
          selectedLeft: null,
          selectedRight: null,
          matchedPairs: {}, // { [idiom]: meaning }
          attempts: 0,
          revealedSteps: 1,
          solved: false,
          solvedByParent: false,
          feedbackType: null,
          feedbackMessage: '',
        };
      } else {
        session.questionState = {
          questionType: 'idiom_mc',
          options: shuffleArray(q.options || []),
          selectedOption: null,
          attempts: 0,
          revealedSteps: 1,
          solved: false,
          solvedByParent: false,
          feedbackType: null,
          feedbackMessage: '',
        };
      }
    } else {
      session.questionState = {
        inputValue: '',
        attempts: 0,
        activeScaffoldTab: 'keywords',
        revealedSteps: 1,
        showScratchpad: q.inputType === 'colearn_open',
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
    updateTopBarHeader();
    updateTopBarStats();
    playSuccessChime();

    mainEl.innerHTML = `
      <section class="stage-card complete-card">
        <div class="complete-trophy" aria-hidden="true">🏆✨</div>
        <h2 class="complete-title">Amazing Job, ${escapeHtml(state.data.meta.studentName)}!</h2>
        <p class="complete-sub">
          You completed "${escapeHtml(session.title)}" and earned ${session.earnedStars} shiny star(s)!
        </p>
        <div class="action-row">
          <button id="btn-complete-home" class="touch-btn btn-primary" type="button">
            <span>Back to Map</span>
          </button>
          <button id="btn-complete-replay" class="touch-btn btn-secondary" type="button">
            <span>Play Again</span>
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

    updateTopBarHeader();
    updateTopBarStats();

    if (question._mode === 'english') {
      renderEnglishPhonicsStage(session, question);
    } else if (question._mode === 'idiom') {
      renderIdiomStage(session, question);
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

    let slotCursor = 0;
    const slotsHtml = qs.rawChars
      .map((ch) => {
        if (ch === ' ') return '<span class="slot-space-gap" aria-hidden="true"></span>';
        const idx = slotCursor;
        slotCursor += 1;
        const tileId = qs.slots[idx];
        const tile = qs.bank.find((t) => t.tileId === tileId);
        const cls = qs.solved ? 'filled correct' : tile ? 'filled' : '';
        return `
          <button class="letter-slot ${cls}" type="button" data-slot-idx="${idx}" ${qs.solved ? 'disabled' : ''} aria-label="Letter slot ${idx + 1}">
            ${tile ? escapeHtml(tile.letter) : ''}
          </button>
        `;
      })
      .join('');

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
          ${slotsHtml}
        </div>

        <p class="letter-bank-label">Tap the tiles to build what you hear (${qs.slots.length} letters):</p>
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
        qs.bank.forEach((t) => { t.used = false; });
        renderPlayStage();
      });
    }

    const checkBtn = document.getElementById('btn-en-check');
    if (checkBtn) checkBtn.addEventListener('click', () => handleEnglishCheck(session, q));

    const nextBtn = document.getElementById('btn-next-question');
    if (nextBtn) nextBtn.addEventListener('click', advanceToNextQuestion);

    const hintReplayBtn = document.getElementById('btn-hint-replay');
    if (hintReplayBtn) hintReplayBtn.addEventListener('click', () => playSlowPhonicsSequence(q, chipEls));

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
    const target = q.word.toLowerCase().replace(/\s+/g, '');

    if (spelled === target) {
      qs.solved = true;
      qs.feedbackType = 'success';
      qs.feedbackMessage = 'Awesome listening! You matched every sound and earned a shiny star!';
      session.earnedStars += 1;
      state.progress.stars += 1;
      saveProgress();
      if (session.isReview) markErrorResolved(q.id);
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
          ? `Nice try! ${matchedPositions} of ${target.length} letters are in the right spot. Listen carefully and adjust the other sounds!`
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

  // ---------- Idiom Practice Stage (Multiple Choice + Tap-to-Match, Strictly No Answer/Explanation Leak) ----------
  function renderIdiomStage(session, q) {
    const qs = session.questionState;
    const total = session.questions.length;
    const pct = Math.round(((session.currentIndex + (qs.solved ? 1 : 0)) / total) * 100);
    const displayTag = q.shortId || q.id;
    const isMatch = qs.questionType === 'idiom_match';
    const pairNumbers = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];

    const pairedCount = isMatch ? Object.keys(qs.matchedPairs).length : 0;
    const canSubmit = isMatch
      ? pairedCount === qs.leftIdioms.length && qs.leftIdioms.length > 0
      : qs.selectedOption !== null;

    // Build pair index lookup for matching UI (based ONLY on student's current selections)
    const leftPairIndex = new Map();
    const rightPairIndex = new Map();
    if (isMatch) {
      let colorCursor = 0;
      qs.leftIdioms.forEach((idiom) => {
        const meaning = qs.matchedPairs[idiom];
        if (meaning) {
          leftPairIndex.set(idiom, colorCursor);
          rightPairIndex.set(meaning, colorCursor);
          colorCursor += 1;
        }
      });
    }

    const optionLetters = ['A', 'B', 'C', 'D', 'E', 'F'];
    const answerAreaHtml = isMatch
      ? `
        <div class="idiom-match-wrap">
          <div class="match-board">
            <div class="match-col" aria-label="成語列表">
              <div class="match-col-title">📜 成語</div>
              ${qs.leftIdioms
                .map((idiom, idx) => {
                  const pIdx = leftPairIndex.has(idiom) ? leftPairIndex.get(idiom) : -1;
                  const isSel = qs.selectedLeft === idiom;
                  const cls = [
                    'match-item-btn',
                    isSel ? 'active' : '',
                    pIdx >= 0 ? `paired pair-color-${pIdx % 5}` : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return `
                    <button
                      class="${cls}"
                      type="button"
                      data-left-idx="${idx}"
                      ${qs.solved ? 'disabled' : ''}
                    >
                      ${pIdx >= 0 ? `<span class="match-pair-badge">${pairNumbers[pIdx] || pIdx + 1}</span>` : '<span class="match-dot">•</span>'}
                      <span class="match-item-text match-idiom-text">${escapeHtml(idiom)}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>

            <div class="match-col" aria-label="意思列表">
              <div class="match-col-title">💬 意思</div>
              ${qs.rightMeanings
                .map((meaning, idx) => {
                  const pIdx = rightPairIndex.has(meaning) ? rightPairIndex.get(meaning) : -1;
                  const isSel = qs.selectedRight === meaning;
                  const cls = [
                    'match-item-btn',
                    isSel ? 'active' : '',
                    pIdx >= 0 ? `paired pair-color-${pIdx % 5}` : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return `
                    <button
                      class="${cls}"
                      type="button"
                      data-right-idx="${idx}"
                      ${qs.solved ? 'disabled' : ''}
                    >
                      ${pIdx >= 0 ? `<span class="match-pair-badge">${pairNumbers[pIdx] || pIdx + 1}</span>` : '<span class="match-dot">•</span>'}
                      <span class="match-item-text">${escapeHtml(meaning)}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>
          <p class="match-status-note">
            已配對 <strong>${pairedCount} / ${qs.leftIdioms.length}</strong> 組（點選已配對的項目可以取消重配）
          </p>
        </div>
      `
      : `
        <div class="choice-grid idiom-choice-grid" role="radiogroup" aria-label="選擇成語選項">
          ${qs.options
            .map((opt, idx) => {
              const isSelected = qs.selectedOption === opt;
              const isCorrectRevealed = qs.solved && opt === q.answer;
              const cls = [
                'choice-btn',
                'idiom-choice-btn',
                isSelected ? 'selected' : '',
                isCorrectRevealed ? 'correct-choice' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return `
                <button
                  class="${cls}"
                  type="button"
                  data-opt-idx="${idx}"
                  aria-pressed="${isSelected}"
                  ${qs.solved ? 'disabled' : ''}
                >
                  <span class="choice-letter">${optionLetters[idx] || idx + 1}</span>
                  <span class="choice-label-text">${escapeHtml(opt)}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      `;

    const steps = q.stepsHint || [];
    const shownSteps = steps.slice(0, qs.revealedSteps);

    mainEl.innerHTML = `
      <section id="idiom-stage" class="stage-card">
        <div class="stage-header">
          <div class="stage-title-group">
            <span class="stage-badge ${session.isReview ? 'review-tag' : 'idiom-stage-tag'}">
              ${session.isReview ? `🎯 Priority Review · ${escapeHtml(displayTag)}` : `📜 國語成語 · ${escapeHtml(displayTag)}`}
            </span>
            ${q.topicType ? `<span class="stage-badge topic-tag">🏷️ ${escapeHtml(q.topicType)}</span>` : ''}
          </div>
          <div class="progress-wrap">
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%"></div>
            </div>
            <span class="progress-text">第 ${session.currentIndex + 1} / ${total} 題</span>
          </div>
        </div>

        <div class="math-prompt-box idiom-prompt-box">
          <p class="math-prompt-text">${escapeHtml(q.prompt)}</p>
          <div class="action-row" style="justify-content: flex-start; margin-top: 14px;">
            <button id="btn-read-idiom-q" class="touch-btn btn-primary" type="button">
              <span aria-hidden="true">🔊</span>
              <span>朗讀題目</span>
            </button>
            <button id="btn-read-idiom-q-slow" class="touch-btn btn-secondary" type="button">
              <span aria-hidden="true">🐢</span>
              <span>慢速朗讀</span>
            </button>
          </div>
        </div>

        ${answerAreaHtml}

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
                ${
                  isMatch
                    ? `
                      <button id="btn-idiom-reset-match" class="touch-btn btn-ghost" type="button" ${pairedCount === 0 ? 'disabled' : ''}>
                        <span aria-hidden="true">↺</span>
                        <span>重新配對</span>
                      </button>
                    `
                    : ''
                }
                <button id="btn-idiom-hint" class="touch-btn btn-amber" type="button">
                  <span aria-hidden="true">💡</span>
                  <span>提示</span>
                </button>
                <button id="btn-idiom-check" class="touch-btn btn-mint" type="button" ${!canSubmit ? 'disabled' : ''}>
                  <span aria-hidden="true">✅</span>
                  <span>${isMatch ? '確認配對' : '確認答案'}</span>
                </button>
              `
          }
        </div>

        ${
          !qs.solved
            ? `
              <div class="parent-check-bar">
                <div class="parent-check-copy">
                  <strong>👨‍👩‍👧 家長共學確認（Parent Check）</strong>
                  <span>答案與解析在答對或 Parent Check 前不會顯示；口頭引導完成後可由家長點選確認。</span>
                </div>
                <button id="btn-idiom-parent-check" class="touch-btn btn-secondary" type="button">
                  <span aria-hidden="true">✅</span>
                  <span>Parent Check</span>
                </button>
              </div>
            `
            : ''
        }

        ${
          qs.feedbackType === 'success'
            ? `
              <div class="feedback-box success" role="status">
                <h3 class="feedback-title">🌟 ${qs.solvedByParent ? '家長確認完成！' : `答對了，${escapeHtml(state.data.meta.studentName)} 太棒了！`}</h3>
                <p class="feedback-text">
                  你完成了 ${escapeHtml(displayTag)}（${escapeHtml(q.topicType)}），獲得 1 顆閃亮星星！
                </p>
                <div class="explanation-recap">
                  ${
                    isMatch
                      ? `
                        <p class="explanation-answer"><strong>✅ 正確配對：</strong></p>
                        <ul class="match-answer-list">
                          ${(q.matchPairs || [])
                            .map((p) => `<li><strong>${escapeHtml(p.idiom)}</strong> ＝ ${escapeHtml(p.meaning)}</li>`)
                            .join('')}
                        </ul>
                      `
                      : `<p class="explanation-answer"><strong>✅ 正確答案：</strong>${escapeHtml(q.answer)}</p>`
                  }
                  ${q.explanation ? `<p class="explanation-detail"><strong>💡 成語解析：</strong>${escapeHtml(q.explanation)}</p>` : ''}
                  ${
                    q.explanation
                      ? `
                        <div style="margin-top: 6px;">
                          <button id="btn-read-idiom-explanation" class="touch-btn btn-ghost" type="button">
                            <span aria-hidden="true">🔊</span>
                            <span>朗讀解析</span>
                          </button>
                        </div>
                      `
                      : ''
                  }
                </div>
              </div>
            `
            : ''
        }

        ${
          qs.feedbackType === 'hint'
            ? `
              <div class="feedback-box hint" role="status">
                <h3 class="feedback-title">💡 小提示（不直接給答案喔！）</h3>
                ${qs.feedbackMessage ? `<p class="feedback-text">${escapeHtml(qs.feedbackMessage)}</p>` : ''}
                ${
                  shownSteps.length > 0
                    ? `
                      <div class="scaffold-panel">
                        <ol class="steps-list">
                          ${shownSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
                        </ol>
                        ${
                          qs.revealedSteps < steps.length
                            ? `
                              <div style="margin-top: 12px;">
                                <button id="btn-idiom-next-hint" class="touch-btn btn-amber" type="button">
                                  <span aria-hidden="true">💡</span>
                                  <span>下一個提示 (${qs.revealedSteps}/${steps.length})</span>
                                </button>
                              </div>
                            `
                            : ''
                        }
                      </div>
                    `
                    : ''
                }
                <div class="parent-colearn-card">
                  <span style="font-size: 28px; line-height: 1;" aria-hidden="true">👨‍👩‍👧</span>
                  <div>
                    <strong>家長引導小提醒</strong>
                    <span>${escapeHtml(q.parentPrompt)}</span>
                  </div>
                </div>
              </div>
            `
            : ''
        }
      </section>
    `;

    document.getElementById('btn-read-idiom-q').addEventListener('click', () => {
      playTone(520, 0.07, 'sine', 0.05);
      speakText(q.prompt, 0.88);
    });

    document.getElementById('btn-read-idiom-q-slow').addEventListener('click', () => {
      playTone(460, 0.07, 'sine', 0.05);
      speakText(q.prompt, 0.72);
    });

    if (!qs.solved) {
      if (isMatch) {
        mainEl.querySelectorAll('[data-left-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.getAttribute('data-left-idx'));
            const idiom = qs.leftIdioms[idx];
            if (!idiom) return;
            playTone(520, 0.05, 'sine', 0.05);
            if (qs.matchedPairs[idiom]) {
              delete qs.matchedPairs[idiom];
              qs.selectedLeft = null;
            } else if (qs.selectedLeft === idiom) {
              qs.selectedLeft = null;
            } else if (qs.selectedRight) {
              qs.matchedPairs[idiom] = qs.selectedRight;
              qs.selectedLeft = null;
              qs.selectedRight = null;
            } else {
              qs.selectedLeft = idiom;
            }
            renderPlayStage();
          });
        });

        mainEl.querySelectorAll('[data-right-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.getAttribute('data-right-idx'));
            const meaning = qs.rightMeanings[idx];
            if (!meaning) return;
            playTone(560, 0.05, 'sine', 0.05);
            const existingLeft = Object.keys(qs.matchedPairs).find((k) => qs.matchedPairs[k] === meaning);
            if (existingLeft) {
              delete qs.matchedPairs[existingLeft];
              qs.selectedRight = null;
            } else if (qs.selectedRight === meaning) {
              qs.selectedRight = null;
            } else if (qs.selectedLeft) {
              qs.matchedPairs[qs.selectedLeft] = meaning;
              qs.selectedLeft = null;
              qs.selectedRight = null;
            } else {
              qs.selectedRight = meaning;
            }
            renderPlayStage();
          });
        });

        const resetBtn = document.getElementById('btn-idiom-reset-match');
        if (resetBtn) {
          resetBtn.addEventListener('click', () => {
            qs.matchedPairs = {};
            qs.selectedLeft = null;
            qs.selectedRight = null;
            renderPlayStage();
          });
        }
      } else {
        mainEl.querySelectorAll('.idiom-choice-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.getAttribute('data-opt-idx'));
            qs.selectedOption = qs.options[idx];
            playTone(520, 0.05, 'sine', 0.05);
            renderPlayStage();
          });
        });
      }

      const hintBtn = document.getElementById('btn-idiom-hint');
      if (hintBtn) {
        hintBtn.addEventListener('click', () => {
          qs.feedbackType = 'hint';
          if (!qs.feedbackMessage) {
            qs.feedbackMessage = '先看看下面的步驟提示，慢慢思考每個成語的意思喔！';
          }
          playTone(480, 0.06, 'sine', 0.05);
          renderPlayStage();
        });
      }

      const checkBtn = document.getElementById('btn-idiom-check');
      if (checkBtn) {
        checkBtn.addEventListener('click', () => handleIdiomCheck(session, q));
      }

      const parentCheckBtn = document.getElementById('btn-idiom-parent-check');
      if (parentCheckBtn) {
        parentCheckBtn.addEventListener('click', () => markIdiomSolved(session, q, true));
      }
    }

    const nextHintBtn = document.getElementById('btn-idiom-next-hint');
    if (nextHintBtn) {
      nextHintBtn.addEventListener('click', () => {
        qs.revealedSteps = Math.min(qs.revealedSteps + 1, steps.length);
        renderPlayStage();
      });
    }

    const readExpBtn = document.getElementById('btn-read-idiom-explanation');
    if (readExpBtn) {
      readExpBtn.addEventListener('click', () => {
        playTone(520, 0.06, 'sine', 0.05);
        speakText(q.explanation, 0.88);
      });
    }

    const nextBtn = document.getElementById('btn-next-question');
    if (nextBtn) nextBtn.addEventListener('click', advanceToNextQuestion);
  }

  function handleIdiomCheck(session, q) {
    const qs = session.questionState;
    if (qs.questionType === 'idiom_match') {
      const pairs = q.matchPairs || [];
      if (Object.keys(qs.matchedPairs).length < pairs.length) return;
      let correctCount = 0;
      pairs.forEach((p) => {
        if (qs.matchedPairs[p.idiom] === p.meaning) correctCount += 1;
      });
      if (correctCount === pairs.length) {
        markIdiomSolved(session, q, false);
      } else {
        const summary = Object.entries(qs.matchedPairs)
          .map(([k, v]) => `${k}=${v}`)
          .join('; ');
        markIdiomWrong(
          session,
          q,
          summary,
          `已經配對正確 ${correctCount} / ${pairs.length} 組了！再仔細檢查剩下的成語意思，點選已配對項目就可以重新調整喔！`
        );
      }
    } else {
      if (qs.selectedOption === null) return;
      if (qs.selectedOption === q.answer) {
        markIdiomSolved(session, q, false);
      } else {
        markIdiomWrong(
          session,
          q,
          qs.selectedOption,
          '再想想看喔！看看下面的小提示，把選項的意思套回題目裡再檢查一次。'
        );
      }
    }
  }

  function markIdiomSolved(session, q, byParent = false) {
    const qs = session.questionState;
    qs.solved = true;
    qs.solvedByParent = Boolean(byParent);
    qs.feedbackType = 'success';
    session.earnedStars += 1;
    state.progress.stars += 1;
    saveProgress();
    if (session.isReview) markErrorResolved(q.id);
    playSuccessChime();
    speakText(byParent ? '太棒了，完成這題了！' : '答對了，太棒了！', 0.94);
    renderPlayStage();
  }

  function markIdiomWrong(session, q, submitted, feedbackMessage) {
    const qs = session.questionState;
    qs.attempts += 1;
    qs.feedbackType = 'hint';
    qs.feedbackMessage = feedbackMessage;
    qs.revealedSteps = Math.min(Math.max(qs.revealedSteps, qs.attempts), (q.stepsHint || []).length || 1);
    recordError(q, submitted);
    playGentleTryAgain();
    renderPlayStage();
    const stageEl = document.getElementById('idiom-stage');
    if (stageEl) {
      stageEl.classList.add('shake');
      setTimeout(() => stageEl.classList.remove('shake'), 400);
    }
  }

  // ---------- Math Logic Stage (100% English Questions & Scaffolding + Read Aloud + NO Direct Answer Reveal) ----------
  function renderMathLogicStage(session, q) {
    const qs = session.questionState;
    const total = session.questions.length;
    const pct = Math.round(((session.currentIndex + (qs.solved ? 1 : 0)) / total) * 100);
    const shouldHighlightPrompt = qs.feedbackType === 'hint';
    const promptHtml = shouldHighlightPrompt
      ? highlightKeywordsHtml(q.prompt, q.keywords)
      : escapeHtml(q.prompt);

    const isOpenCoLearn = q.inputType === 'colearn_open';
    const canSubmit = qs.inputValue.trim().length > 0;
    const displayTag = q.shortId || q.id;

    mainEl.innerHTML = `
      <section id="math-stage" class="stage-card">
        <div class="stage-header">
          <div class="stage-title-group">
            <span class="stage-badge ${session.isReview ? 'review-tag' : q.isOlympiad ? 'olympiad-tag' : 'math-tag'}">
              ${session.isReview ? `🎯 Priority Review · ${escapeHtml(q.id)}` : q.isOlympiad ? `🏆 Math Olympiad · ${escapeHtml(displayTag)}` : `🧩 Math Logic · ${escapeHtml(displayTag)}`}
            </span>
            ${q.topicType ? `<span class="stage-badge topic-tag">🏷️ ${escapeHtml(q.topicType)}</span>` : ''}
          </div>
          <div class="progress-wrap">
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%"></div>
            </div>
            <span class="progress-text">Question ${session.currentIndex + 1} / ${total}</span>
          </div>
        </div>

        <div class="math-prompt-box">
          <p class="math-prompt-text">${promptHtml}</p>
          <div class="action-row" style="justify-content: flex-start; margin-top: 14px;">
            <button id="btn-read-math" class="touch-btn btn-primary" type="button">
              <span aria-hidden="true">🔊</span>
              <span>Read Question Aloud</span>
            </button>
            <button id="btn-read-math-slow" class="touch-btn btn-secondary" type="button">
              <span aria-hidden="true">🐢</span>
              <span>Read Slowly</span>
            </button>
          </div>
        </div>

        ${
          isOpenCoLearn
            ? `
              <div class="colearn-open-card">
                <h3 class="feedback-title">👨‍👩‍👧 Draw &amp; Discuss Together (No Direct Answer)</h3>
                <p class="feedback-text">
                  ${
                    q.isOlympiad
                      ? '這題需要先畫圖、列表或推理！請在下方畫板寫下想法，跟爸爸媽媽一起討論解法，完成後再點「Parent Check: Great Job!」。'
                      : 'Use the scratchpad below to draw shapes, number bonds, or sentences, explain your thinking in English, and check with Mom or Dad!'
                  }
                </p>
              </div>
            `
            : `
              <div class="math-answer-area">
                ${renderNumberInputHtml(q, qs)}
              </div>
            `
        }

        <div class="action-row">
          ${
            qs.solved
              ? `
                <button id="btn-next-question" class="touch-btn btn-mint" type="button">
                  <span>${session.currentIndex + 1 < total ? 'Next Question' : 'Finish Level'}</span>
                  <span aria-hidden="true">→</span>
                </button>
              `
              : isOpenCoLearn
                ? `
                  <button id="btn-colearn-need-hint" class="touch-btn btn-amber" type="button">
                    <span aria-hidden="true">💡</span>
                    <span>Need a Hint (Save for Review)</span>
                  </button>
                  <button id="btn-colearn-pass" class="touch-btn btn-mint" type="button">
                    <span aria-hidden="true">✅</span>
                    <span>Parent Check: Great Job!</span>
                  </button>
                `
                : `
                  <button id="btn-toggle-scratchpad" class="touch-btn btn-secondary" type="button">
                    <span aria-hidden="true">✏️</span>
                    <span>${qs.showScratchpad ? 'Hide Scratchpad' : 'Open Scratchpad'}</span>
                  </button>
                  <button id="btn-math-hint" class="touch-btn btn-amber" type="button">
                    <span aria-hidden="true">💡</span>
                    <span>Hint</span>
                  </button>
                  <button id="btn-math-check" class="touch-btn btn-mint" type="button" ${!canSubmit ? 'disabled' : ''}>
                    <span aria-hidden="true">✅</span>
                    <span>Check Answer</span>
                  </button>
                `
          }
        </div>

        ${qs.showScratchpad ? renderScratchpadHtml() : ''}

        ${
          qs.feedbackType === 'success'
            ? `
              <div class="feedback-box success" role="status">
                <h3 class="feedback-title">🌟 Awesome Thinking, ${escapeHtml(state.data.meta.studentName)}!</h3>
                <p class="feedback-text">
                  ${
                    q.isOlympiad
                      ? `太棒了！你完成了 ${escapeHtml(displayTag)}，獲得 1 顆閃亮星星！`
                      : `You solved ${escapeHtml(displayTag)} all by yourself and earned 1 shiny star! Tell Mom or Dad how you figured it out in English!`
                  }
                </p>
                ${
                  q.explanation || (q.isOlympiad && q.answerDisplay)
                    ? `
                      <div class="explanation-recap">
                        ${q.answerDisplay ? `<p class="explanation-answer"><strong>✅ 參考答案：</strong>${escapeHtml(q.answerDisplay)}</p>` : ''}
                        ${q.explanation ? `<p class="explanation-detail"><strong>💡 解題思路：</strong>${escapeHtml(q.explanation)}</p>` : ''}
                      </div>
                    `
                    : ''
                }
              </div>
            `
            : ''
        }

        ${qs.feedbackType === 'hint' ? renderMathScaffoldingHtml(q, qs) : ''}
      </section>
    `;

    document.getElementById('btn-read-math').addEventListener('click', () => {
      playTone(520, 0.07, 'sine', 0.05);
      speakText(q.prompt, 0.88);
    });

    document.getElementById('btn-read-math-slow').addEventListener('click', () => {
      playTone(460, 0.07, 'sine', 0.05);
      speakText(q.prompt, 0.72);
    });

    if (!qs.solved && !isOpenCoLearn) {
      mainEl.querySelectorAll('.num-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.getAttribute('data-num');
          if (val === 'clear') qs.inputValue = '';
          else if (val === 'back') qs.inputValue = qs.inputValue.slice(0, -1);
          else if (qs.inputValue.length < 5) qs.inputValue += val;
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

    const mathHintBtn = document.getElementById('btn-math-hint');
    if (mathHintBtn) {
      mathHintBtn.addEventListener('click', () => {
        qs.feedbackType = 'hint';
        qs.activeScaffoldTab = (q.stepsHint && q.stepsHint.length > 0) ? 'steps' : 'keywords';
        playTone(480, 0.06, 'sine', 0.05);
        renderPlayStage();
      });
    }

    const mathCheckBtn = document.getElementById('btn-math-check');
    if (mathCheckBtn) mathCheckBtn.addEventListener('click', () => handleMathCheck(session, q));

    const colearnHintBtn = document.getElementById('btn-colearn-need-hint');
    if (colearnHintBtn) colearnHintBtn.addEventListener('click', () => markMathWrong(session, q, 'needs_hint'));

    const colearnPassBtn = document.getElementById('btn-colearn-pass');
    if (colearnPassBtn) colearnPassBtn.addEventListener('click', () => markMathSolved(session, q));

    const nextBtn = document.getElementById('btn-next-question');
    if (nextBtn) nextBtn.addEventListener('click', advanceToNextQuestion);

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

    if (qs.showScratchpad) initScratchpadCanvas();
  }

  function renderNumberInputHtml(q, qs) {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'];
    return `
      <div class="number-display" aria-label="Entered answer">
        ${q.answerPrefix ? `<span class="number-display-prefix">${escapeHtml(q.answerPrefix)}</span>` : ''}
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
                  const label = k === 'clear' ? 'Clear' : k === 'back' ? '⌫' : k;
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
          Look at the highlighted clues in the question above! Read these key words out loud:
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
                  <span>Next Step Hint (${qs.revealedSteps}/${steps.length})</span>
                </button>
              </div>
            `
            : ''
        }
      `;
    }

    return `
      <div class="feedback-box hint" role="status">
        <h3 class="feedback-title">💡 Almost There! Let's Circle Keywords &amp; Draw a Picture!</h3>
        <p class="feedback-text">No answer reveal button here — use the hints below or talk it through with Mom or Dad!</p>

        <div class="scaffold-tabs" role="tablist">
          <button class="scaffold-tab-btn ${tab === 'keywords' ? 'active' : ''}" type="button" data-tab="keywords">
            🖍️ Circle Keywords
          </button>
          <button class="scaffold-tab-btn ${tab === 'visual' ? 'active' : ''}" type="button" data-tab="visual">
            🎨 Draw a Picture
          </button>
          <button class="scaffold-tab-btn ${tab === 'steps' ? 'active' : ''}" type="button" data-tab="steps">
            🧩 Step-by-Step
          </button>
        </div>

        <div class="scaffold-panel">
          ${panelHtml}
        </div>

        <div class="parent-colearn-card">
          <span style="font-size: 28px; line-height: 1;" aria-hidden="true">👨‍👩‍👧</span>
          <div>
            <strong>Parent Co-Learning Tip (Guide thinking — no direct answer)</strong>
            <span>${escapeHtml(q.parentPrompt)}</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderVisualHintHtml(vh) {
    if (!vh) {
      return '<p class="feedback-text">Open the Thinking Scratchpad and draw circles to count!</p>';
    }

    if (vh.type === 'sequence') {
      return `
        <div class="visual-diagram">
          <div class="sequence-row">
            ${(vh.items || [])
              .map(
                (val, idx) => `
                  <span class="seq-box ${val === '?' ? 'unknown' : ''}">${escapeHtml(val)}</span>
                  ${idx < vh.items.length - 1 ? '<span style="font-size:20px;font-weight:900;color:#655b7c;">→</span>' : ''}
                `
              )
              .join('')}
          </div>
          <p class="feedback-text">✨ ${escapeHtml(vh.caption)}</p>
        </div>
      `;
    }

    if (vh.type === 'pattern') {
      return `
        <div class="visual-diagram">
          <div class="visual-row">
            ${(vh.groups || [])
              .map((grp) => `<span class="pattern-group">${grp.map((item) => escapeHtml(item)).join(' ')}</span>`)
              .join('')}
          </div>
          <p class="feedback-text">✨ ${escapeHtml(vh.caption)}</p>
        </div>
      `;
    }

    if (vh.type === 'lineup_sides') {
      const frontHtml = Array(vh.front || 0).fill('<span>🧒</span>').join('');
      const behindHtml = Array(vh.behind || 0).fill('<span>🧒</span>').join('');
      return `
        <div class="visual-diagram">
          <div class="visual-row">
            <span class="visual-row-label">Front →</span>
            <div class="emoji-strip">
              ${frontHtml}
              <span class="emoji-self">${escapeHtml(vh.selfLabel || '👧 Flora')}</span>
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
              <span class="visual-pill-highlight">${vh.extraCount} more: ${Array(vh.extraCount).fill(escapeHtml(vh.secondEmoji)).join(' ')}</span>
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
            <span class="visual-row-label">At first</span>
            <div class="emoji-strip">
              ${Array(remainVisual).fill(escapeHtml(vh.emoji)).join(' ')}
              <span class="visual-pill-highlight">Give away: ${Array(vh.given).fill(escapeHtml(vh.emoji)).join(' ')} ➔</span>
            </div>
          </div>
          <div class="visual-row">
            <span class="visual-row-label">Work back</span>
            <strong>Now both have the same ⚖️ → Take back the ${vh.given} just given ⬅️</strong>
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
          items.push(`<span class="emoji-crossed" title="Taken away">${escapeHtml(vh.emoji)}</span>`);
        } else {
          items.push(`<span>${escapeHtml(vh.emoji)}</span>`);
        }
      }
      return `
        <div class="visual-diagram">
          <div class="visual-row">
            <span class="visual-row-label">Draw all</span>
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
        <p class="feedback-text">✨ ${escapeHtml(vh.caption || 'Open the Thinking Scratchpad and draw!')}</p>
      </div>
    `;
  }

  function handleMathCheck(session, q) {
    const qs = session.questionState;
    const submitted = Number(qs.inputValue);
    if (!Number.isFinite(submitted)) return;
    if (submitted === Number(q.answer)) markMathSolved(session, q);
    else markMathWrong(session, q, submitted);
  }

  function markMathSolved(session, q) {
    const qs = session.questionState;
    qs.solved = true;
    qs.feedbackType = 'success';
    session.earnedStars += 1;
    state.progress.stars += 1;
    saveProgress();
    if (session.isReview) markErrorResolved(q.id);
    playSuccessChime();
    speakEnglish(`Awesome job, ${state.data.meta.studentName}!`, 0.92);
    renderPlayStage();
  }

  function markMathWrong(session, q, submitted) {
    const qs = session.questionState;
    qs.attempts += 1;
    qs.feedbackType = 'hint';
    if (q.isOlympiad && q.stepsHint && q.stepsHint.length > 0) {
      if (qs.attempts === 1) qs.activeScaffoldTab = 'steps';
      else if (qs.attempts === 2) qs.activeScaffoldTab = 'keywords';
      else qs.activeScaffoldTab = 'visual';
    } else if (qs.attempts === 1) qs.activeScaffoldTab = 'keywords';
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
      { hex: '#ec4899', label: 'Pink pen' },
      { hex: '#2563eb', label: 'Blue pen' },
      { hex: '#10b981', label: 'Green pen' },
    ];
    return `
      <div class="scratchpad-card">
        <div class="scratchpad-toolbar">
          <div class="scratchpad-colors">
            <strong style="font-size: 15px;">✏️ Thinking Scratchpad (Draw circles, shapes, or number bonds!)</strong>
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
            <span>Clear Board</span>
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

    const stopDraw = () => { drawing = false; };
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
    const items = getAllTrackedErrors();
    const unresolvedCount = getUnresolvedErrors().length;
    btnStartReviewFromModal.disabled = unresolvedCount === 0;

    if (items.length === 0) {
      errorModalBody.innerHTML = `
        <div class="loading-card" style="padding: 28px 18px;">
          <div style="font-size: 40px; margin-bottom: 8px;">🌸</div>
          <p style="margin: 0; font-weight: 800;">
            No missed questions yet! Super job, ${escapeHtml(state.data.meta.studentName)}!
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
          const statusText = entry.resolved ? 'Mastered ⭐' : 'Priority Review 🎯';
          return `
            <div class="error-item ${entry.resolved ? 'resolved' : ''}">
              <div class="error-item-meta">
                <span class="error-item-id">${escapeHtml(safeDisplayId)} · ${statusText}</span>
                <span class="error-item-prompt">${label}</span>
                <span class="error-item-stats">Missed ${entry.wrongCount} time(s)</span>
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

  // ---------- Bootstrap ----------
  async function loadAllPacks() {
    let entries = [];
    try {
      const mRes = await fetch(MANIFEST_URL, { cache: 'no-cache' });
      if (mRes.ok) {
        const mJson = await mRes.json();
        if (Array.isArray(mJson.packs) && mJson.packs.length > 0) entries = mJson.packs;
      }
    } catch (_) {
      // Fallback
    }

    if (entries.length === 0) {
      entries = [{ id: '2026-W52', path: FALLBACK_LEVELS_URL, folder: 'content', series: 'Weekly', label: 'Weekly Levels', date: '' }];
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
      throw new Error('No quest JSON files could be loaded.');
    }

    let savedPackId = null;
    try {
      savedPackId = localStorage.getItem(ACTIVE_PACK_KEY);
    } catch (_) {
      // ignore
    }
    const initialPack = state.packs.find((p) => p.id === savedPackId) || state.packs[0];
    state.activePackId = initialPack.id;
    state.activeSeries = initialPack.series || 'Weekly';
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
          <h2>Could not load level files</h2>
          <p style="color: var(--ink-muted); font-weight: 700;">
            Please open Flora Quest via an HTTP/HTTPS web server so JSON packs can be fetched.<br>
            Details: ${escapeHtml(err.message)}
          </p>
        </div>
      `;
    }
  }

  init();
})();
