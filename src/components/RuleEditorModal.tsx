import { useState } from 'react';
import { X, RotateCcw, Plus, Download } from 'lucide-react';

interface RuleItem {
  id: string;
  name: string;
  category: string;
  conditions: Record<string, unknown>;
  asserts: string[];
  action: {
    dispatchUnit: string;
    priorityLevel: string;
    tacticalOrder: string;
  };
  cf: number;
  specificity: number;
  rationale: string;
}

interface KBData {
  metadata: Record<string, unknown>;
  rules: RuleItem[];
}

interface LexiconData {
  stopWords: string[];
  speciesMap: Record<string, string>;
  speciesDanger: Record<string, number>;
  numberWords: Record<string, number>;
  humanInjuryTerms: string[];
  animalInjuredTerms: string[];
  fenceBreachTerms: string[];
  fenceActionVerbs: string[];
  fenceNouns: string[];
  cropRaidingTerms: string[];
  livestockAttackTerms: string[];
  poachingTerms: string[];
  vulnerableTerms: string[];
  nightTerms: string[];
  urgencyTerms: string[];
}

interface RuleEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  kb: KBData;
  lexicon: LexiconData;
  onApplyChanges: (nextKB: KBData, nextLexicon: LexiconData) => void;
  onResetDefaults: () => void;
}

const DISPATCH_UNITS = [
  'MEDICAL_EVAC',
  'AERIAL_HELO',
  'VET_DART_TEAM',
  'RAPID_RANGER_SQUAD',
  'FENCE_REPAIR_CREW',
  'PROBLEM_ANIMAL_CONTROL',
  'COMMUNITY_LIAISON',
];

const PRIORITIES = ['CRITICAL', 'HIGH', 'MODERATE', 'LOW'];

