import { useCallback, useMemo, useRef, useState } from 'react';
import { Send, RotateCcw, SlidersHorizontal, Eye, Compass, Layers, Mic, Square, Trash2, Volume2 } from 'lucide-react';
import { NLPEngine, PRESET_ALERTS } from './engine/NLPEngine.js';
import { InferenceEngine } from './engine/InferenceEngine.js';
import { ConservancyScene, type ActiveIncident } from './components/ConservancyScene';
import { RuleEditorModal } from './components/RuleEditorModal';
import { useVoiceNote, formatDuration, type VoiceNoteDraft } from './hooks/useVoiceNote';

function formatTimeNow() {
  const d = new Date();
  return d.toTimeString().slice(0, 5);
}

export default function App() {
  const nlpRef = useRef(new NLPEngine());
  const infRef = useRef(new InferenceEngine());

  // Seed initial active incident from Preset 1 so the 3D map opens populated and informative
  const [incidents, setIncidents] = useState<ActiveIncident[]>(() => {
    const initial = PRESET_ALERTS[0];
    const nlp = nlpRef.current.analyze(initial.text, []);
    const inference = infRef.current.infer(nlp);
    return [
      {
        id: 'INC-001',
        timestamp: formatTimeNow(),
        scout: initial.scout,
        rawText: initial.text,
        corroboratedCount: 1,
        nlp,
        inference,
      },
    ];
  });

  const [selectedId, setSelectedId] = useState<string>('INC-001');
  const [smsInput, setSmsInput] = useState<string>(PRESET_ALERTS[1].text);
  const [scoutInput, setScoutInput] = useState<string>(PRESET_ALERTS[1].scout);
  const [cameraPreset, setCameraPreset] = useState<string>('overview');
  const [show3DXaiHud, setShow3DXaiHud] = useState<boolean>(true);
  const [inspectorTab, setInspectorTab] = useState<'overview' | 'tokens' | 'rules'>('overview');
  const [isRuleEditorOpen, setIsRuleEditorOpen] = useState<boolean>(false);
  const [lastClusterNotice, setLastClusterNotice] = useState<string | null>(null);

  const handleVoiceTranscript = useCallback((transcript: string) => {
    setSmsInput(transcript);
  }, []);

  const voice = useVoiceNote(handleVoiceTranscript);

  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedId) || incidents[0] || null,
    [incidents, selectedId]
  );

  const runAlertPipeline = useCallback(
    (text: string, scout: string, attachedVoiceNote?: VoiceNoteDraft | null) => {
      const trimmed =
        text.trim() ||
        (attachedVoiceNote ? 'Voice note transmission recorded — awaiting manual text summary.' : '');
      if (!trimmed) return;

      const nlp = nlpRef.current.analyze(trimmed, incidents);
      const inference = infRef.current.infer(nlp);

      if (nlp.duplicateCheck.isDuplicate && nlp.duplicateCheck.matchedAlertId) {
        const targetId = nlp.duplicateCheck.matchedAlertId;
        setIncidents((prev) =>
          prev.map((inc) => {
            if (inc.id !== targetId) return inc;
            const boostedDispatches = inc.inference.recommendedDispatches.map((d) => ({
              ...d,
              combinedCF: Number(Math.min(0.99, d.combinedCF + 0.05).toFixed(4)),
            }));
            return {
              ...inc,
              corroboratedCount: inc.corroboratedCount + 1,
              voiceNote: attachedVoiceNote || inc.voiceNote,
              nlp: {
                ...inc.nlp,
                duplicateCheck: nlp.duplicateCheck,
              },
              inference: {
                ...inc.inference,
                recommendedDispatches: boostedDispatches,
              },
            };
          })
        );
        setSelectedId(targetId);
        setLastClusterNotice(nlp.duplicateCheck.reason);
        setCameraPreset('incident');
        return;
      }

      const nextNum = incidents.length + 1;
      const newId = `INC-${String(nextNum).padStart(3, '0')}`;
      const newIncident: ActiveIncident = {
        id: newId,
        timestamp: formatTimeNow(),
        scout: scout.trim() || (attachedVoiceNote ? 'Voice Note Scout' : 'Field Scout SMS'),
        rawText: trimmed,
        corroboratedCount: 1,
        voiceNote: attachedVoiceNote || undefined,
        nlp,
        inference,
      };

      setIncidents((prev) => [newIncident, ...prev]);
      setSelectedId(newId);
      setLastClusterNotice(null);
      setCameraPreset('incident');
    },
    [incidents]
  );

  const handleSubmitDispatch = () => {
    if (voice.isRecording) {
      voice.stopSpeaking();
      return;
    }
    const attached = voice.consumeDraft();
    runAlertPipeline(smsInput, scoutInput, attached);
  };

  const handleApplyRuleEditor = (
    nextKB: ReturnType<InferenceEngine['getKB']>,
    nextLexicon: ReturnType<NLPEngine['getLexicon']>
  ) => {
    infRef.current.updateKB(nextKB);
    nlpRef.current.updateLexicon(nextLexicon);

    // Re-evaluate all existing incidents live with updated rules & lexicon
    setIncidents((prev) =>
      prev.map((inc, idx) => {
        const prior = prev.slice(idx + 1);
        const nlp = nlpRef.current.analyze(inc.rawText, prior);
        const inference = infRef.current.infer(nlp);
        return { ...inc, nlp, inference };
      })
    );
  };

  const handleResetDefaults = () => {
    infRef.current.resetKB();
    nlpRef.current = new NLPEngine();
    setIncidents((prev) =>
      prev.map((inc, idx) => {
        const prior = prev.slice(idx + 1);
        const nlp = nlpRef.current.analyze(inc.rawText, prior);
        const inference = infRef.current.infer(nlp);
        return { ...inc, nlp, inference };
      })
    );
  };

  const handleClearIncidents = () => {
    incidents.forEach((inc) => {
      if (inc.voiceNote?.url) URL.revokeObjectURL(inc.voiceNote.url);
    });
    voice.discardDraft();
    setIncidents([]);
    setLastClusterNotice(null);
    setCameraPreset('overview');
  };

  const threatColorClass = (level: string) => {
    switch (level) {
      case 'CRITICAL':
        return 'text-red-400';
      case 'HIGH':
        return 'text-orange-400';
      case 'MODERATE':
        return 'text-amber-400';
      default:
        return 'text-emerald-400';
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#090E0D] text-[#E8EFEA] overflow-hidden">
      {/* Top Bar Contract: [Brand wordmark] — [4-5 single-line nav links] — [1 primary action] */}
      <header className="h-14 shrink-0 flex items-center justify-between gap-8 px-6 border-b border-white/10 bg-[#0C1311]">
        <div className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
          KWS Conflict Radar
        </div>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
          {[
            { id: 'overview', label: 'Corridor Overview' },
            { id: 'tsavo', label: 'Tsavo Sector' },
            { id: 'laikipia', label: 'Laikipia Plateau' },
            { id: 'nyeri', label: 'Nyeri Salient' },
            { id: 'xai', label: '3D XAI Board' },
          ].map((view) => (
            <button
              key={view.id}
              onClick={() => setCameraPreset(view.id)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                cameraPreset === view.id
                  ? 'text-amber-400 border-amber-400'
                  : 'border-transparent hover:text-slate-100'
              }`}
            >
              {view.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            onClick={() => setIsRuleEditorOpen(true)}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Edit Rules &amp; Lexicon
          </button>
        </div>
      </header>

      {/* Main 3-Column Operations Workspace */}
      <main className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[340px_1fr_390px] overflow-y-auto lg:overflow-hidden">
        {/* Left Column: Scout SMS Input Console & Active Incident Queue */}
        <section className="order-2 lg:order-1 flex flex-col lg:min-h-0 border-t lg:border-t-0 lg:border-r border-white/10 bg-[#0C1311] lg:overflow-y-auto kws-scroll">
          <div className="p-4 border-b border-white/10 space-y-3">
            <div className="flex items-baseline justify-between">
              <h1 className="font-display text-base font-semibold text-slate-100">
                Scout SMS Dispatch Console
              </h1>
              <span className="text-xs text-slate-400">Tsavo · Laikipia · Nyeri</span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={scoutInput}
                  onChange={(e) => setScoutInput(e.target.value)}
                  placeholder="Scout / Ranger sender..."
                  aria-label="Scout sender"
                  className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-[#080C0B] border border-white/10 rounded-md text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                />
                <select
                  value={voice.language}
                  onChange={(e) => voice.setLanguage(e.target.value as 'en-KE' | 'sw-KE' | 'en-US')}
                  disabled={voice.isRecording}
                  aria-label="Speech recognition language"
                  className="px-2 py-1.5 text-xs bg-[#080C0B] border border-white/10 rounded-md text-slate-300 focus:outline-none focus:border-amber-500 disabled:opacity-50"
                >
                  <option value="en-KE">EN-KE</option>
                  <option value="sw-KE">SW-KE</option>
                  <option value="en-US">EN-US</option>
                </select>
              </div>
              <textarea
                rows={3}
                value={smsInput}
                onChange={(e) => setSmsInput(e.target.value)}
                placeholder={
                  voice.isRecording
                    ? 'Listening... speak your wildlife conflict report now.'
                    : 'Enter or click Speak to dictate an English, Kiswahili, or Sheng report...'
                }
                aria-label="Incoming conflict SMS or spoken voice note transcript"
                className="w-full px-3 py-2 text-sm bg-[#080C0B] border border-white/15 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500 resize-none leading-relaxed"
              />
            </div>

            {/* Live Microphone Recording Indicator */}
            {voice.isRecording && (
              <div className="flex items-center justify-between gap-3 px-3 py-2 bg-red-950/40 border border-red-500/40 rounded-lg">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex items-end gap-0.5 h-4 shrink-0" aria-hidden="true">
                    {voice.audioLevels.map((lvl, idx) => (
                      <span
                        key={idx}
                        className="w-1 bg-red-400 rounded-sm transition-all duration-75"
                        style={{ height: `${Math.round(lvl * 16)}px` }}
                      />
                    ))}
                  </div>
                  <span className="text-xs font-medium text-red-200 truncate">
                    {voice.speechSupported ? 'Listening & recording voice note' : 'Recording voice note audio'}
                  </span>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-red-300 shrink-0">
                  {formatDuration(voice.elapsedSec)}
                </span>
              </div>
            )}

            {/* Attached Voice Note Preview Player */}
            {voice.draft && !voice.isRecording && (
              <div className="p-2.5 bg-[#121D1A] border border-emerald-500/35 rounded-lg space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-emerald-300">
                    <Volume2 className="w-3.5 h-3.5" />
                    Voice Note Ready · <span className="font-mono-tabular">{formatDuration(voice.draft.durationSec)}</span>
                  </span>
                  <button
                    onClick={voice.discardDraft}
                    className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-red-300 transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                    Discard
                  </button>
                </div>
                <audio controls src={voice.draft.url} className="w-full h-8" />
              </div>
            )}

            {voice.error && (
              <div className="p-2.5 bg-red-950/40 border border-red-500/35 rounded-md text-xs text-red-200 leading-relaxed">
                {voice.error}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                onClick={voice.isRecording ? voice.stopSpeaking : voice.startSpeaking}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  voice.isRecording
                    ? 'bg-red-500 hover:bg-red-400 text-white'
                    : 'bg-[#172521] hover:bg-[#1E312B] text-emerald-300 border border-emerald-500/35'
                }`}
              >
                {voice.isRecording ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    Stop
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    Speak
                  </>
                )}
              </button>
              <button
                onClick={handleSubmitDispatch}
                disabled={voice.isRecording}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 rounded-lg transition-colors whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                {voice.draft ? 'Send Voice Note' : 'Parse & Dispatch'}
              </button>
              <button
                onClick={handleClearIncidents}
                title="Clear active incidents"
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-white/10 text-slate-300 hover:text-white hover:bg-white/5 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>

            {lastClusterNotice && (
              <div className="p-2.5 bg-sky-950/50 border border-sky-500/30 rounded-md text-xs text-sky-200 leading-relaxed">
                {lastClusterNotice}
              </div>
            )}
          </div>

          {/* Preset Field Scenarios */}
          <div className="p-4 border-b border-white/10 space-y-2.5">
            <div className="text-xs font-semibold text-slate-300">
              Field Test Scenarios
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {PRESET_ALERTS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => {
                    setSmsInput(preset.text);
                    setScoutInput(preset.scout);
                  }}
                  className="text-left px-3 py-2 rounded-md bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 transition-colors"
                >
                  <div className="text-xs font-medium text-slate-200 truncate">
                    {preset.label}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {preset.text}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Active Incident Queue */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xs font-semibold text-slate-300">
                Active Conflict Queue
              </h2>
              <span className="font-mono-tabular text-xs text-slate-400">
                {incidents.length} active
              </span>
            </div>

            {incidents.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No active conflict markers on the conservancy map. Submit a scout SMS above.
              </div>
            ) : (
              <div className="space-y-2">
                {incidents.map((inc) => {
                  const isSel = selectedIncident?.id === inc.id;
                  const topUnit = inc.inference.recommendedDispatches[0];
                  return (
                    <button
                      key={inc.id}
                      onClick={() => {
                        setSelectedId(inc.id);
                        setCameraPreset('incident');
                      }}
                      className={`w-full text-left p-3 rounded-lg border transition-colors ${
                        isSel
                          ? 'bg-[#15221E] border-amber-500/50'
                          : 'bg-[#101816] border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-100 capitalize truncate">
                          {inc.nlp.entities.species} ×{inc.nlp.entities.herdSize} · {inc.nlp.entities.sector.label}
                        </span>
                        <span
                          className={`font-mono-tabular text-[11px] font-semibold shrink-0 ${threatColorClass(
                            inc.nlp.fuzzyThreat.label
                          )}`}
                        >
                          {inc.nlp.fuzzyThreat.label}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 font-mono-tabular">
                        <span>{inc.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{inc.nlp.entities.corridor}</span>
                        <span aria-hidden="true">·</span>
                        <span>{inc.timestamp}</span>
                        {inc.voiceNote && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400">
                              Voice Note {formatDuration(inc.voiceNote.durationSec)}
                            </span>
                          </>
                        )}
                        {inc.corroboratedCount > 1 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-sky-400">×{inc.corroboratedCount} clustered</span>
                          </>
                        )}
                      </div>
                      <div className="mt-1.5 text-xs text-slate-300 truncate">
                        {topUnit
                          ? `Dispatched: ${topUnit.shortCode} (CF +${topUnit.combinedCF.toFixed(2)})`
                          : 'Community Scout Verification'}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Center Viewport: A-Frame 3D Topographical Conservancy Map */}
        <section className="order-1 lg:order-2 relative h-[52vh] min-h-[360px] lg:h-full lg:min-h-0 shrink-0 bg-[#090E0D] overflow-hidden">
          <ConservancyScene
            incidents={incidents}
            selectedIncident={selectedIncident}
            cameraPreset={cameraPreset}
            show3DXaiHud={show3DXaiHud}
          />

          {/* Subtle Bottom-Left Map Control & Legend Overlay */}
          <div className="pointer-events-auto absolute bottom-4 left-4 flex flex-wrap items-center gap-2 px-3.5 py-2 bg-[#0B1110]/85 backdrop-blur-md border border-white/10 rounded-lg text-xs text-slate-300">
            <span className="text-slate-400">Drag to orbit · Scroll to zoom</span>
            <span aria-hidden="true" className="text-slate-600">|</span>
            <button
              onClick={() => setCameraPreset('overview')}
              className="flex items-center gap-1.5 text-slate-200 hover:text-amber-400 transition-colors whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              Reset View
            </button>
            <span aria-hidden="true" className="text-slate-600">|</span>
            <button
              onClick={() => setShow3DXaiHud((v) => !v)}
              className="flex items-center gap-1.5 text-slate-200 hover:text-amber-400 transition-colors whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              {show3DXaiHud ? 'Hide 3D XAI Board' : 'Show 3D XAI Board'}
            </button>
          </div>
        </section>

        {/* Right Column: Explainable NLP & Reasoning Inspector (XAI) */}
        <aside className="order-3 flex flex-col lg:min-h-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0C1311] lg:overflow-hidden">
          <div className="p-4 border-b border-white/10 space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-base font-semibold text-slate-100">
                Explainable NLP Trace
              </h2>
              {selectedIncident && (
                <span className="font-mono-tabular text-xs text-slate-400">
                  {selectedIncident.id} · {selectedIncident.scout}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 p-1 bg-white/5 rounded-lg">
              <button
                onClick={() => setInspectorTab('overview')}
                className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  inspectorTab === 'overview'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Dispatch &amp; NER
              </button>
              <button
                onClick={() => setInspectorTab('tokens')}
                className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  inspectorTab === 'tokens'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Tokens &amp; Stems
              </button>
              <button
                onClick={() => setInspectorTab('rules')}
                className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  inspectorTab === 'rules'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Rules &amp; Similarity
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto kws-scroll p-4 space-y-5">
            {!selectedIncident ? (
              <div className="py-12 text-center text-xs text-slate-500">
                Submit or select a conflict alert to inspect NLP extractions and rule-firing chains.
              </div>
            ) : (
              <>
                {inspectorTab === 'overview' && (
                  <div className="space-y-5">
                    {/* Raw SMS / Voice Note Transmission */}
                    <div className="p-3 bg-[#080C0B] border border-white/10 rounded-lg space-y-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="text-[11px] text-slate-400">Raw Scout Transmission</div>
                        {selectedIncident.voiceNote && (
                          <span className="font-mono-tabular text-[11px] text-emerald-400">
                            Voice Note · {formatDuration(selectedIncident.voiceNote.durationSec)} · {selectedIncident.voiceNote.language}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {selectedIncident.rawText}
                      </p>
                      {selectedIncident.voiceNote && (
                        <audio controls src={selectedIncident.voiceNote.url} className="w-full h-8" />
                      )}
                    </div>

                    {/* Extracted NER Grid */}
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-slate-300">
                        Extracted Wildlife &amp; Corridor Entities
                      </h3>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-3 bg-[#111A17] border border-white/10 rounded-lg">
                          <div className="text-[11px] text-slate-400">Species &amp; Herd</div>
                          <div className="mt-1 text-sm font-semibold text-slate-100 capitalize font-mono-tabular">
                            {selectedIncident.nlp.entities.species} ×{selectedIncident.nlp.entities.herdSize}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            via {selectedIncident.nlp.entities.herdSource}
                          </div>
                        </div>

                        <div className="p-3 bg-[#111A17] border border-white/10 rounded-lg">
                          <div className="text-[11px] text-slate-400">Corridor Sector</div>
                          <div className="mt-1 text-sm font-semibold text-emerald-400 truncate">
                            {selectedIncident.nlp.entities.sector.label}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {selectedIncident.nlp.entities.corridor} · {selectedIncident.nlp.entities.fenceId}
                          </div>
                        </div>
                      </div>

                      {/* Detected Indicators */}
                      <div className="p-3 bg-[#111A17] border border-white/10 rounded-lg space-y-1.5 text-xs">
                        <div className="text-[11px] text-slate-400">Pragmatic Conflict Indicators</div>
                        <div className="grid grid-cols-2 gap-y-1 gap-x-3 font-mono-tabular text-[11px]">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Human Injury:</span>
                            <span className={selectedIncident.nlp.entities.indicators.humanInjury ? 'text-red-400 font-semibold' : 'text-slate-500'}>
                              {selectedIncident.nlp.entities.indicators.humanInjury ? 'TRUE' : 'false'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Fence Breach:</span>
                            <span className={selectedIncident.nlp.entities.indicators.fenceBreach ? 'text-orange-400 font-semibold' : 'text-slate-500'}>
                              {selectedIncident.nlp.entities.indicators.fenceBreach ? 'TRUE' : 'false'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Crop Raid:</span>
                            <span className={selectedIncident.nlp.entities.indicators.cropRaiding ? 'text-amber-400 font-semibold' : 'text-slate-500'}>
                              {selectedIncident.nlp.entities.indicators.cropRaiding ? 'TRUE' : 'false'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Livestock Raid:</span>
                            <span className={selectedIncident.nlp.entities.indicators.livestockAttack ? 'text-amber-400 font-semibold' : 'text-slate-500'}>
                              {selectedIncident.nlp.entities.indicators.livestockAttack ? 'TRUE' : 'false'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Animal Snared:</span>
                            <span className={selectedIncident.nlp.entities.indicators.animalInjured ? 'text-purple-400 font-semibold' : 'text-slate-500'}>
                              {selectedIncident.nlp.entities.indicators.animalInjured ? 'TRUE' : 'false'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Poaching/Snare:</span>
                            <span className={selectedIncident.nlp.entities.indicators.poachingOrSnare ? 'text-red-400 font-semibold' : 'text-slate-500'}>
                              {selectedIncident.nlp.entities.indicators.poachingOrSnare ? 'TRUE' : 'false'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Fuzzy Threat Set Memberships */}
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between">
                        <h3 className="text-xs font-semibold text-slate-300">
                          Fuzzy Threat Level Assessment
                        </h3>
                        <span className={`font-mono-tabular text-xs font-semibold ${threatColorClass(selectedIncident.nlp.fuzzyThreat.label)}`}>
                          {selectedIncident.nlp.fuzzyThreat.label} ({selectedIncident.nlp.fuzzyThreat.score.toFixed(2)})
                        </span>
                      </div>
                      <div className="p-3 bg-[#111A17] border border-white/10 rounded-lg space-y-2">
                        {Object.entries(selectedIncident.nlp.fuzzyThreat.memberships).map(([setLabel, deg]) => (
                          <div key={setLabel} className="flex items-center gap-2.5 text-[11px]">
                            <span className="w-20 font-mono-tabular text-slate-400">{setLabel}</span>
                            <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all duration-300 ${
                                  setLabel === 'CRITICAL'
                                    ? 'bg-red-500'
                                    : setLabel === 'HIGH'
                                    ? 'bg-orange-500'
                                    : setLabel === 'MODERATE'
                                    ? 'bg-amber-400'
                                    : 'bg-emerald-500'
                                }`}
                                style={{ width: `${Math.round(deg * 100)}%` }}
                              />
                            </div>
                            <span className="w-9 text-right font-mono-tabular text-slate-300">
                              {deg.toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Active Dispatched Units */}
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-slate-300">
                        Automated Rapid-Response Dispatches
                      </h3>
                      <div className="space-y-2">
                        {selectedIncident.inference.recommendedDispatches.map((unit) => (
                          <div
                            key={unit.unit}
                            className="p-3 bg-[#111A17] border border-white/10 rounded-lg space-y-1.5"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-sm font-semibold text-slate-100">
                                {unit.label}
                              </span>
                              <span className="font-mono-tabular text-xs font-semibold text-emerald-400 shrink-0">
                                CF +{unit.combinedCF.toFixed(2)}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono-tabular text-slate-400">
                              {unit.highestPriority} · Outpost: {unit.outpost.name} · Rules: {unit.supportingRules.join(', ')}
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed">
                              {unit.tacticalOrders[0]}
                            </p>
                          </div>
                        ))}

                        {selectedIncident.inference.inhibitedUnits.length > 0 && (
                          <div className="p-2.5 bg-[#0A0F0E] border border-white/5 rounded-lg text-[11px] text-slate-400">
                            Inhibited by negative CF rules:{' '}
                            <span className="font-mono-tabular text-sky-300">
                              {selectedIncident.inference.inhibitedUnits
                                .map((u) => `${u.shortCode} (${u.combinedCF.toFixed(2)})`)
                                .join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {inspectorTab === 'tokens' && (
                  <div className="space-y-4">
                    <div className="text-xs text-slate-400 leading-relaxed">
                      Custom client-side tokenization, Kiswahili/Sheng normalization, morphological prefix/suffix stripping, and NER tagging.
                    </div>
                    <div className="border border-white/10 rounded-lg overflow-hidden">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#121B18] border-b border-white/10 text-[11px] text-slate-400">
                            <th className="py-2 px-2.5 font-medium">Token</th>
                            <th className="py-2 px-2.5 font-medium">Stem</th>
                            <th className="py-2 px-2.5 font-medium">Morph / POS</th>
                            <th className="py-2 px-2.5 font-medium">NER Tag</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-mono-tabular">
                          {selectedIncident.nlp.tokens.map((tok) => (
                            <tr
                              key={tok.index}
                              className={tok.isStopWord ? 'opacity-45' : 'bg-[#0E1614]'}
                            >
                              <td className="py-1.5 px-2.5 text-slate-200">{tok.raw}</td>
                              <td className="py-1.5 px-2.5 text-amber-300">{tok.stem}</td>
                              <td className="py-1.5 px-2.5 text-slate-400 text-[11px]">
                                {tok.isStopWord ? 'STOP' : `${tok.pos} · ${tok.morphology}`}
                              </td>
                              <td className="py-1.5 px-2.5 text-[11px]">
                                {tok.entityType ? (
                                  <span className="text-emerald-400 font-semibold">
                                    {tok.entityType}
                                  </span>
                                ) : (
                                  <span className="text-slate-600">—</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {inspectorTab === 'rules' && (
                  <div className="space-y-5">
                    {/* Duplicate Similarity Report */}
                    <div className="p-3.5 bg-[#111A17] border border-white/10 rounded-lg space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-sky-400" />
                          Duplicate-Alert Clustering (Jaccard &amp; TF-IDF Cosine)
                        </h3>
                        <span className="font-mono-tabular text-[11px] text-sky-300">
                          {selectedIncident.nlp.duplicateCheck.isDuplicate ? 'CLUSTERED' : 'UNIQUE'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center font-mono-tabular pt-1">
                        <div className="p-2 bg-[#090E0D] rounded">
                          <div className="text-[10px] text-slate-400">Jaccard</div>
                          <div className="text-sm font-semibold text-slate-100">
                            {selectedIncident.nlp.duplicateCheck.jaccardScore.toFixed(3)}
                          </div>
                        </div>
                        <div className="p-2 bg-[#090E0D] rounded">
                          <div className="text-[10px] text-slate-400">TF-IDF Cosine</div>
                          <div className="text-sm font-semibold text-slate-100">
                            {selectedIncident.nlp.duplicateCheck.cosineScore.toFixed(3)}
                          </div>
                        </div>
                        <div className="p-2 bg-[#090E0D] rounded">
                          <div className="text-[10px] text-slate-400">Combined</div>
                          <div className="text-sm font-semibold text-amber-400">
                            {selectedIncident.nlp.duplicateCheck.combinedScore.toFixed(3)}
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {selectedIncident.nlp.duplicateCheck.reason}
                      </p>
                    </div>

                    {/* Fired Forward-Chaining Rule Chain */}
                    <div className="space-y-2.5">
                      <div className="flex items-baseline justify-between">
                        <h3 className="text-xs font-semibold text-slate-300">
                          Forward-Chaining Fired Rules ({selectedIncident.inference.firedRules.length})
                        </h3>
                        <span className="text-[11px] text-slate-400 font-mono-tabular">
                          MYCIN CF Aggregation
                        </span>
                      </div>

                      {selectedIncident.inference.assertedFacts.length > 0 && (
                        <div className="text-[11px] text-slate-400 font-mono-tabular">
                          Chained Facts: {selectedIncident.inference.assertedFacts.join(' · ')}
                        </div>
                      )}

                      <div className="space-y-2">
                        {selectedIncident.inference.firedRules.map((rule) => (
                          <div
                            key={rule.id}
                            className="p-3 bg-[#111A17] border border-white/10 rounded-lg space-y-1.5"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-100">
                                <span className="font-mono-tabular text-amber-400 mr-1.5">
                                  {rule.id}
                                </span>
                                {rule.name}
                              </span>
                              <span
                                className={`font-mono-tabular text-xs font-semibold shrink-0 ${
                                  rule.ruleCF >= 0 ? 'text-emerald-400' : 'text-sky-400'
                                }`}
                              >
                                {rule.ruleCF >= 0 ? `+${rule.ruleCF.toFixed(2)}` : rule.ruleCF.toFixed(2)}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono-tabular text-slate-400">
                              Pass {rule.pass} · {rule.matchedReasons.join(' ∧ ')}
                            </div>
                            <div className="text-[11px] font-mono-tabular text-slate-300">
                              → {rule.dispatchUnit} (Cumulative CF: {rule.combinedUnitCF >= 0 ? `+${rule.combinedUnitCF.toFixed(2)}` : rule.combinedUnitCF.toFixed(2)})
                            </div>
                            <p className="text-[11px] text-slate-400 leading-relaxed">
                              {rule.rationale}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Conflict Resolution Log */}
                    {selectedIncident.inference.conflictResolutionLog.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-xs font-semibold text-slate-300">
                          Conflict Resolution Log
                        </h3>
                        <div className="space-y-1.5">
                          {selectedIncident.inference.conflictResolutionLog.map((entry, idx) => (
                            <div
                              key={idx}
                              className="p-2.5 bg-[#090E0D] border border-white/10 rounded text-[11px] font-mono-tabular text-slate-400 space-y-1"
                            >
                              <div className="text-slate-200">
                                Pass {entry.pass} Selected: {entry.selectedFirst} ({entry.criterion})
                              </div>
                              <div className="truncate">
                                Agenda: {entry.competingRules.join(' > ')}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      </main>

      <RuleEditorModal
        isOpen={isRuleEditorOpen}
        onClose={() => setIsRuleEditorOpen(false)}
        kb={infRef.current.getKB()}
        lexicon={nlpRef.current.getLexicon()}
        onApplyChanges={handleApplyRuleEditor}
        onResetDefaults={handleResetDefaults}
      />
    </div>
  );
}
