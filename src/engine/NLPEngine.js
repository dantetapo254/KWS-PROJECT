/**
 * NLPEngine.js — Client-Side Bilingual NLP Pipeline (Kenyan English / Kiswahili / Sheng)
 * Case Study B8: Kenya Wildlife Service (KWS) Human-Wildlife Conflict Alert Parser
 * Pure ES6+ browser-native NLP without external cloud APIs.
 */

export const OUTPOSTS = [
  {
    id: 'VOI_HQ',
    name: 'Voi Sector HQ',
    corridor: 'Tsavo',
    position: [-10, 0.35, 19],
    units: ['RAPID_RANGER_SQUAD', 'PROBLEM_ANIMAL_CONTROL', 'FENCE_REPAIR_CREW', 'COMMUNITY_LIAISON'],
  },
  {
    id: 'MANYANI_POST',
    name: 'Manyani Gate Post',
    corridor: 'Tsavo',
    position: [-19, 0.45, 9],
    units: ['RAPID_RANGER_SQUAD', 'PROBLEM_ANIMAL_CONTROL', 'FENCE_REPAIR_CREW'],
  },
  {
    id: 'NANYUKI_AIRBASE',
    name: 'Nanyuki Air & Vet Base',
    corridor: 'Laikipia',
    position: [19, 0.75, -10],
    units: ['AERIAL_HELO', 'MEDICAL_EVAC', 'VET_DART_TEAM', 'RAPID_RANGER_SQUAD'],
  },
  {
    id: 'MWEIGA_STATION',
    name: 'Mweiga Vet & Salient Post',
    corridor: 'Nyeri',
    position: [3, 0.9, 5],
    units: ['VET_DART_TEAM', 'FENCE_REPAIR_CREW', 'PROBLEM_ANIMAL_CONTROL', 'COMMUNITY_LIAISON'],
  },
];

export const FENCE_SEGMENTS = [
  { id: 'F-TSV-NORTH', name: 'Tsavo North Fence', corridor: 'Tsavo', start: [-24, 0.4, 4], end: [-6, 0.35, 10] },
  { id: 'F-TSV-SOUTH', name: 'Tsavo South Boundary', corridor: 'Tsavo', start: [-22, 0.3, 22], end: [-2, 0.3, 20] },
  { id: 'F-LKP-WEST', name: 'Laikipia West Corridor', corridor: 'Laikipia', start: [4, 0.7, -22], end: [12, 0.65, -8] },
  { id: 'F-LKP-EAST', name: 'Laikipia East Perimeter', corridor: 'Laikipia', start: [12, 0.65, -8], end: [23, 0.65, -16] },
  { id: 'F-NYR-SALIENT', name: 'Nyeri / Aberdare Salient Fence', corridor: 'Nyeri', start: [-3, 1.0, 2], end: [14, 0.75, 11] },
];

