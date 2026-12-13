/**
 * InferenceEngine.js — Forward-Chaining Expert System with Conflict Resolution & MYCIN Certainty Factors
 * Case Study B8: Kenya Wildlife Service (KWS) Human-Wildlife Conflict Alert Parser
 * Decoupled from UI and A-Frame rendering.
 */

import kbData from './kb.json';
import { OUTPOSTS } from './NLPEngine.js';

const PRIORITY_RANK = {
  CRITICAL: 4,
  HIGH: 3,
  MODERATE: 2,
  LOW: 1,
};

export const UNIT_METADATA = {
  MEDICAL_EVAC: {
    label: 'Medical Evacuation Chopper',
    shortCode: 'MEDEVAC',
    color: '#EF4444',
    vehicleType: 'helicopter',
  },
  AERIAL_HELO: {
    label: 'Aerial Helicopter Unit',
    shortCode: 'HELO-AIR',
    color: '#F59E0B',
    vehicleType: 'helicopter',
  },
  VET_DART_TEAM: {
    label: 'Veterinary Dart & Capture Unit',
    shortCode: 'VET-DART',
    color: '#A855F7',
    vehicleType: 'cruiser',
  },
  RAPID_RANGER_SQUAD: {
    label: 'Armed Rapid Ranger Squad',
    shortCode: 'RANGER-99',
    color: '#FB923C',
    vehicleType: 'cruiser',
  },
  FENCE_REPAIR_CREW: {
    label: 'Electric Fence Repair Crew',
    shortCode: 'FENCE-TECH',
    color: '#38BDF8',
    vehicleType: 'truck',
  },
  PROBLEM_ANIMAL_CONTROL: {
    label: 'Problem Animal Control (PAC)',
    shortCode: 'PAC-UNIT',
    color: '#10B981',
    vehicleType: 'cruiser',
  },
  COMMUNITY_LIAISON: {
    label: 'Community Scout Liaison',
    shortCode: 'SCOUT-LIA',
    color: '#94A3B8',
    vehicleType: 'cruiser',
  },
};

export class InferenceEngine {
  constructor(customKB = null) {
    this.kb = JSON.parse(JSON.stringify(customKB || kbData));
  }

  updateKB(nextKB) {
    this.kb = JSON.parse(JSON.stringify(nextKB));
  }

  getKB() {
    return JSON.parse(JSON.stringify(this.kb));
  }

  resetKB() {
    this.kb = JSON.parse(JSON.stringify(kbData));
    return this.getKB();
  }

  /**
   * MYCIN Certainty Factor Combination Formula for CF in [-1, 1]
   */
  combineCF(cf1, cf2) {
    if (cf1 === 0) return cf2;
    if (cf2 === 0) return cf1;
    if (cf1 > 0 && cf2 > 0) {
      return Number((cf1 + cf2 * (1 - cf1)).toFixed(4));
    }
    if (cf1 < 0 && cf2 < 0) {
      return Number((cf1 + cf2 * (1 + cf1)).toFixed(4));
    }
    const denom = 1 - Math.min(Math.abs(cf1), Math.abs(cf2));
    if (denom <= 0.0001) return 0;
    return Number(((cf1 + cf2) / denom).toFixed(4));
  }