export function RuleEditorModal({
  isOpen,
  onClose,
  kb,
  lexicon,
  onApplyChanges,
  onResetDefaults,
}: RuleEditorModalProps) {
  const [activeTab, setActiveTab] = useState<'rules' | 'lexicon' | 'export'>('rules');
  const [draftKB, setDraftKB] = useState<KBData>(() => JSON.parse(JSON.stringify(kb)));
  const [draftLexicon, setDraftLexicon] = useState<LexiconData>(() => JSON.parse(JSON.stringify(lexicon)));
  const [searchQuery, setSearchQuery] = useState('');

  // New lexicon term form
  const [newAlias, setNewAlias] = useState('');
  const [newSpeciesTarget, setNewSpeciesTarget] = useState('elephant');
  const [newInjuryTerm, setNewInjuryTerm] = useState('');
  const [newFenceTerm, setNewFenceTerm] = useState('');

  // New rule quick builder
  const [showNewRuleForm, setShowNewRuleForm] = useState(false);
  const [newRuleName, setNewRuleName] = useState('');
  const [newRuleSpecies, setNewRuleSpecies] = useState('elephant');
  const [newRuleCorridor, setNewRuleCorridor] = useState('Any');
  const [newRuleUnit, setNewRuleUnit] = useState('RAPID_RANGER_SQUAD');
  const [newRulePriority, setNewRulePriority] = useState('HIGH');
  const [newRuleCF, setNewRuleCF] = useState(0.85);
  const [newRuleOrder, setNewRuleOrder] = useState('Deploy custom sector response patrol.');

  if (!isOpen) return null;

  const filteredRules = draftKB.rules.filter((r) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.id.toLowerCase().includes(q) ||
      r.name.toLowerCase().includes(q) ||
      r.action.dispatchUnit.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q)
    );
  });

  const handleRuleFieldChange = (
    ruleId: string,
    field: 'cf' | 'priorityLevel' | 'dispatchUnit' | 'tacticalOrder',
    value: string | number
  ) => {
    setDraftKB((prev) => ({
      ...prev,
      rules: prev.rules.map((r) => {
        if (r.id !== ruleId) return r;
        if (field === 'cf') {
          return { ...r, cf: Math.max(-1, Math.min(1, Number(value))) };
        }
        return {
          ...r,
          action: {
            ...r.action,
            [field]: value,
          },
        };
      }),
    }));
  };

  const handleAddRule = () => {
    if (!newRuleName.trim()) return;
    const nextNum = draftKB.rules.length + 1;
    const id = `R${String(nextNum).padStart(2, '0')}`;
    const conditions: Record<string, unknown> = {};
    if (newRuleSpecies !== 'any') conditions.species = newRuleSpecies;
    if (newRuleCorridor !== 'Any') conditions.corridor = newRuleCorridor;

    const added: RuleItem = {
      id,
      name: newRuleName.trim(),
      category: 'CUSTOM_VIVA_RULE',
      conditions,
      asserts: [],
      action: {
        dispatchUnit: newRuleUnit,
        priorityLevel: newRulePriority,
        tacticalOrder: newRuleOrder.trim() || 'Execute custom dispatch protocol.',
      },
      cf: Number(newRuleCF),
      specificity: Math.max(1, Object.keys(conditions).length),
      rationale: 'Live custom rule added during operations defense.',
    };

    setDraftKB((prev) => ({
      ...prev,
      rules: [added, ...prev.rules],
    }));
    setNewRuleName('');
    setShowNewRuleForm(false);
  };

  const handleAddSpeciesAlias = () => {
    const clean = newAlias.trim().toLowerCase();
    if (!clean) return;
    setDraftLexicon((prev) => ({
      ...prev,
      speciesMap: {
        ...prev.speciesMap,
        [clean]: newSpeciesTarget,
      },
    }));
    setNewAlias('');
  };

  const handleAddInjuryTerm = () => {
    const clean = newInjuryTerm.trim().toLowerCase();
    if (!clean) return;
    setDraftLexicon((prev) => ({
      ...prev,
      humanInjuryTerms: Array.from(new Set([...prev.humanInjuryTerms, clean])),
    }));
    setNewInjuryTerm('');
  };

  const handleAddFenceTerm = () => {
    const clean = newFenceTerm.trim().toLowerCase();
    if (!clean) return;
    setDraftLexicon((prev) => ({
      ...prev,
      fenceBreachTerms: Array.from(new Set([...prev.fenceBreachTerms, clean])),
      fenceActionVerbs: Array.from(new Set([...prev.fenceActionVerbs, clean])),
    }));
    setNewFenceTerm('');
  };

  const handleDownloadJSON = (filename: string, data: unknown) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-6">
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col bg-[#0F1614] border border-white/15 rounded-xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#121B18]">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Knowledge Base &amp; Bilingual Lexicon Editor
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Modify production rules, Certainty Factors, or Kenyan/Kiswahili/Sheng lexicon entries and re-evaluate active alerts live.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close editor"
            className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-navigation */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-white/10 bg-[#0D1412]">
          <div className="flex items-center gap-1 p-1 bg-white/5 rounded-lg">
            <button
              onClick={() => setActiveTab('rules')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'rules' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              Production Rules ({draftKB.rules.length})
            </button>
            <button
              onClick={() => setActiveTab('lexicon')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'lexicon' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              Kenyan / Swahili Lexicon
            </button>
            <button
              onClick={() => setActiveTab('export')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'export' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              Export JSON Appendices
            </button>
          </div>

          <button
            onClick={() => {
              onResetDefaults();
              onClose();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white border border-white/10 rounded-lg hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto kws-scroll p-6 space-y-5">
          {activeTab === 'rules' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter rules by ID, name, category, or dispatch unit..."
                  className="flex-1 min-w-[260px] px-3.5 py-2 text-sm bg-[#090E0D] border border-white/15 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                />
                <button
                  onClick={() => setShowNewRuleForm((v) => !v)}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Add Rule
                </button>
              </div>

              {showNewRuleForm && (
                <div className="p-4 bg-[#141F1C] border border-emerald-500/30 rounded-lg space-y-3">
                  <div className="text-sm font-medium text-emerald-300">New Compound Production Rule</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={newRuleName}
                      onChange={(e) => setNewRuleName(e.target.value)}
                      placeholder="Rule title (e.g., Nyeri Buffalo Night Alert)"
                      className="px-3 py-2 text-xs bg-[#090E0D] border border-white/15 rounded-lg text-slate-100"
                    />
                    <select
                      value={newRuleSpecies}
                      onChange={(e) => setNewRuleSpecies(e.target.value)}
                      className="px-3 py-2 text-xs bg-[#090E0D] border border-white/15 rounded-lg text-slate-100"
                    >
                      <option value="any">Species: Any</option>
                      {Object.keys(draftLexicon.speciesDanger).map((sp) => (
                        <option key={sp} value={sp}>Species: {sp}</option>
                      ))}
                    </select>
                    <select
                      value={newRuleCorridor}
                      onChange={(e) => setNewRuleCorridor(e.target.value)}
                      className="px-3 py-2 text-xs bg-[#090E0D] border border-white/15 rounded-lg text-slate-100"
                    >
                      <option value="Any">Corridor: Any</option>
                      <option value="Tsavo">Corridor: Tsavo</option>
                      <option value="Laikipia">Corridor: Laikipia</option>
                      <option value="Nyeri">Corridor: Nyeri</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
                    <select
                      value={newRuleUnit}
                      onChange={(e) => setNewRuleUnit(e.target.value)}
                      className="px-3 py-2 text-xs bg-[#090E0D] border border-white/15 rounded-lg text-slate-100"
                    >
                      {DISPATCH_UNITS.map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                    <select
                      value={newRulePriority}
                      onChange={(e) => setNewRulePriority(e.target.value)}
                      className="px-3 py-2 text-xs bg-[#090E0D] border border-white/15 rounded-lg text-slate-100"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <span>CF:</span>
                      <input
                        type="number"
                        step="0.05"
                        min="-1"
                        max="1"
                        value={newRuleCF}
                        onChange={(e) => setNewRuleCF(Number(e.target.value))}
                        className="w-24 px-2 py-1.5 font-mono-tabular bg-[#090E0D] border border-white/15 rounded-lg text-slate-100"
                      />
                    </div>
                    <button
                      onClick={handleAddRule}
                      className="px-3 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg"
                    >
                      Insert Rule
                    </button>
                  </div>
                  <input
                    type="text"
                    value={newRuleOrder}
                    onChange={(e) => setNewRuleOrder(e.target.value)}
                    placeholder="Tactical dispatch order..."
                    className="w-full px-3 py-2 text-xs bg-[#090E0D] border border-white/15 rounded-lg text-slate-100"
                  />
                </div>
              )}

              <div className="space-y-3">
                {filteredRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="p-4 bg-[#141D1A] border border-white/10 rounded-lg space-y-3"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono-tabular text-xs font-semibold text-amber-400">
                          {rule.id}
                        </span>
                        <span className="text-sm font-semibold text-slate-100">
                          {rule.name}
                        </span>
                        <span className="text-xs text-slate-400">
                          {rule.category} · Specificity {rule.specificity}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-xs text-slate-300">
                        IF {JSON.stringify(rule.conditions)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                      <div className="md:col-span-4">
                        <label className="block text-[11px] text-slate-400 mb-1">Dispatch Unit</label>
                        <select
                          value={rule.action.dispatchUnit}
                          onChange={(e) => handleRuleFieldChange(rule.id, 'dispatchUnit', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-[#090E0D] border border-white/15 rounded-md text-slate-100"
                        >
                          {DISPATCH_UNITS.map((u) => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[11px] text-slate-400 mb-1">Priority</label>
                        <select
                          value={rule.action.priorityLevel}
                          onChange={(e) => handleRuleFieldChange(rule.id, 'priorityLevel', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-[#090E0D] border border-white/15 rounded-md text-slate-100"
                        >
                          {PRIORITIES.map((p) => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-3">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Certainty Factor ({rule.cf >= 0 ? `+${rule.cf.toFixed(2)}` : rule.cf.toFixed(2)})
                        </label>
                        <input
                          type="range"
                          min="-1"
                          max="1"
                          step="0.02"
                          value={rule.cf}
                          onChange={(e) => handleRuleFieldChange(rule.id, 'cf', parseFloat(e.target.value))}
                          className="w-full accent-amber-500"
                        />
                      </div>

                      <div className="md:col-span-3">
                        <label className="block text-[11px] text-slate-400 mb-1">Tactical Order</label>
                        <input
                          type="text"
                          value={rule.action.tacticalOrder}
                          onChange={(e) => handleRuleFieldChange(rule.id, 'tacticalOrder', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-[#090E0D] border border-white/15 rounded-md text-slate-100"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {activeTab === 'lexicon' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Species Aliases */}
              <div className="p-4 bg-[#141D1A] border border-white/10 rounded-lg space-y-3">
                <h3 className="text-sm font-semibold text-slate-100">
                  Bilingual Species Aliases (Kiswahili / Sheng / English)
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newAlias}
                    onChange={(e) => setNewAlias(e.target.value)}
                    placeholder="New term (e.g., ndovu, mbogo)"
                    className="flex-1 px-3 py-1.5 text-xs bg-[#090E0D] border border-white/15 rounded-md text-slate-100"
                  />
                  <select
                    value={newSpeciesTarget}
                    onChange={(e) => setNewSpeciesTarget(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-[#090E0D] border border-white/15 rounded-md text-slate-100"
                  >
                    {Object.keys(draftLexicon.speciesDanger).map((sp) => (
                      <option key={sp} value={sp}>{sp}</option>
                    ))}
                  </select>
                  <button
                    onClick={handleAddSpeciesAlias}
                    className="px-3 py-1.5 text-xs font-medium bg-amber-500 text-slate-950 rounded-md"
                  >
                    Add
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto kws-scroll divide-y divide-white/5 text-xs font-mono-tabular">
                  {Object.entries(draftLexicon.speciesMap).map(([alias, target]) => (
                    <div key={alias} className="flex items-center justify-between py-1.5 text-slate-300">
                      <span>{alias}</span>
                      <span className="text-emerald-400">→ {target}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Species Danger Weights */}
              <div className="p-4 bg-[#141D1A] border border-white/10 rounded-lg space-y-3">
                <h3 className="text-sm font-semibold text-slate-100">
                  Fuzzy Species Danger Weights (0.0 – 1.0)
                </h3>
                <div className="space-y-2.5">
                  {Object.entries(draftLexicon.speciesDanger).map(([sp, weight]) => (
                    <div key={sp} className="flex items-center justify-between gap-3 text-xs">
                      <span className="w-24 capitalize text-slate-200">{sp}</span>
                      <input
                        type="range"
                        min="0.1"
                        max="1"
                        step="0.02"
                        value={weight}
                        onChange={(e) =>
                          setDraftLexicon((prev) => ({
                            ...prev,
                            speciesDanger: {
                              ...prev.speciesDanger,
                              [sp]: parseFloat(e.target.value),
                            },
                          }))
                        }
                        className="flex-1 accent-amber-500"
                      />
                      <span className="w-10 text-right font-mono-tabular text-amber-400">
                        {weight.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Injury & Fence Keywords */}
              <div className="p-4 bg-[#141D1A] border border-white/10 rounded-lg space-y-3">
                <h3 className="text-sm font-semibold text-slate-100">
                  Human Injury Indicator Terms
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newInjuryTerm}
                    onChange={(e) => setNewInjuryTerm(e.target.value)}
                    placeholder="Add injury keyword (e.g., amevunjika)"
                    className="flex-1 px-3 py-1.5 text-xs bg-[#090E0D] border border-white/15 rounded-md text-slate-100"
                  />
                  <button
                    onClick={handleAddInjuryTerm}
                    className="px-3 py-1.5 text-xs font-medium bg-amber-500 text-slate-950 rounded-md"
                  >
                    Add
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-slate-300 font-mono-tabular">
                  {draftLexicon.humanInjuryTerms.join(' · ')}
                </p>
              </div>

              <div className="p-4 bg-[#141D1A] border border-white/10 rounded-lg space-y-3">
                <h3 className="text-sm font-semibold text-slate-100">
                  Electric Fence Breach Terms
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newFenceTerm}
                    onChange={(e) => setNewFenceTerm(e.target.value)}
                    placeholder="Add fence breach verb/noun"
                    className="flex-1 px-3 py-1.5 text-xs bg-[#090E0D] border border-white/15 rounded-md text-slate-100"
                  />
                  <button
                    onClick={handleAddFenceTerm}
                    className="px-3 py-1.5 text-xs font-medium bg-amber-500 text-slate-950 rounded-md"
                  >
                    Add
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-slate-300 font-mono-tabular">
                  {draftLexicon.fenceBreachTerms.join(' · ')}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'export' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => handleDownloadJSON('kb.json', draftKB)}
                  className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-amber-500 text-slate-950 rounded-lg hover:bg-amber-400 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download kb.json
                </button>
                <button
                  onClick={() => handleDownloadJSON('kws_lexicon.json', draftLexicon)}
                  className="flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white/10 text-slate-100 rounded-lg hover:bg-white/15 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download kws_lexicon.json
                </button>
              </div>
              <pre className="p-4 bg-[#090E0D] border border-white/10 rounded-lg text-xs font-mono-tabular text-slate-300 overflow-x-auto max-h-96">
                {JSON.stringify(draftKB, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-white/10 bg-[#121B18]">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onApplyChanges(draftKB, draftLexicon);
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg transition-colors"
          >
            Apply &amp; Re-evaluate Alerts
          </button>
        </div>
      </div>
    </div>
  );
}