export const CORRIDOR_SECTORS = [
  { id: 'MANYANI', aliases: ['manyani', 'manyani gate'], label: 'Manyani Gate', corridor: 'Tsavo', position: [-18, 0.45, 11], fenceId: 'F-TSV-NORTH', outpostId: 'MANYANI_POST' },
  { id: 'VOI', aliases: ['voi', 'voi sector', 'voi town'], label: 'Voi Sector', corridor: 'Tsavo', position: [-11, 0.35, 17], fenceId: 'F-TSV-SOUTH', outpostId: 'VOI_HQ' },
  { id: 'MTITO', aliases: ['mtito', 'mtito andei'], label: 'Mtito Andei', corridor: 'Tsavo', position: [-22, 0.5, 3], fenceId: 'F-TSV-NORTH', outpostId: 'MANYANI_POST' },
  { id: 'SALA', aliases: ['sala', 'sala gate'], label: 'Sala Gate', corridor: 'Tsavo', position: [-5, 0.35, 15], fenceId: 'F-TSV-SOUTH', outpostId: 'VOI_HQ' },
  { id: 'BACHUMA', aliases: ['bachuma', 'bachuma gate'], label: 'Bachuma', corridor: 'Tsavo', position: [-15, 0.3, 22], fenceId: 'F-TSV-SOUTH', outpostId: 'VOI_HQ' },
  { id: 'SAGALLA', aliases: ['sagalla'], label: 'Sagalla', corridor: 'Tsavo', position: [-7, 0.45, 21], fenceId: 'F-TSV-SOUTH', outpostId: 'VOI_HQ' },
  { id: 'OL_PEJETA', aliases: ['ol pejeta', 'olpejeta', 'pejeta'], label: 'Ol Pejeta', corridor: 'Laikipia', position: [13, 0.7, -14], fenceId: 'F-LKP-WEST', outpostId: 'NANYUKI_AIRBASE' },
  { id: 'NANYUKI', aliases: ['nanyuki', 'nanyuki sector'], label: 'Nanyuki Sector', corridor: 'Laikipia', position: [20, 0.75, -8], fenceId: 'F-LKP-EAST', outpostId: 'NANYUKI_AIRBASE' },
  { id: 'SOLIO', aliases: ['solio', 'solio fence', 'solio ranch'], label: 'Solio Fence', corridor: 'Laikipia', position: [9, 0.8, -5], fenceId: 'F-LKP-WEST', outpostId: 'MWEIGA_STATION' },
  { id: 'RUMURUTI', aliases: ['rumuruti'], label: 'Rumuruti', corridor: 'Laikipia', position: [5, 0.65, -19], fenceId: 'F-LKP-WEST', outpostId: 'NANYUKI_AIRBASE' },
  { id: 'NGOBIT', aliases: ['ngobit'], label: 'Ngobit', corridor: 'Laikipia', position: [12, 0.75, -9], fenceId: 'F-LKP-EAST', outpostId: 'NANYUKI_AIRBASE' },
  { id: 'LAIKIPIA_NORTH', aliases: ['laikipia', 'laikipia north', 'dol dol'], label: 'Laikipia North', corridor: 'Laikipia', position: [17, 0.65, -20], fenceId: 'F-LKP-EAST', outpostId: 'NANYUKI_AIRBASE' },
  { id: 'MWEIGA', aliases: ['mweiga', 'mweiga gate'], label: 'Mweiga Gate', corridor: 'Nyeri', position: [2, 0.95, 6], fenceId: 'F-NYR-SALIENT', outpostId: 'MWEIGA_STATION' },
  { id: 'NYERI', aliases: ['nyeri', 'nyeri corridor'], label: 'Nyeri Corridor', corridor: 'Nyeri', position: [9, 0.75, 11], fenceId: 'F-NYR-SALIENT', outpostId: 'MWEIGA_STATION' },
  { id: 'ABERDARE', aliases: ['aberdare', 'aberdare salient', 'salient', 'ark'], label: 'Aberdare Salient', corridor: 'Nyeri', position: [-2, 1.15, 2], fenceId: 'F-NYR-SALIENT', outpostId: 'MWEIGA_STATION' },
  { id: 'NARO_MORU', aliases: ['naro moru', 'naromoru'], label: 'Naro Moru', corridor: 'Nyeri', position: [15, 0.85, 3], fenceId: 'F-NYR-SALIENT', outpostId: 'NANYUKI_AIRBASE' },
  { id: 'KIENI', aliases: ['kieni'], label: 'Kieni', corridor: 'Nyeri', position: [7, 0.85, 1], fenceId: 'F-NYR-SALIENT', outpostId: 'MWEIGA_STATION' },
  { id: 'SAGANA', aliases: ['sagana'], label: 'Sagana', corridor: 'Nyeri', position: [16, 0.55, 15], fenceId: 'F-NYR-SALIENT', outpostId: 'VOI_HQ' },
];

