import { useEffect, useMemo, useRef, useState } from 'react';
import { FENCE_SEGMENTS, OUTPOSTS } from '../engine/NLPEngine.js';
import { registerKWSComponents } from '../aframe/kwsComponents.js';

export interface ActiveIncident {
  id: string;
  timestamp: string;
  scout: string;
  rawText: string;
  corroboratedCount: number;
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
  const [registered, setRegistered] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const sceneRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    registerKWSComponents();
    setRegistered(true);
  }, []);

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

    sceneEl.addEventListener('loaded', attachCanvasListeners);
    return () => {
      sceneEl.removeEventListener('loaded', attachCanvasListeners);
    };
  }, [registered]);

  // Determine which fence segments currently have an active fence breach
  const breachedFenceIds = useMemo(() => {
    const set = new Set<string>();
    for (const inc of incidents) {
      if (inc.nlp.entities.indicators.fenceBreach) {
        set.add(inc.nlp.entities.fenceId);
      }
    }
    return set;
  }, [incidents]);

  // Serialize XAI HUD payload for the floating 3D A-Frame HUD
  const xaiHudPayload = useMemo(() => {
    if (!selectedIncident) return JSON.stringify({});
    const { nlp, inference } = selectedIncident;
    return JSON.stringify({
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
    });
  }, [selectedIncident]);

  const focusX = selectedIncident?.nlp.entities.sector.position[0] ?? 0;
  const focusZ = selectedIncident?.nlp.entities.sector.position[2] ?? 4;

  if (!registered) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#090E0D] text-slate-400 text-sm">
        Initializing 3D Conservancy Operations Map...
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#090E0D]">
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
        vr-mode-ui="enabled: false"
        renderer="antialias: true; colorManagement: true;"
        fog="type: exponential; color: #09100E; density: 0.012"
      >
        {/* Dusk Savannah Sky & Studio Three-Point Lighting */}
        <a-sky color="#09100E" />
        <a-light type="ambient" color="#6B8A7E" intensity="0.72" />
        <a-light type="directional" color="#FCD34D" intensity="0.95" position="18 28 16" />
        <a-light type="directional" color="#38BDF8" intensity="0.4" position="-20 14 -18" />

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
        {OUTPOSTS.map((post) => (
          <a-entity
            key={post.id}
            position={post.position.join(' ')}
            kws-outpost={`name: ${post.name}; corridor: ${post.corridor}`}
          />
        ))}

        {/* 4. Dynamically Spawned 3D Wildlife Threat Markers */}
        {incidents.map((inc) => {
          const pos = inc.nlp.entities.sector.position;
          const primaryCF = inc.inference.recommendedDispatches[0]?.combinedCF ?? 0.55;
          const isSelected = selectedIncident?.id === inc.id;
          return (
            <a-entity
              key={inc.id}
              position={pos.join(' ')}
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
            position="0 9.6 -19"
            rotation="10 0 0"
            kws-xai-hud={`payload: ${xaiHudPayload}`}
          />
        )}
      </a-scene>
    </div>
  );
}
