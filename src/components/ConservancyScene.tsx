import { useEffect, useMemo, useRef, useState } from 'react';
import { FENCE_SEGMENTS, OUTPOSTS } from '../engine/NLPEngine.js';
import { getTerrainElevation, registerKWSComponents } from '../aframe/kwsComponents.js';

// Register all A-Frame components synchronously before <a-scene> mounts
registerKWSComponents();

export interface ActiveIncident {
  id: string;
  timestamp: string;
  scout: string;
  rawText: string;
  corroboratedCount: number;
  voiceNote?: {
    url: string;
    durationSec: number;
    mimeType: string;
    language: string;
  };
  nlp: {
    tokens: Array<{
      index: number;
      raw: string;
      lower: string;
      normalized: string;
      stem: string;
      morphology: string;
      isStopWord: boolean;
      pos: string;
      entityType: string | null;
      entityValue: string | null;
    }>;
    contentStems: string[];
    entities: {
      species: string;
      allSpecies: string[];
      herdSize: number;
      herdSource: string;
      sector: {
        id: string;
        label: string;
        corridor: string;
        position: number[];
        fenceId: string;
        outpostId: string;
        isFallback?: boolean;
      };
      corridor: string;
      fenceId: string;
      outpostId: string;
      indicators: {
        humanInjury: boolean;
        humanInjuryMatches: string[];
        animalInjured: boolean;
        animalInjuredMatches: string[];
        fenceBreach: boolean;
        fenceMatches: string[];
        cropRaiding: boolean;
        cropRaidingMatches: string[];
        livestockAttack: boolean;
        livestockAttackMatches: string[];
        poachingOrSnare: boolean;
        poachingMatches: string[];
        vulnerableProximity: boolean;
        vulnerableMatches: string[];
        timeOfDay: string;
        urgencyBoost: boolean;
        urgencyMatches: string[];
      };
    };
    fuzzyThreat: {
      score: number;
      label: string;
      memberships: Record<string, number>;
    };
    duplicateCheck: {
      isDuplicate: boolean;
      matchedAlertId: string | null;
      matchedAlertLabel?: string | null;
      jaccardScore: number;
      cosineScore: number;
      combinedScore: number;
      reason: string;
    };
  };
  inference: {
    workingMemory: Record<string, unknown>;
    assertedFacts: string[];
    firedRules: Array<{
      pass: number;
      id: string;
      name: string;
      category: string;
      matchedReasons: string[];
      asserts: string[];
      dispatchUnit: string;
      priorityLevel: string;
      ruleCF: number;
      effectiveCF: number;
      combinedUnitCF: number;
      tacticalOrder: string;
      rationale: string;
    }>;
    conflictResolutionLog: Array<{
      pass: number;
      competingRules: string[];
      selectedFirst: string;
      criterion: string;
    }>;
    recommendedDispatches: Array<{
      unit: string;
      label: string;
      shortCode: string;
      color: string;
      vehicleType: string;
      combinedCF: number;
      highestPriority: string;
      tacticalOrders: string[];
      supportingRules: string[];
      outpost: {
        id: string;
        name: string;
        corridor: string;
        position: number[];
      };
      targetPosition: number[];
    }>;
    inhibitedUnits: Array<{
      unit: string;
      label: string;
      shortCode: string;
      combinedCF: number;
      supportingRules: string[];
    }>;
    suppressedByDuplicate: boolean;
  };
}

interface ConservancySceneProps {
  incidents: ActiveIncident[];
  selectedIncident: ActiveIncident | null;
  cameraPreset: string;
  show3DXaiHud: boolean;
}