  /**
   * Evaluate rule antecedents against Working Memory + Asserted Intermediate Facts
   */
  evaluateRule(rule, wm, assertedFacts) {
    const cond = rule.conditions || {};
    const matchedReasons = [];

    if (cond.species !== undefined) {
      if (wm.species !== cond.species) return { matched: false, confidence: 0, matchedReasons };
      matchedReasons.push(`species=${wm.species}`);
    }

    if (cond.speciesIn !== undefined) {
      if (!cond.speciesIn.includes(wm.species)) return { matched: false, confidence: 0, matchedReasons };
      matchedReasons.push(`species∈[${wm.species}]`);
    }

    if (cond.minHerdSize !== undefined) {
      if (wm.herdSize < cond.minHerdSize) return { matched: false, confidence: 0, matchedReasons };
      matchedReasons.push(`herdSize(${wm.herdSize})>=${cond.minHerdSize}`);
    }

    if (cond.maxHerdSize !== undefined) {
      if (wm.herdSize > cond.maxHerdSize) return { matched: false, confidence: 0, matchedReasons };
      matchedReasons.push(`herdSize(${wm.herdSize})<=${cond.maxHerdSize}`);
    }

    if (cond.corridor !== undefined) {
      if (wm.corridor !== cond.corridor) return { matched: false, confidence: 0, matchedReasons };
      matchedReasons.push(`corridor=${wm.corridor}`);
    }

    if (cond.timeOfDay !== undefined) {
      if (wm.timeOfDay !== cond.timeOfDay) return { matched: false, confidence: 0, matchedReasons };
      matchedReasons.push(`timeOfDay=${wm.timeOfDay}`);
    }

    if (cond.minFuzzyThreat !== undefined) {
      if (wm.fuzzyThreatScore < cond.minFuzzyThreat) return { matched: false, confidence: 0, matchedReasons };
      matchedReasons.push(`fuzzyThreat(${wm.fuzzyThreatScore})>=${cond.minFuzzyThreat}`);
    }

    const boolKeys = [
      'humanInjury',
      'animalInjured',
      'fenceBreach',
      'cropRaiding',
      'livestockAttack',
      'poachingOrSnare',
      'vulnerableProximity',
      'urgencyBoost',
    ];

    for (const key of boolKeys) {
      if (cond[key] !== undefined) {
        if (Boolean(wm[key]) !== Boolean(cond[key])) {
          return { matched: false, confidence: 0, matchedReasons };
        }
        matchedReasons.push(`${key}=${Boolean(wm[key])}`);
      }
    }

    if (cond.requiresFact !== undefined && Array.isArray(cond.requiresFact)) {
      for (const fact of cond.requiresFact) {
        if (!assertedFacts.has(fact)) {
          return { matched: false, confidence: 0, matchedReasons };
        }
        matchedReasons.push(`chainedFact(${fact})`);
      }
    }

    // Fuzzy confidence modulation: blend certainty with threat score for non-inhibitory rules
    const confidence =
      rule.cf >= 0
        ? Number(Math.min(1, 0.85 + wm.fuzzyThreatScore * 0.15).toFixed(3))
        : 1.0;

    return { matched: true, confidence, matchedReasons };
  }

  /**
   * Select closest capable KWS Ranger Outpost for a dispatch unit
   */
  _selectOutpost(dispatchUnit, targetPos, preferredOutpostId) {
    const capable = OUTPOSTS.filter((o) => o.units.includes(dispatchUnit));
    const pool = capable.length > 0 ? capable : OUTPOSTS;

    // Sort by Euclidean distance in 3D corridor space (with slight preference to sector's primary outpost)
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
    const sorted = [...pool].sort((a, b) => {
      const da = dist(a.position, targetPos) - (a.id === preferredOutpostId ? 2 : 0);
      const db = dist(b.position, targetPos) - (b.id === preferredOutpostId ? 2 : 0);
      return da - db;
    });
    return sorted[0];
  }