export const DEFAULT_LEXICON = {
  stopWords: [
    'the', 'a', 'an', 'is', 'are', 'was', 'were', 'in', 'on', 'at', 'by', 'to', 'from', 'of', 'for',
    'and', 'or', 'with', 'near', 'around', 'just', 'now', 'very', 'please', 'report', 'reporting',
    'na', 'ya', 'wa', 'kwa', 'za', 'la', 'ni', 'kuna', 'hapa', 'pale', 'hii', 'hiyo', 'hao', 'wako',
    'iko', 'sana', 'kabisa', 'bado', 'tena', 'pia', 'katika', 'karibu', 'mbele', 'nyuma', 'wetu',
  ],
  speciesMap: {
    elephant: 'elephant', elephants: 'elephant', tusker: 'elephant', tuskers: 'elephant',
    ndovu: 'elephant', tembo: 'elephant', ndof: 'elephant', jumbo: 'elephant',
    lion: 'lion', lions: 'lion', lioness: 'lion', simba: 'lion',
    hyena: 'hyena', hyenas: 'hyena', fisi: 'hyena',
    buffalo: 'buffalo', buffaloes: 'buffalo', mbogo: 'buffalo', nyati: 'buffalo',
    leopard: 'leopard', leopards: 'leopard', chui: 'leopard',
    cheetah: 'cheetah', cheetahs: 'cheetah', duma: 'cheetah',
    rhino: 'rhino', rhinos: 'rhino', rhinoceros: 'rhino', kifaru: 'rhino',
    hippo: 'hippo', hippos: 'hippo', kiboko: 'hippo',
    baboon: 'baboon', baboons: 'baboon', nyani: 'baboon', tumbili: 'baboon',
  },
  speciesDanger: {
    rhino: 0.95,
    lion: 0.92,
    elephant: 0.88,
    buffalo: 0.86,
    hippo: 0.84,
    leopard: 0.80,
    hyena: 0.65,
    cheetah: 0.58,
    baboon: 0.25,
  },
  numberWords: {
    one: 1, single: 1, lone: 1, solitary: 1, bull: 1, moja: 1, mmoja: 1, dume: 1,
    two: 2, pair: 2, mbili: 2, wawili: 2,
    three: 3, tatu: 3, watatu: 3,
    four: 4, nne: 4, wanne: 4,
    five: 5, tano: 5, watano: 5, pride: 5,
    six: 6, sita: 6, wasita: 6, pack: 6, matriarch: 6,
    seven: 7, saba: 7,
    eight: 8, nane: 8, herd: 8, kundi: 8, troop: 10,
    nine: 9, tisa: 9,
    ten: 10, kumi: 10,
    twelve: 12, dozen: 12,
    fifteen: 15,
    twenty: 20, ishirini: 20,
    thirty: 30, thelathini: 30,
  },
  humanInjuryTerms: [
    'injured', 'injury', 'mauled', 'trampled', 'gored', 'casualty',
    'hospital', 'ambulance', 'bitten', 'farmer', 'herder', 'villager', 'human',
    'ameumia', 'amejeruhiwa', 'jeraha', 'majeruhi', 'kifo', 'hospitali', 'mtu',
  ],
  animalInjuredTerms: [
    'limping', 'limp', 'speared', 'arrow', 'wounded', 'snared', 'trapped',
    'mshale', 'mkuki', 'anachechemea', 'mtego',
  ],
  fenceBreachTerms: [
    'fence', 'wire', 'electric', 'barrier', 'perimeter', 'breach', 'breached', 'broken',
    'cut', 'down', 'damaged', 'smashed', 'ua', 'senyenge', 'waya', 'fensi', 'imekatika',
    'imevunjika', 'wamevunja', 'imeharibika', 'vunja', 'katika',
  ],
  fenceActionVerbs: [
    'breach', 'breached', 'broken', 'break', 'cut', 'down', 'damaged', 'smashed', 'torn',
    'imekatika', 'imevunjika', 'wamevunja', 'amevunja', 'imeharibika', 'vunja', 'katika',
  ],
  fenceNouns: [
    'fence', 'wire', 'electric', 'barrier', 'perimeter', 'ua', 'senyenge', 'waya', 'fensi',
  ],
  cropRaidingTerms: [
    'crop', 'crops', 'maize', 'shamba', 'shambas', 'farm', 'farms', 'banana', 'beans',
    'raid', 'raiding', 'eating', 'destroyed', 'mahindi', 'konde', 'ndizi', 'maharagwe', 'kula', 'uharibifu',
  ],
  livestockAttackTerms: [
    'livestock', 'boma', 'goat', 'goats', 'cattle', 'cow', 'cows', 'sheep', 'calf', 'donkey',
    'mbuzi', 'ngombe', "ng'ombe", 'kondoo', 'ndama', 'punda', 'mifugo', 'zizi', 'aliua', 'amekula',
  ],
  poachingTerms: [
    'snare', 'snares', 'poacher', 'poachers', 'gunshot', 'gunshots', 'shot', 'ivory', 'tusk',
    'mtego', 'mitego', 'risasi', 'majangili', 'jangili', 'pembe',
  ],
  vulnerableTerms: [
    'school', 'schools', 'children', 'kids', 'village', 'homestead', 'market', 'highway',
    'road', 'sgr', 'railway', 'town', 'center', 'clinic', 'shule', 'watoto', 'kijiji', 'barabara', 'soko',
  ],
  nightTerms: ['night', 'tonight', 'midnight', 'dark', 'usiku', 'giza', 'alfajiri'],
  urgencyTerms: ['urgent', 'urgently', 'immediately', 'asap', 'help', 'sos', 'haraka', 'chapchap', 'sasa', 'msaada', 'dharura'],
};