export function ConservancyScene({
  incidents,
  selectedIncident,
  cameraPreset,
  show3DXaiHud,
}: ConservancySceneProps) {
  const [contextLost, setContextLost] = useState(false);
  const sceneRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const sceneEl = sceneRef.current;
    if (!sceneEl) return;

    const attachCanvasListeners = () => {
      const canvas = (sceneEl as HTMLElement & { canvas?: HTMLCanvasElement }).canvas;
      if (!canvas) return;
      const onLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const onRestored = () => {
        setContextLost(false);
      };
      canvas.addEventListener('webglcontextlost', onLost);
      canvas.addEventListener('webglcontextrestored', onRestored);
    };

    if ((sceneEl as HTMLElement & { hasLoaded?: boolean }).hasLoaded) {
      attachCanvasListeners();
    } else {
      sceneEl.addEventListener('loaded', attachCanvasListeners);
    }
    return () => {
      sceneEl.removeEventListener('loaded', attachCanvasListeners);
    };
  }, []);

  const breachedFenceIds = useMemo(() => {
    const set = new Set<string>();
    for (const inc of incidents) {
      if (inc.nlp.entities.indicators.fenceBreach) {
        set.add(inc.nlp.entities.fenceId);
      }
    }
    return set;
  }, [incidents]);

  // Encode JSON payload so colons/semicolons do not split A-Frame's schema string parser
  const encodedXaiPayload = useMemo(() => {
    if (!selectedIncident) return encodeURIComponent(JSON.stringify({}));
    const { nlp, inference } = selectedIncident;
    return encodeURIComponent(
      JSON.stringify({
        species: nlp.entities.species,
        herdSize: nlp.entities.herdSize,
        sector: nlp.entities.sector.label,
        corridor: nlp.entities.corridor,
        threatLabel: nlp.fuzzyThreat.label,
        threatScore: nlp.fuzzyThreat.score,
        isDuplicate: nlp.duplicateCheck.isDuplicate,
        matchedAlertId: nlp.duplicateCheck.matchedAlertId,
        jaccard: nlp.duplicateCheck.jaccardScore,
        cosine: nlp.duplicateCheck.cosineScore,
        tokens: nlp.tokens
          .filter((t) => !t.isStopWord)
          .slice(0, 14)
          .map((t) => ({
            raw: t.raw,
            stem: t.stem,
            entity: t.entityType,
          })),
        firedRules: inference.firedRules.map((r) => ({
          id: r.id,
          pass: r.pass,
          name: r.name,
          cf: r.ruleCF,
          unit: r.dispatchUnit,
        })),
        dispatches: inference.recommendedDispatches.map((d) => ({
          shortCode: d.shortCode,
          priority: d.highestPriority,
          outpost: d.outpost.name,
          cf: d.combinedCF,
        })),
      })
    );
  }, [selectedIncident]);

  const focusX = selectedIncident?.nlp.entities.sector.position[0] ?? 0;
  const focusZ = selectedIncident?.nlp.entities.sector.position[2] ?? 4;

  return (
    <div className="relative w-full h-full min-h-[340px] bg-[#090E0D]">
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#090E0D]/95 text-slate-200 p-6 text-center">
          <div className="max-w-md space-y-2">
            <h2 className="font-display text-lg font-semibold text-amber-400">
              WebGL Graphics Context Paused
            </h2>
            <p className="text-sm text-slate-400">
              The 3D spatial renderer is recovering GPU resources. Your NLP analysis and dispatch rules remain active in the inspector.
            </p>
          </div>
        </div>
      )}

      <a-scene
        ref={sceneRef}
        embedded
        style={{ width: '100%', height: '100%', display: 'block' }}
        vr-mode-ui="enabled: false"
        renderer="antialias: true; colorManagement: true;"
        fog="type: exponential; color: #0A1311; density: 0.0085"
      >
        <a-sky color="#0A1311" />
        <a-light type="ambient" color="#8AA89C" intensity="0.85" />
        <a-light type="directional" color="#FDE68A" intensity="1.05" position="18 28 16" />
        <a-light type="directional" color="#38BDF8" intensity="0.45" position="-20 14 -18" />

        {/* Custom Orbit Camera Rig */}
        <a-entity
          camera="fov: 52; near: 0.5; far: 250"
          look-controls="enabled: false"
          wasd-controls="enabled: false"
          kws-camera-rig={`preset: ${cameraPreset}; focusX: ${focusX}; focusZ: ${focusZ}`}
        />

        {/* 1. Sculpted Kenyan Topographical Corridor Terrain */}
        <a-entity kws-terrain-grid="" position="0 0 0" />

        {/* 2. Electric Fence Perimeters */}
        {FENCE_SEGMENTS.map((fence) => (
          <a-entity
            key={fence.id}
            kws-fence-perimeter={`start: ${fence.start.join(' ')}; end: ${fence.end.join(' ')}; breached: ${breachedFenceIds.has(fence.id)}; label: ${fence.name}`}
          />
        ))}

        {/* 3. KWS Ranger Outposts */}
        {OUTPOSTS.map((post) => {
          const [px, , pz] = post.position;
          const py = getTerrainElevation(px, pz);
          return (
            <a-entity
              key={post.id}
              position={`${px} ${py} ${pz}`}
              kws-outpost={`name: ${post.name}; corridor: ${post.corridor}`}
            />
          );
        })}

        {/* 4. Dynamically Spawned 3D Wildlife Threat Markers */}
        {incidents.map((inc) => {
          const [mx, , mz] = inc.nlp.entities.sector.position;
          const my = getTerrainElevation(mx, mz);
          const primaryCF = inc.inference.recommendedDispatches[0]?.combinedCF ?? 0.55;
          const isSelected = selectedIncident?.id === inc.id;
          return (
            <a-entity
              key={inc.id}
              position={`${mx} ${my} ${mz}`}
              kws-threat-marker={`species: ${inc.nlp.entities.species}; herdSize: ${inc.nlp.entities.herdSize}; threatLevel: ${inc.nlp.fuzzyThreat.label}; threatScore: ${inc.nlp.fuzzyThreat.score}; cf: ${primaryCF}; sectorLabel: ${inc.nlp.entities.sector.label}; corroboratedCount: ${inc.corroboratedCount}; isSelected: ${isSelected}`}
            />
          );
        })}

        {/* 5. Animated Dispatched Patrol Units */}
        {incidents.flatMap((inc) =>
          inc.inference.recommendedDispatches.map((unit, idx) => (
            <a-entity
              key={`${inc.id}-${unit.unit}`}
              kws-patrol-unit={`startPos: ${unit.outpost.position.join(' ')}; targetPos: ${unit.targetPosition.join(' ')}; vehicleType: ${unit.vehicleType}; color: ${unit.color}; unitCode: ${unit.shortCode}; offset: ${idx}`}
            />
          ))
        )}

        {/* 6. Floating 3D Explainable NLP & Reasoning HUD (XAI) */}
        {show3DXaiHud && (
          <a-entity
            position="0 9.6 -20"
            rotation="12 0 0"
            kws-xai-hud={`payload: ${encodedXaiPayload}`}
          />
        )}
      </a-scene>
    </div>
  );
}