  /**
   * Run Forward-Chaining Inference + Conflict Resolution
   */
  infer(nlpAnalysis) {
    const ent = nlpAnalysis.entities;
    const ind = ent.indicators;

    const workingMemory = {
      species: ent.species,
      herdSize: ent.herdSize,
      corridor: ent.corridor,
      sectorId: ent.sector.id,
      sectorLabel: ent.sector.label,
      fuzzyThreatScore: nlpAnalysis.fuzzyThreat.score,
      fuzzyThreatLabel: nlpAnalysis.fuzzyThreat.label,
      humanInjury: ind.humanInjury,
      animalInjured: ind.animalInjured,
      fenceBreach: ind.fenceBreach,
      cropRaiding: ind.cropRaiding,
      livestockAttack: ind.livestockAttack,
      poachingOrSnare: ind.poachingOrSnare,
      vulnerableProximity: ind.vulnerableProximity,
      timeOfDay: ind.timeOfDay,
      urgencyBoost: ind.urgencyBoost,
    };

    const assertedFacts = new Set();
    const firedRuleIds = new Set();
    const firedRules = [];
    const unitAccumulators = {};
    const conflictResolutionLog = [];

    // Multi-pass forward chaining (up to 4 passes until fixpoint)
    for (let pass = 1; pass <= 4; pass++) {
      const agenda = [];

      for (const rule of this.kb.rules) {
        if (firedRuleIds.has(rule.id)) continue;
        const evalResult = this.evaluateRule(rule, workingMemory, assertedFacts);
        if (evalResult.matched) {
          agenda.push({
            rule,
            evalResult,
            priorityRank: PRIORITY_RANK[rule.action.priorityLevel] || 1,
            specificity: rule.specificity || Object.keys(rule.conditions || {}).length,
            absCF: Math.abs(rule.cf),
          });
        }
      }

      if (agenda.length === 0) break;

      // Explicit Conflict Resolution: Priority -> Specificity -> |CF| -> Rule ID
      agenda.sort((a, b) => {
        if (b.priorityRank !== a.priorityRank) return b.priorityRank - a.priorityRank;
        if (b.specificity !== a.specificity) return b.specificity - a.specificity;
        if (b.absCF !== a.absCF) return b.absCF - a.absCF;
        return a.rule.id.localeCompare(b.rule.id);
      });

      if (agenda.length > 1) {
        conflictResolutionLog.push({
          pass,
          competingRules: agenda.map((a) => `${a.rule.id}(${a.rule.action.priorityLevel}, spec=${a.specificity}, CF=${a.rule.cf})`),
          selectedFirst: agenda[0].rule.id,
          criterion: 'Priority Rank > Antecedent Specificity > |CF|',
        });
      }

      for (const item of agenda) {
        const { rule, evalResult } = item;
        firedRuleIds.add(rule.id);

        if (Array.isArray(rule.asserts)) {
          for (const fact of rule.asserts) assertedFacts.add(fact);
        }

        const effectiveCF = Number((rule.cf * evalResult.confidence).toFixed(4));
        const unit = rule.action.dispatchUnit;
        const prevCF = unitAccumulators[unit]?.combinedCF ?? 0;
        const nextCF = this.combineCF(prevCF, effectiveCF);

        unitAccumulators[unit] = {
          unit,
          combinedCF: nextCF,
          highestPriority:
            !unitAccumulators[unit] ||
            PRIORITY_RANK[rule.action.priorityLevel] > PRIORITY_RANK[unitAccumulators[unit].highestPriority]
              ? rule.action.priorityLevel
              : unitAccumulators[unit].highestPriority,
          tacticalOrders: [...(unitAccumulators[unit]?.tacticalOrders || []), rule.action.tacticalOrder],
          supportingRules: [...(unitAccumulators[unit]?.supportingRules || []), rule.id],
        };

        firedRules.push({
          pass,
          id: rule.id,
          name: rule.name,
          category: rule.category,
          matchedReasons: evalResult.matchedReasons,
          asserts: rule.asserts || [],
          dispatchUnit: unit,
          priorityLevel: rule.action.priorityLevel,
          ruleCF: rule.cf,
          effectiveCF,
          combinedUnitCF: nextCF,
          tacticalOrder: rule.action.tacticalOrder,
          rationale: rule.rationale,
        });
      }
    }

    // Fallback default patrol if zero positive units fired (e.g. vague SMS)
    const positiveUnits = Object.values(unitAccumulators).filter((u) => u.combinedCF > 0.2);
    if (positiveUnits.length === 0) {
      const fallbackUnit = 'COMMUNITY_LIAISON';
      unitAccumulators[fallbackUnit] = {
        unit: fallbackUnit,
        combinedCF: 0.55,
        highestPriority: 'LOW',
        tacticalOrders: ['Dispatch sector community scout to verify incomplete SMS report and collect species/location details.'],
        supportingRules: ['DEFAULT-FALLBACK'],
      };
    }

    const allCandidateUnits = Object.values(unitAccumulators)
      .map((u) => {
        const meta = UNIT_METADATA[u.unit] || {
          label: u.unit,
          shortCode: u.unit,
          color: '#94A3B8',
          vehicleType: 'cruiser',
        };
        const outpost = this._selectOutpost(u.unit, ent.sector.position, ent.outpostId);
        return {
          ...u,
          ...meta,
          outpost,
          targetPosition: ent.sector.position,
          status: u.combinedCF > 0.2 ? 'DISPATCHED' : 'INHIBITED',
        };
      })
      .sort((a, b) => b.combinedCF - a.combinedCF);

    const recommendedDispatches = allCandidateUnits.filter((u) => u.status === 'DISPATCHED').slice(0, 3);
    const inhibitedUnits = allCandidateUnits.filter((u) => u.status === 'INHIBITED');

    // Suppress physical vehicle dispatch if duplicate alert was clustered
    const isSuppressedDuplicate = nlpAnalysis.duplicateCheck?.isDuplicate;
    const effectiveDispatches = isSuppressedDuplicate ? [] : recommendedDispatches;

    return {
      workingMemory,
      assertedFacts: Array.from(assertedFacts),
      firedRules,
      conflictResolutionLog,
      recommendedDispatches: effectiveDispatches,
      rawRecommendedDispatches: recommendedDispatches,
      inhibitedUnits,
      suppressedByDuplicate: Boolean(isSuppressedDuplicate),
      primaryAction: recommendedDispatches[0] || null,
    };
  }
}