export const PRESET_ALERTS = [
  {
    id: 'PRESET-1',
    label: 'Tsavo Herd & Fence Breach (Swahili/Eng)',
    scout: 'Scout K. Mwangi · Manyani',
    text: 'Ndovu 12 wamevunja electric fence pale Manyani Gate usiku huu, destroying maize shamba near highway haraka!',
  },
  {
    id: 'PRESET-2',
    label: 'Human Injury & Buffalo Attack (Critical)',
    scout: 'Ranger J. Kiprop · Voi',
    text: 'Emergency at Voi Sector: lone aggressive buffalo gored a farmer, human injured bleeding heavily near village school!',
  },
  {
    id: 'PRESET-3',
    label: 'Laikipia Lion Boma Livestock Raid',
    scout: 'Moran L. Lekishon · Ol Pejeta',
    text: 'Simba watatu attacked our boma at Ol Pejeta tonight, killed four goats mbuzi and one cow ngombe, urgent patrol needed.',
  },
  {
    id: 'PRESET-4',
    label: 'Nyeri Snared Rhino & Poaching Alert',
    scout: 'Patrol W. Kariuki · Aberdare',
    text: 'Kifaru limping with wire snare near Aberdare Salient fence breach, suspected poacher tracks spotted at Mweiga Gate.',
  },
  {
    id: 'PRESET-5',
    label: 'Duplicate Scout SMS (Corroboration Test)',
    scout: 'Community Scout A. Mwadime · Manyani',
    text: 'Manyani Gate fence imekatika na elephants 12 kundi kubwa are eating mahindi in shamba near road haraka.',
  },
  {
    id: 'PRESET-6',
    label: 'Low-Threat Baboon Crop Nuisance',
    scout: 'Farmer R. Wanjiku · Kieni',
    text: 'Nyani baboons eating maize shamba at Kieni farm this morning, no fence damage and no injury.',
  },
];

export class NLPEngine {
  constructor(customLexicon = null) {
    this.lexicon = this._cloneLexicon(customLexicon || DEFAULT_LEXICON);
    this.sectors = CORRIDOR_SECTORS;
  }

  _cloneLexicon(lex) {
    return JSON.parse(JSON.stringify(lex));
  }

  updateLexicon(nextLexicon) {
    this.lexicon = this._cloneLexicon(nextLexicon);
  }

  getLexicon() {
    return this._cloneLexicon(this.lexicon);
  }

  /**
   * Step 1: Custom Kenyan English / Kiswahili / Sheng Tokenizer
   */
  tokenize(text) {
    if (!text || typeof text !== 'string') return [];
    const cleaned = text
      .replace(/[“”"()[\]{}]/g, ' ')
      .replace(/([.,!?;:])/g, ' $1 ')
      .trim();

    const rawTokens = cleaned.split(/\s+/).filter(Boolean);
    const stopSet = new Set(this.lexicon.stopWords);

    return rawTokens
      .filter((t) => !/^[.,!?;:]+$/.test(t))
      .map((raw, idx) => {
        const lower = raw.toLowerCase().replace(/^'+|'+$/g, '');
        const normalized = this._normalizeToken(lower);
        const { stem, morphology } = this._stemBilingual(lower, normalized);
        const isStopWord = stopSet.has(lower) && !this.lexicon.speciesMap[lower] && !this.lexicon.numberWords[lower];
        const pos = this._inferPOS(lower, normalized, stem);
        return {
          index: idx,
          raw,
          lower,
          normalized,
          stem,
          morphology,
          isStopWord,
          pos,
          entityType: null,
          entityValue: null,
        };
      });
  }

  _normalizeToken(lower) {
    if (this.lexicon.speciesMap[lower]) return this.lexicon.speciesMap[lower];
    const quickMap = {
      shamba: 'farm', shambas: 'farm', mahindi: 'maize', konde: 'farm',
      mbuzi: 'goat', ngombe: 'cattle', "ng'ombe": 'cattle', kondoo: 'sheep', mifugo: 'livestock',
      ua: 'fence', senyenge: 'fence', waya: 'wire', fensi: 'fence',
      imekatika: 'breach', imevunjika: 'breach', wamevunja: 'breach', amevunja: 'breach', imeharibika: 'breach',
      ameumia: 'injured', amejeruhiwa: 'injured', jeraha: 'injured', majeruhi: 'injured', damu: 'bleeding', ameuawa: 'killed',
      haraka: 'urgent', chapchap: 'urgent', dharura: 'emergency', msaada: 'help',
      usiku: 'night', alfajiri: 'dawn', shule: 'school', watoto: 'children', kijiji: 'village', barabara: 'highway',
      mtego: 'snare', mitego: 'snare', risasi: 'gunshot', majangili: 'poacher', jangili: 'poacher',
      anachechemea: 'limping',
    };
    return quickMap[lower] || lower;
  }

  /**
   * Step 2: Bilingual Kiswahili & English Morphological Stemmer
   */
  _stemBilingual(lower, normalized) {
    // Protect known species, numbers, and sector keywords from over-stripping
    const protectedSet = new Set([
      ...Object.keys(this.lexicon.speciesMap),
      ...Object.keys(this.lexicon.numberWords),
      ...this.sectors.flatMap((s) => s.aliases.flatMap((a) => a.split(' '))),
    ]);

    if (protectedSet.has(lower) || /^\d+$/.test(lower)) {
      return { stem: normalized, morphology: 'root' };
    }

    let word = lower;
    let morphology = 'root';

    // Kiswahili verbal prefix stripping (wame-, ime-, ame-, wana-, ku-, ni-, wa-)
    const swPrefixes = ['wame', 'wana', 'ime', 'ame', 'ina', 'ana', 'ku', 'wa'];
    for (const pre of swPrefixes) {
      if (word.startsWith(pre) && word.length - pre.length >= 4) {
        word = word.slice(pre.length);
        morphology = `sw-prefix(${pre}-)`;
        break;
      }
    }

    // Kiswahili suffix stripping (-ika, -isha, -wa, -angu)
    const swSuffixes = ['isha', 'ika', 'angu', 'wa'];
    for (const suf of swSuffixes) {
      if (word.endsWith(suf) && word.length - suf.length >= 3) {
        word = word.slice(0, -suf.length);
        morphology = morphology === 'root' ? `sw-suffix(-${suf})` : `${morphology}+(-${suf})`;
        break;
      }
    }

    // English morphological suffix stripping
    if (morphology === 'root') {
      if (word.endsWith('ing') && word.length > 5) {
        word = word.slice(0, -3);
        morphology = 'en-prog(-ing)';
      } else if (word.endsWith('ied') && word.length > 4) {
        word = `${word.slice(0, -3)}y`;
        morphology = 'en-past(-ied)';
      } else if (word.endsWith('ed') && word.length > 4) {
        word = word.slice(0, -2);
        morphology = 'en-past(-ed)';
      } else if (word.endsWith('es') && word.length > 4) {
        word = word.slice(0, -2);
        morphology = 'en-pl(-es)';
      } else if (word.endsWith('s') && word.length > 3 && !word.endsWith('ss')) {
        word = word.slice(0, -1);
        morphology = 'en-pl(-s)';
      }
    }

    return { stem: normalized !== lower ? normalized : word, morphology };
  }

  _inferPOS(lower, normalized, stem) {
    if (/^\d+$/.test(lower) || this.lexicon.numberWords[lower]) return 'NUM';
    if (this.lexicon.speciesMap[lower]) return 'SPECIES_NN';
    if (this.lexicon.fenceActionVerbs.includes(lower) || this.lexicon.humanInjuryTerms.includes(lower)) return 'VERB/STATE';
    if (this.lexicon.urgencyTerms.includes(lower) || this.lexicon.nightTerms.includes(lower)) return 'ADV/MOD';
    if (this.lexicon.stopWords.includes(lower)) return 'STOP';
    if (normalized !== lower || stem !== lower) return 'LEX_NORM';
    return 'NOUN/MISC';
  }

  /**
   * Step 3: Specialized Wildlife & Corridor Named Entity Recognition (NER)
   */
  extractEntities(text, tokens) {
    const lowerText = text.toLowerCase();

    // 1. Species Extraction
    const speciesFound = [];
    for (const tok of tokens) {
      const mapped = this.lexicon.speciesMap[tok.lower] || this.lexicon.speciesMap[tok.stem];
      if (mapped) {
        tok.entityType = 'SPECIES';
        tok.entityValue = mapped;
        if (!speciesFound.includes(mapped)) speciesFound.push(mapped);
      }
    }

    // 2. Herd Size Extraction (prioritize counts adjacent to wildlife species over livestock counts)
    let herdSize = 1;
    let herdSource = 'default(1)';
    const numericCandidates = [];
    const livestockNouns = new Set(this.lexicon.livestockAttackTerms);

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      let val = null;
      if (/^\d+$/.test(tok.lower)) {
        val = Math.min(200, Math.max(1, parseInt(tok.lower, 10)));
      } else if (this.lexicon.numberWords[tok.lower] !== undefined) {
        val = this.lexicon.numberWords[tok.lower];
      }

      if (val !== null) {
        const prev = tokens[i - 1];
        const next = tokens[i + 1];
        const nearSpecies =
          (prev && prev.entityType === 'SPECIES') ||
          (next && next.entityType === 'SPECIES');
        const nearLivestock =
          (prev && livestockNouns.has(prev.lower)) ||
          (next && livestockNouns.has(next.lower));

        if (!nearLivestock || nearSpecies) {
          tok.entityType = 'HERD_SIZE';
          tok.entityValue = String(val);
          numericCandidates.push({
            val,
            source: tok.raw,
            nearSpecies: nearSpecies ? 1 : 0,
          });
        }
      }
    }

    if (numericCandidates.length > 0) {
      numericCandidates.sort((a, b) => {
        if (b.nearSpecies !== a.nearSpecies) return b.nearSpecies - a.nearSpecies;
        return b.val - a.val;
      });
      herdSize = numericCandidates[0].val;
      herdSource = numericCandidates[0].source;
    }

    // Plural species without explicit number implies small group (>= 3)
    const pluralSpeciesPresent = tokens.some((t) =>
      ['elephants', 'lions', 'hyenas', 'buffaloes', 'leopards', 'rhinos', 'hippos', 'baboons', 'tuskers'].includes(t.lower)
    );
    if (numericCandidates.length === 0 && pluralSpeciesPresent) {
      herdSize = 4;
      herdSource = 'plural_inferred(4)';
    }

    // 3. Corridor / Gate / Sector Gazetteer Matching
    let matchedSector = null;
    for (const sector of this.sectors) {
      for (const alias of sector.aliases) {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`\\b${escaped}\\b`, 'i');
        if (regex.test(lowerText)) {
          if (!matchedSector || alias.length > matchedSector.matchedAlias.length) {
            matchedSector = { ...sector, matchedAlias: alias };
          }
        }
      }
    }

    if (matchedSector) {
      const aliasWords = matchedSector.matchedAlias.split(/\s+/);
      for (const tok of tokens) {
        if (aliasWords.includes(tok.lower)) {
          tok.entityType = 'CORRIDOR_SECTOR';
          tok.entityValue = `${matchedSector.label} (${matchedSector.corridor})`;
        }
      }
    } else {
      // Fallback default sector if unspecified
      matchedSector = {
        ...this.sectors[0],
        matchedAlias: 'unmapped_default',
        isFallback: true,
      };
    }

    // 4. Pragmatic Incident Indicators
    const matchIndicatorList = (terms, entityLabel) => {
      const matches = [];
      for (const tok of tokens) {
        if (terms.includes(tok.lower) || terms.includes(tok.normalized) || terms.includes(tok.stem)) {
          if (!tok.entityType) {
            tok.entityType = entityLabel;
            tok.entityValue = tok.normalized;
          }
          matches.push(tok.raw);
        }
      }
      return matches;
    };

    const humanInjuryMatches = matchIndicatorList(this.lexicon.humanInjuryTerms, 'HUMAN_INJURY');
    const animalInjuredMatches = matchIndicatorList(this.lexicon.animalInjuredTerms, 'ANIMAL_INJURY');
    const cropRaidingMatches = matchIndicatorList(this.lexicon.cropRaidingTerms, 'CROP_RAID');
    const livestockAttackMatches = matchIndicatorList(this.lexicon.livestockAttackTerms, 'LIVESTOCK_ATTACK');
    const poachingMatches = matchIndicatorList(this.lexicon.poachingTerms, 'POACHING_SNARE');
    const vulnerableMatches = matchIndicatorList(this.lexicon.vulnerableTerms, 'VULNERABLE_SITE');
    const nightMatches = matchIndicatorList(this.lexicon.nightTerms, 'TIME_MOD');
    const urgencyMatches = matchIndicatorList(this.lexicon.urgencyTerms, 'URGENCY');

    // Fence breach requires either explicit breach verb + fence noun OR explicit compound Swahili/Eng breach word
    const fenceNounMatches = matchIndicatorList(this.lexicon.fenceNouns, 'PERIMETER_FENCE');
    const fenceVerbMatches = matchIndicatorList(this.lexicon.fenceActionVerbs, 'FENCE_BREACH');
    const explicitCompoundBreach = tokens.some((t) =>
      ['breach', 'breached', 'imekatika', 'imevunjika', 'wamevunja', 'amevunja', 'imeharibika'].includes(t.lower)
    );
    const negatesFenceDamage = /\bno\s+fence\s+(damage|breach)\b|\bfence\s+(intact|ok)\b/i.test(lowerText);
    const negatesInjury = /\bno\s+(human\s+)?injur(y|ies)\b|\bhakuna\s+majeruhi\b/i.test(lowerText);

    const fenceBreach = !negatesFenceDamage && (
      (fenceNounMatches.length > 0 && fenceVerbMatches.length > 0) ||
      (fenceNounMatches.length > 0 && explicitCompoundBreach) ||
      explicitCompoundBreach
    );

    const humanInjury = !negatesInjury && humanInjuryMatches.length > 0;
    const animalInjured = animalInjuredMatches.length > 0 || (poachingMatches.length > 0 && /snare|mtego|limp/i.test(lowerText));
    const cropRaiding = cropRaidingMatches.length > 0;
    const livestockAttack = livestockAttackMatches.length > 0;
    const poachingOrSnare = poachingMatches.length > 0;
    const vulnerableProximity = vulnerableMatches.length > 0;
    const timeOfDay = nightMatches.length > 0 ? 'night' : 'day';
    const urgencyBoost = urgencyMatches.length > 0;

    return {
      species: speciesFound[0] || 'unknown',
      allSpecies: speciesFound,
      herdSize,
      herdSource,
      sector: matchedSector,
      corridor: matchedSector.corridor,
      fenceId: matchedSector.fenceId,
      outpostId: matchedSector.outpostId,
      indicators: {
        humanInjury,
        humanInjuryMatches: negatesInjury ? [] : humanInjuryMatches,
        animalInjured,
        animalInjuredMatches,
        fenceBreach,
        fenceMatches: negatesFenceDamage ? [] : [...new Set([...fenceNounMatches, ...fenceVerbMatches])],
        cropRaiding,
        cropRaidingMatches,
        livestockAttack,
        livestockAttackMatches,
        poachingOrSnare,
        poachingMatches,
        vulnerableProximity,
        vulnerableMatches,
        timeOfDay,
        urgencyBoost,
        urgencyMatches,
      },
    };
  }

  /**
   * Step 4: Fuzzy Threat Level Membership Scoring (0.0 – 1.0)
   */
  computeFuzzyThreat(entities) {
    const baseDanger = this.lexicon.speciesDanger[entities.species] ?? 0.45;
    const herdFactor = Math.min(1, Math.log2(entities.herdSize + 1) / 4.2); // 1->0.24, 6->0.67, 15->0.95
    const ind = entities.indicators;

    let score = baseDanger * 0.40 + herdFactor * 0.18;
    if (ind.humanInjury) score += 0.36;
    if (ind.vulnerableProximity) score += 0.14;
    if (ind.fenceBreach) score += 0.12;
    if (ind.poachingOrSnare) score += 0.14;
    if (ind.livestockAttack) score += 0.10;
    if (ind.animalInjured) score += 0.10;
    if (ind.cropRaiding) score += 0.06;
    if (ind.timeOfDay === 'night') score += 0.06;
    if (ind.urgencyBoost) score += 0.06;

    score = Math.max(0.05, Math.min(0.99, Number(score.toFixed(3))));

    // Triangular / Trapezoidal Fuzzy Membership Functions
    const trap = (x, a, b, c, d) => {
      if (x <= a || x >= d) return 0;
      if (x >= b && x <= c) return 1;
      if (x > a && x < b) return (x - a) / (b - a);
      return (d - x) / (d - c);
    };

    const memberships = {
      LOW: Number(trap(score, -0.1, 0.0, 0.25, 0.42).toFixed(2)),
      MODERATE: Number(trap(score, 0.28, 0.42, 0.56, 0.70).toFixed(2)),
      HIGH: Number(trap(score, 0.56, 0.68, 0.78, 0.88).toFixed(2)),
      CRITICAL: Number(trap(score, 0.76, 0.86, 1.0, 1.1).toFixed(2)),
    };

    const label = Object.entries(memberships).sort((a, b) => b[1] - a[1])[0][0];

    return {
      score,
      label,
      memberships,
    };
  }

  /**
   * Step 5: Duplicate-Alert Clustering via Jaccard & TF-IDF Cosine Similarity
   */
  _contentStems(tokens) {
    return tokens.filter((t) => !t.isStopWord).map((t) => t.stem);
  }

  computeJaccard(stemsA, stemsB) {
    const setA = new Set(stemsA);
    const setB = new Set(stemsB);
    if (setA.size === 0 && setB.size === 0) return 0;
    let intersection = 0;
    for (const item of setA) {
      if (setB.has(item)) intersection++;
    }
    const union = new Set([...setA, ...setB]).size;
    return union === 0 ? 0 : Number((intersection / union).toFixed(3));
  }

  computeCosineTFIDF(stemsA, stemsB, allDocsStems = []) {
    const docs = [stemsA, stemsB, ...allDocsStems];
    const vocab = Array.from(new Set(docs.flat()));
    if (vocab.length === 0) return 0;

    const df = {};
    for (const term of vocab) {
      let count = 0;
      for (const doc of docs) {
        if (doc.includes(term)) count++;
      }
      df[term] = count;
    }

    const vectorize = (stems) => {
      const tf = {};
      for (const s of stems) tf[s] = (tf[s] || 0) + 1;
      return vocab.map((term) => {
        const termTf = (tf[term] || 0) / Math.max(1, stems.length);
        const idf = Math.log((docs.length + 1) / (df[term] + 0.5)) + 1;
        return termTf * idf;
      });
    };

    const vecA = vectorize(stemsA);
    const vecB = vectorize(stemsB);

    let dot = 0;
    let magA = 0;
    let magB = 0;
    for (let i = 0; i < vocab.length; i++) {
      dot += vecA[i] * vecB[i];
      magA += vecA[i] * vecA[i];
      magB += vecB[i] * vecB[i];
    }
    if (magA === 0 || magB === 0) return 0;
    return Number((dot / (Math.sqrt(magA) * Math.sqrt(magB))).toFixed(3));
  }

  detectDuplicateCluster(incomingAnalysis, existingAlerts = []) {
    if (!existingAlerts || existingAlerts.length === 0) {
      return {
        isDuplicate: false,
        matchedAlertId: null,
        jaccardScore: 0,
        cosineScore: 0,
        combinedScore: 0,
        reason: 'No prior active alerts in sector buffer.',
      };
    }

    const corpusStems = existingAlerts.map((a) => a.nlp.contentStems);
    let bestMatch = null;

    for (const alert of existingAlerts) {
      const jaccard = this.computeJaccard(incomingAnalysis.contentStems, alert.nlp.contentStems);
      const cosine = this.computeCosineTFIDF(incomingAnalysis.contentStems, alert.nlp.contentStems, corpusStems);

      const sameSector = alert.nlp.entities.sector.id === incomingAnalysis.entities.sector.id;
      const sameSpecies =
        alert.nlp.entities.species !== 'unknown' &&
        alert.nlp.entities.species === incomingAnalysis.entities.species;
      const spatialBonus = (sameSector ? 0.16 : 0) + (sameSpecies ? 0.14 : 0);

      const combined = Number(Math.min(1, cosine * 0.5 + jaccard * 0.3 + spatialBonus).toFixed(3));

      if (!bestMatch || combined > bestMatch.combinedScore) {
        bestMatch = {
          alert,
          jaccardScore: jaccard,
          cosineScore: cosine,
          combinedScore: combined,
          sameSector,
          sameSpecies,
        };
      }
    }

    const isDuplicate =
      bestMatch &&
      (bestMatch.jaccardScore >= 0.42 ||
        bestMatch.cosineScore >= 0.58 ||
        (bestMatch.sameSector && bestMatch.sameSpecies && bestMatch.combinedScore >= 0.52));

    return {
      isDuplicate: Boolean(isDuplicate),
      matchedAlertId: bestMatch ? bestMatch.alert.id : null,
      matchedAlertLabel: bestMatch ? bestMatch.alert.nlp.entities.sector.label : null,
      jaccardScore: bestMatch ? bestMatch.jaccardScore : 0,
      cosineScore: bestMatch ? bestMatch.cosineScore : 0,
      combinedScore: bestMatch ? bestMatch.combinedScore : 0,
      sameSector: bestMatch ? bestMatch.sameSector : false,
      sameSpecies: bestMatch ? bestMatch.sameSpecies : false,
      reason: isDuplicate
        ? `Clustered with ${bestMatch.alert.id} (Jaccard ${bestMatch.jaccardScore}, Cosine ${bestMatch.cosineScore}). Redundant dispatch suppressed; incident certainty corroborated.`
        : `Distinct incident (max similarity ${bestMatch ? bestMatch.combinedScore : 0} below cluster threshold).`,
    };
  }

  /**
   * Full Pipeline Execution
   */
  analyze(text, existingAlerts = []) {
    const tokens = this.tokenize(text);
    const contentStems = this._contentStems(tokens);
    const entities = this.extractEntities(text, tokens);
    const fuzzyThreat = this.computeFuzzyThreat(entities);

    const partialResult = {
      rawText: text,
      tokens,
      contentTokens: tokens.filter((t) => !t.isStopWord),
      contentStems,
      entities,
      fuzzyThreat,
    };

    const duplicateCheck = this.detectDuplicateCluster(partialResult, existingAlerts);

    return {
      ...partialResult,
      duplicateCheck,
    };
  }
}
