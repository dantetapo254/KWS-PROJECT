/**
 * kwsComponents.js — Custom A-Frame Components for Case Study B8
 * Registers 3D topographical terrain, electric fence perimeters, outposts,
 * wildlife threat beacons, animated patrol dispatches, camera orbit rig, and 3D XAI HUD.
 */

import AFRAME from 'aframe';

const THREE = AFRAME.THREE;

/**
 * Shared terrain elevation function so outposts, fences, vehicles, and markers
 * sit cleanly on the 3D topographical surface.
 */
export function getTerrainElevation(x, z) {
  // Aberdare / Nyeri highland ridge near center-west
  const nyDist = Math.hypot(x - 1, z - 3);
  const aberdares = Math.max(0, 1.55 * Math.exp(-(nyDist * nyDist) / 90));

  // Laikipia northern plateau
  const laikipia = z < -3 ? 0.65 * Math.min(1, (-z - 3) / 14) + 0.18 * Math.sin(x * 0.18) : 0;

  // Tsavo southern plains & Galana River cut
  const riverZ = 13 + Math.sin(x * 0.18) * 2.5;
  const distToRiver = Math.abs(z - riverZ);
  const riverCut = x < 4 ? -0.36 * Math.exp(-(distToRiver * distToRiver) / 3.5) : 0;

  const gentleHills = 0.16 * Math.sin(x * 0.16) * Math.cos(z * 0.16);
  return Math.max(0.08, 0.42 + aberdares + laikipia + riverCut + gentleHills);
}

function createLabelCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function drawRoundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function createRegionSprite(title, subtitle, accentColor) {
  const canvas = createLabelCanvas(420, 88);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(9, 14, 13, 0.78)';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  drawRoundRect(ctx, 4, 4, 412, 80, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 17px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 18, 32);

  ctx.fillStyle = '#F1F5F9';
  ctx.font = 'bold 24px "Outfit", sans-serif';
  ctx.fillText(title, 18, 64);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(6.4, 1.35, 1);
  return sprite;
}

export function registerKWSComponents() {
  // 1. Topographical Kenyan Conservancy Terrain Grid
  if (!AFRAME.components['kws-terrain-grid']) {
    AFRAME.registerComponent('kws-terrain-grid', {
      schema: {},
      init() {
        const size = 60;
        const segments = 76;
        const geo = new THREE.PlaneGeometry(size, size, segments, segments);
        geo.rotateX(-Math.PI / 2);

        const posAttr = geo.attributes.position;
        const colors = [];

        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i);
          const z = posAttr.getZ(i);
          const y = getTerrainElevation(x, z);
          posAttr.setY(i, y);

          const riverZ = 13 + Math.sin(x * 0.18) * 2.5;
          const isRiver = x < 4 && Math.abs(z - riverZ) < 1.2;

          const c = new THREE.Color();
          if (isRiver) {
            c.set('#165B6D'); // Galana / Tsavo river channel
          } else if (y > 1.2) {
            c.set('#224936'); // Aberdare highland forest
          } else if (z < -3) {
            c.set('#34422C'); // Laikipia savannah plateau
          } else {
            c.set('#3A2F23'); // Tsavo red-ochre bushland
          }
          colors.push(c.r, c.g, c.b);
        }

        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geo.computeVertexNormals();

        const mat = new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.85,
          metalness: 0.08,
          flatShading: true,
        });

        const terrainMesh = new THREE.Mesh(geo, mat);
        terrainMesh.receiveShadow = true;
        this.el.setObject3D('terrain', terrainMesh);

        // Tactical topographic wireframe contour overlay
        const wireMat = new THREE.MeshBasicMaterial({
          color: '#527967',
          wireframe: true,
          transparent: true,
          opacity: 0.22,
        });
        const wireMesh = new THREE.Mesh(geo.clone(), wireMat);
        wireMesh.position.y = 0.03;
        this.el.setObject3D('wireframe', wireMesh);

        // Operations map plinth border frame
        const plinth = new THREE.Mesh(
          new THREE.BoxGeometry(60.6, 0.5, 60.6),
          new THREE.MeshStandardMaterial({ color: '#0F1816', roughness: 0.7, metalness: 0.3 })
        );
        plinth.position.y = -0.22;
        this.el.setObject3D('plinth', plinth);

        // Stylized acacia & highland forest clusters
        const treeGroup = new THREE.Group();
        const trunkMat = new THREE.MeshStandardMaterial({ color: '#4A3525', roughness: 0.9 });
        const canopyMat = new THREE.MeshStandardMaterial({ color: '#2B5B3F', roughness: 0.85, flatShading: true });

        for (let i = 0; i < 72; i++) {
          const rx = Math.sin(i * 12.9898) * 43758.5453;
          const rz = Math.sin(i * 78.233) * 19341.123;
          const nx = rx - Math.floor(rx);
          const nz = rz - Math.floor(rz);
          const x = (nx - 0.5) * 52;
          const z = (nz - 0.5) * 52;
          const y = getTerrainElevation(x, z);
          if (y < 0.28) continue;

          const scale = 0.7 + (i % 5) * 0.15;
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.55 * scale, 5), trunkMat);
          trunk.position.set(x, y + 0.25 * scale, z);
          const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.48 * scale, 0.44 * scale, 6), canopyMat);
          canopy.position.set(x, y + 0.64 * scale, z);
          treeGroup.add(trunk, canopy);
        }

        // Corridor geographic region markers
        const tsavoLabel = createRegionSprite('TSAVO CORRIDOR', 'REGION · SOUTH-WEST PLAINS', 'rgba(245, 158, 11, 0.7)');
        tsavoLabel.position.set(-15, getTerrainElevation(-15, 15) + 3.2, 15);

        const laikipiaLabel = createRegionSprite('LAIKIPIA PLATEAU', 'REGION · NORTHERN CONSERVANCY', 'rgba(56, 189, 248, 0.7)');
        laikipiaLabel.position.set(14, getTerrainElevation(14, -14) + 3.2, -14);

        const nyeriLabel = createRegionSprite('NYERI / ABERDARE', 'REGION · HIGHLAND SALIENT', 'rgba(16, 185, 129, 0.7)');
        nyeriLabel.position.set(4, getTerrainElevation(4, 4) + 3.6, 4);

        treeGroup.add(tsavoLabel, laikipiaLabel, nyeriLabel);
        this.el.setObject3D('trees', treeGroup);
      },
    });
  }

  // 2. Electric Fence Perimeter Segment (pulses red/amber on breach)
  if (!AFRAME.components['kws-fence-perimeter']) {
    AFRAME.registerComponent('kws-fence-perimeter', {
      schema: {
        start: { type: 'vec3', default: { x: 0, y: 0, z: 0 } },
        end: { type: 'vec3', default: { x: 10, y: 0, z: 0 } },
        breached: { type: 'boolean', default: false },
        label: { type: 'string', default: 'Fence' },
      },
      init() {
        this.group = new THREE.Group();
        this.buildFence();
        this.el.setObject3D('fence', this.group);
      },
      update(oldData) {
        if (oldData.breached !== undefined && oldData.breached !== this.data.breached) {
          this.updateBreachVisuals();
        }
      },
      buildFence() {
        const { start, end } = this.data;
        const p1 = new THREE.Vector3(start.x, 0, start.z);
        const p2 = new THREE.Vector3(end.x, 0, end.z);
        const dist = p1.distanceTo(p2);
        const steps = Math.max(4, Math.floor(dist / 2.2));

        const postGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.95, 6);
        const postMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', metalness: 0.5, roughness: 0.4 });

        const wirePointsTop = [];
        const wirePointsMid = [];

        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = THREE.MathUtils.lerp(start.x, end.x, t);
          const z = THREE.MathUtils.lerp(start.z, end.z, t);
          const y = getTerrainElevation(x, z);

          const post = new THREE.Mesh(postGeo, postMat);
          post.position.set(x, y + 0.45, z);
          this.group.add(post);

          wirePointsTop.push(new THREE.Vector3(x, y + 0.86, z));
          wirePointsMid.push(new THREE.Vector3(x, y + 0.52, z));
        }

        this.wireMat = new THREE.MeshBasicMaterial({
          color: this.data.breached ? '#EF4444' : '#38BDF8',
          transparent: true,
          opacity: 0.92,
        });

        const curveTop = new THREE.CatmullRomCurve3(wirePointsTop);
        const curveMid = new THREE.CatmullRomCurve3(wirePointsMid);
        this.topWire = new THREE.Mesh(new THREE.TubeGeometry(curveTop, steps * 2, 0.045, 5, false), this.wireMat);
        this.midWire = new THREE.Mesh(new THREE.TubeGeometry(curveMid, steps * 2, 0.032, 5, false), this.wireMat);
        this.group.add(this.topWire, this.midWire);

        const midX = (start.x + end.x) / 2;
        const midZ = (start.z + end.z) / 2;
        const midY = getTerrainElevation(midX, midZ) + 0.95;
        this.breachOrb = new THREE.Mesh(
          new THREE.SphereGeometry(0.38, 10, 10),
          new THREE.MeshBasicMaterial({ color: '#F97316', transparent: true, opacity: 0.9 })
        );
        this.breachOrb.position.set(midX, midY, midZ);
        this.breachOrb.visible = this.data.breached;
        this.group.add(this.breachOrb);
      },
      updateBreachVisuals() {
        if (!this.wireMat || !this.breachOrb) return;
        this.wireMat.color.set(this.data.breached ? '#EF4444' : '#38BDF8');
        this.breachOrb.visible = this.data.breached;
      },
      tick(time) {
        if (this.data.breached && this.breachOrb && this.wireMat) {
          const pulse = 0.7 + 0.45 * Math.sin(time * 0.012);
          this.breachOrb.scale.setScalar(pulse);
          this.wireMat.opacity = 0.5 + 0.5 * Math.abs(Math.sin(time * 0.01));
        } else if (this.wireMat) {
          this.wireMat.opacity = 0.85;
        }
      },
    });
  }

  // 3. KWS Ranger Outpost Station
  if (!AFRAME.components['kws-outpost']) {
    AFRAME.registerComponent('kws-outpost', {
      schema: {
        name: { type: 'string', default: 'Outpost' },
        corridor: { type: 'string', default: 'Tsavo' },
      },
      init() {
        const group = new THREE.Group();

        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(1.15, 1.3, 0.18, 8),
          new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.7, metalness: 0.25 })
        );
        base.position.y = 0.09;
        group.add(base);

        const bunker = new THREE.Mesh(
          new THREE.BoxGeometry(1.0, 0.52, 0.8),
          new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 })
        );
        bunker.position.set(0, 0.4, 0);
        group.add(bunker);

        const mast = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.045, 1.45, 6),
          new THREE.MeshStandardMaterial({ color: '#CBD5E1', metalness: 0.7 })
        );
        mast.position.set(0.32, 0.95, -0.2);
        group.add(mast);

        const tip = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 8, 8),
          new THREE.MeshBasicMaterial({ color: '#10B981' })
        );
        tip.position.set(0.32, 1.72, -0.2);
        group.add(tip);

        const canvas = createLabelCanvas(360, 84);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'rgba(11, 17, 16, 0.92)';
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.75)';
        ctx.lineWidth = 3;
        drawRoundRect(ctx, 6, 6, 348, 72, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#10B981';
        ctx.font = 'bold 17px "JetBrains Mono", monospace';
        ctx.fillText(`OUTPOST · ${this.data.corridor.toUpperCase()}`, 20, 32);

        ctx.fillStyle = '#F1F5F9';
        ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(this.data.name, 20, 60);

        const tex = new THREE.CanvasTexture(canvas);
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
        sprite.scale.set(4.1, 0.96, 1);
        sprite.position.set(0, 2.55, 0);
        group.add(sprite);

        this.el.setObject3D('outpost', group);
      },
    });
  }

  // 4. Dynamic 3D Wildlife Threat Marker
  if (!AFRAME.components['kws-threat-marker']) {
    AFRAME.registerComponent('kws-threat-marker', {
      schema: {
        species: { type: 'string', default: 'elephant' },
        herdSize: { type: 'number', default: 1 },
        threatLevel: { type: 'string', default: 'HIGH' },
        threatScore: { type: 'number', default: 0.7 },
        cf: { type: 'number', default: 0.85 },
        sectorLabel: { type: 'string', default: 'Sector' },
        corroboratedCount: { type: 'number', default: 1 },
        isSelected: { type: 'boolean', default: false },
      },
      init() {
        this.group = new THREE.Group();
        this.buildMarker();
        this.el.setObject3D('marker', this.group);
      },
      update(oldData) {
        if (
          oldData.corroboratedCount !== undefined &&
          (oldData.corroboratedCount !== this.data.corroboratedCount ||
            oldData.isSelected !== this.data.isSelected ||
            oldData.cf !== this.data.cf ||
            oldData.threatLevel !== this.data.threatLevel)
        ) {
          this.group.clear();
          this.buildMarker();
        }
      },
      _colorForThreat(level) {
        switch (level) {
          case 'CRITICAL': return '#EF4444';
          case 'HIGH': return '#F97316';
          case 'MODERATE': return '#F59E0B';
          default: return '#10B981';
        }
      },
      buildMarker() {
        const color = this._colorForThreat(this.data.threatLevel);
        const spireHeight = 1.8 + this.data.threatScore * 2.4;

        this.spire = new THREE.Mesh(
          new THREE.ConeGeometry(0.46, spireHeight, 6),
          new THREE.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: this.data.isSelected ? 0.9 : 0.5,
            roughness: 0.3,
            transparent: true,
            opacity: 0.92,
          })
        );
        this.spire.position.y = spireHeight / 2 + 0.18;
        this.spire.rotation.x = Math.PI;
        this.group.add(this.spire);

        this.ring = new THREE.Mesh(
          new THREE.RingGeometry(0.7, 1.02, 28),
          new THREE.MeshBasicMaterial({
            color,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.88,
          })
        );
        this.ring.rotation.x = -Math.PI / 2;
        this.ring.position.y = 0.16;
        this.group.add(this.ring);

        this.herdOrbit = new THREE.Group();
        this.herdOrbit.position.y = spireHeight * 0.65;
        const pipCount = Math.min(8, Math.max(1, this.data.herdSize));
        const pipGeo = new THREE.SphereGeometry(0.14, 8, 8);
        const pipMat = new THREE.MeshBasicMaterial({ color: '#FDE68A' });
        for (let i = 0; i < pipCount; i++) {
          const angle = (i / pipCount) * Math.PI * 2;
          const pip = new THREE.Mesh(pipGeo, pipMat);
          pip.position.set(Math.cos(angle) * 1.0, 0, Math.sin(angle) * 1.0);
          this.herdOrbit.add(pip);
        }
        this.group.add(this.herdOrbit);

        const canvas = createLabelCanvas(420, 118);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = this.data.isSelected ? 'rgba(15, 23, 21, 0.96)' : 'rgba(11, 17, 16, 0.88)';
        ctx.strokeStyle = color;
        ctx.lineWidth = this.data.isSelected ? 5 : 3;
        drawRoundRect(ctx, 6, 6, 408, 106, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.font = 'bold 20px "JetBrains Mono", monospace';
        const dupTag = this.data.corroboratedCount > 1 ? ` · ×${this.data.corroboratedCount} REPORTS` : '';
        ctx.fillText(`${this.data.threatLevel} (${this.data.threatScore.toFixed(2)})${dupTag}`, 22, 36);

        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 24px "Outfit", sans-serif';
        const sp = this.data.species.toUpperCase();
        ctx.fillText(`${sp} (×${this.data.herdSize}) · ${this.data.sectorLabel}`, 22, 70);

        ctx.fillStyle = '#94A3B8';
        ctx.font = '500 18px "JetBrains Mono", monospace';
        ctx.fillText(`CF ${this.data.cf >= 0 ? '+' : ''}${this.data.cf.toFixed(2)}`, 22, 98);

        const tex = new THREE.CanvasTexture(canvas);
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
        sprite.scale.set(5.2, 1.46, 1);
        sprite.position.set(0, spireHeight + 1.25, 0);
        this.group.add(sprite);
      },
      tick(time) {
        if (this.ring) {
          const cycle = (time * 0.0014) % 1;
          const s = 0.85 + cycle * 2.2;
          this.ring.scale.set(s, s, 1);
          this.ring.material.opacity = (1 - cycle) * 0.85;
        }
        if (this.herdOrbit) {
          this.herdOrbit.rotation.y = time * 0.0018;
        }
      },
    });
  }

  // 5. Animated Patrol Unit Dispatch
  if (!AFRAME.components['kws-patrol-unit']) {
    AFRAME.registerComponent('kws-patrol-unit', {
      schema: {
        startPos: { type: 'vec3', default: { x: 0, y: 0, z: 0 } },
        targetPos: { type: 'vec3', default: { x: 10, y: 0, z: 10 } },
        vehicleType: { type: 'string', default: 'cruiser' },
        color: { type: 'string', default: '#F59E0B' },
        unitCode: { type: 'string', default: 'RANGER' },
        offset: { type: 'number', default: 0 },
      },
      init() {
        this.progress = 0;
        this.unitGroup = new THREE.Group();
        this.buildVehicle();
        this.buildPathLine();
        this.el.setObject3D('unit', this.unitGroup);
      },
      buildPathLine() {
        const { startPos, targetPos, vehicleType, color } = this.data;
        const pts = [];
        const segments = 24;
        for (let i = 0; i <= segments; i++) {
          const t = i / segments;
          const x = THREE.MathUtils.lerp(startPos.x, targetPos.x, t);
          const z = THREE.MathUtils.lerp(startPos.z, targetPos.z, t);
          const groundY = getTerrainElevation(x, z);
          const y =
            vehicleType === 'helicopter'
              ? groundY + 0.6 + Math.sin(t * Math.PI) * 5.2
              : groundY + 0.25;
          pts.push(new THREE.Vector3(x, y, z));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const geo = new THREE.TubeGeometry(curve, 32, 0.06, 5, false);
        const mat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.72,
        });
        this.el.setObject3D('path', new THREE.Mesh(geo, mat));
      },
      buildVehicle() {
        const { vehicleType, color, unitCode } = this.data;
        this.craft = new THREE.Group();

        if (vehicleType === 'helicopter') {
          const body = new THREE.Mesh(
            new THREE.SphereGeometry(0.48, 10, 8),
            new THREE.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.35 })
          );
          body.scale.set(1.0, 0.75, 1.6);
          this.craft.add(body);

          const tail = new THREE.Mesh(
            new THREE.BoxGeometry(0.12, 0.14, 1.1),
            new THREE.MeshStandardMaterial({ color: '#E2E8F0' })
          );
          tail.position.set(0, 0.08, -0.85);
          this.craft.add(tail);

          this.rotor = new THREE.Mesh(
            new THREE.BoxGeometry(2.4, 0.05, 0.16),
            new THREE.MeshBasicMaterial({ color: '#F8FAFC' })
          );
          this.rotor.position.y = 0.44;
          this.craft.add(this.rotor);
        } else {
          const chassis = new THREE.Mesh(
            new THREE.BoxGeometry(0.66, 0.38, 1.1),
            new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.25 })
          );
          chassis.position.y = 0.24;
          this.craft.add(chassis);

          const cab = new THREE.Mesh(
            new THREE.BoxGeometry(0.56, 0.26, 0.56),
            new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.4 })
          );
          cab.position.set(0, 0.5, 0.08);
          this.craft.add(cab);

          this.beacon = new THREE.Mesh(
            new THREE.SphereGeometry(0.12, 8, 8),
            new THREE.MeshBasicMaterial({ color: '#FFFFFF' })
          );
          this.beacon.position.set(0, 0.7, 0.08);
          this.craft.add(this.beacon);
        }

        const canvas = createLabelCanvas(220, 56);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'rgba(11, 17, 16, 0.92)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        drawRoundRect(ctx, 4, 4, 212, 48, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 22px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(unitCode, 110, 35);

        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthTest: false })
        );
        sprite.scale.set(2.5, 0.65, 1);
        sprite.position.set(0, 1.25, 0);
        this.craft.add(sprite);

        this.unitGroup.add(this.craft);
      },
      tick(time, delta) {
        const dt = Math.min(delta, 50) / 1000;
        this.progress = Math.min(1, this.progress + dt * 0.17);

        const { startPos, targetPos, vehicleType, offset } = this.data;
        const spreadAngle = offset * 1.6;
        const arrivalRadius = vehicleType === 'helicopter' ? 1.8 : 1.3;

        let x, z, y;
        if (this.progress < 1) {
          x = THREE.MathUtils.lerp(startPos.x, targetPos.x + Math.cos(spreadAngle) * arrivalRadius, this.progress);
          z = THREE.MathUtils.lerp(startPos.z, targetPos.z + Math.sin(spreadAngle) * arrivalRadius, this.progress);
          const groundY = getTerrainElevation(x, z);
          y =
            vehicleType === 'helicopter'
              ? groundY + 0.8 + Math.sin(this.progress * Math.PI) * 5.2
              : groundY + 0.1;

          const dx = targetPos.x - startPos.x;
          const dz = targetPos.z - startPos.z;
          this.craft.rotation.y = Math.atan2(dx, dz);
        } else {
          const orbitT = time * 0.0008 + spreadAngle;
          const r = vehicleType === 'helicopter' ? 2.4 : 1.5;
          x = targetPos.x + Math.cos(orbitT) * r;
          z = targetPos.z + Math.sin(orbitT) * r;
          const groundY = getTerrainElevation(x, z);
          y = vehicleType === 'helicopter' ? groundY + 4.0 : groundY + 0.1;
          this.craft.rotation.y = -orbitT;
        }

        this.craft.position.set(x, y, z);

        if (this.rotor) {
          this.rotor.rotation.y += dt * 28;
        }
        if (this.beacon) {
          this.beacon.visible = Math.floor(time / 180) % 2 === 0;
        }
      },
    });
  }

  // 6. Floating 3D Diegetic XAI HUD Panel inside A-Frame
  if (!AFRAME.components['kws-xai-hud']) {
    AFRAME.registerComponent('kws-xai-hud', {
      schema: {
        payload: { type: 'string', default: '' },
      },
      init() {
        this.canvas = createLabelCanvas(1152, 620);
        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.minFilter = THREE.LinearFilter;

        const geo = new THREE.PlaneGeometry(18.5, 9.95);
        const mat = new THREE.MeshBasicMaterial({
          map: this.texture,
          transparent: true,
          side: THREE.DoubleSide,
        });
        this.board = new THREE.Mesh(geo, mat);

        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(18.9, 10.35, 0.2),
          new THREE.MeshStandardMaterial({ color: '#0F1715', metalness: 0.6, roughness: 0.3 })
        );
        frame.position.z = -0.12;

        // Support pylons anchoring the 3D XAI board to the northern terrain ridge
        const pylonMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 });
        const pylonL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 9.5, 8), pylonMat);
        pylonL.position.set(-7.5, -5.2, -0.15);
        const pylonR = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 9.5, 8), pylonMat);
        pylonR.position.set(7.5, -5.2, -0.15);

        const group = new THREE.Group();
        group.add(frame, this.board, pylonL, pylonR);
        this.el.setObject3D('xai-hud', group);
        this.renderHUD();
      },
      update() {
        if (this.canvas) this.renderHUD();
      },
      renderHUD() {
        let data = null;
        try {
          const decoded = this.data.payload ? decodeURIComponent(this.data.payload) : '{}';
          data = JSON.parse(decoded);
        } catch {
          data = null;
        }
        const ctx = this.canvas.getContext('2d');
        const W = this.canvas.width;
        const H = this.canvas.height;

        ctx.fillStyle = '#0B1210';
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, W - 8, H - 8);

        ctx.fillStyle = '#121D1A';
        ctx.fillRect(8, 8, W - 16, 68);
        ctx.fillStyle = '#F59E0B';
        ctx.font = 'bold 24px "JetBrains Mono", monospace';
        ctx.fillText('EXPLAINABLE NLP & INFERENCE HUD (3D DIEGETIC TRACE)', 28, 48);

        if (!data || !data.sector) {
          ctx.fillStyle = '#94A3B8';
          ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
          ctx.fillText('Awaiting scout SMS report... Submit or select an alert to inspect live NLP & rule execution.', 36, 160);
          this.texture.needsUpdate = true;
          return;
        }

        ctx.fillStyle = '#CBD5E1';
        ctx.font = 'bold 20px "JetBrains Mono", monospace';
        ctx.fillText('1. WILDLIFE & CORRIDOR NER', 28, 112);

        const nerBoxes = [
          { k: 'SPECIES', v: `${(data.species || 'unknown').toUpperCase()} (×${data.herdSize || 1})`, c: '#F59E0B' },
          { k: 'SECTOR', v: `${data.sector} · ${data.corridor}`, c: '#10B981' },
          { k: 'FUZZY THREAT', v: `${data.threatLabel} (${Number(data.threatScore || 0).toFixed(2)})`, c: data.threatLabel === 'CRITICAL' ? '#EF4444' : '#F97316' },
          { k: 'SIMILARITY', v: data.isDuplicate ? `DUP J:${data.jaccard} C:${data.cosine}` : `UNIQUE J:${data.jaccard} C:${data.cosine}`, c: data.isDuplicate ? '#38BDF8' : '#94A3B8' },
        ];

        nerBoxes.forEach((box, idx) => {
          const bx = 28 + idx * 276;
          ctx.fillStyle = '#14201D';
          ctx.fillRect(bx, 126, 262, 74);
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.lineWidth = 2;
          ctx.strokeRect(bx, 126, 262, 74);

          ctx.fillStyle = '#94A3B8';
          ctx.font = '600 15px "JetBrains Mono", monospace';
          ctx.fillText(box.k, bx + 14, 150);

          ctx.fillStyle = box.c;
          ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(box.v.slice(0, 22), bx + 14, 182);
        });

        ctx.fillStyle = '#CBD5E1';
        ctx.font = 'bold 20px "JetBrains Mono", monospace';
        ctx.fillText('2. TOKENIZATION & STEMMING TAGS', 28, 236);

        let tx = 28;
        let ty = 254;
        const tokens = (data.tokens || []).slice(0, 14);
        for (const t of tokens) {
          const label = t.entity ? `${t.raw} [${t.entity}]` : `${t.raw}->${t.stem}`;
          ctx.font = '500 16px "JetBrains Mono", monospace';
          const tw = Math.min(240, ctx.measureText(label).width + 20);
          if (tx + tw > W - 28) {
            tx = 28;
            ty += 38;
            if (ty > 310) break;
          }
          ctx.fillStyle = t.entity ? '#1E3A2F' : '#16201E';
          ctx.fillRect(tx, ty, tw, 30);
          ctx.strokeStyle = t.entity ? '#10B981' : 'rgba(255,255,255,0.14)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(tx, ty, tw, 30);
          ctx.fillStyle = t.entity ? '#6EE7B7' : '#CBD5E1';
          ctx.fillText(label.slice(0, 24), tx + 10, ty + 21);
          tx += tw + 10;
        }

        ctx.fillStyle = '#CBD5E1';
        ctx.font = 'bold 20px "JetBrains Mono", monospace';
        ctx.fillText('3. FORWARD-CHAINING RULE TRACE & DISPATCHES', 28, 365);

        const rules = (data.firedRules || []).slice(0, 5);
        rules.forEach((r, idx) => {
          const ry = 382 + idx * 42;
          ctx.fillStyle = '#121B19';
          ctx.fillRect(28, ry, 690, 36);
          ctx.fillStyle = r.cf >= 0 ? '#F59E0B' : '#38BDF8';
          ctx.font = 'bold 16px "JetBrains Mono", monospace';
          ctx.fillText(`${r.id} (P${r.pass})`, 40, ry + 24);

          ctx.fillStyle = '#E2E8F0';
          ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(r.name.slice(0, 38), 145, ry + 24);

          ctx.fillStyle = r.cf >= 0 ? '#6EE7B7' : '#93C5FD';
          ctx.font = '600 16px "JetBrains Mono", monospace';
          ctx.fillText(`CF:${r.cf >= 0 ? '+' : ''}${r.cf} -> ${r.unit}`, 495, ry + 24);
        });

        ctx.fillStyle = '#14201D';
        ctx.fillRect(740, 382, 384, 210);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.strokeRect(740, 382, 384, 210);

        ctx.fillStyle = '#F59E0B';
        ctx.font = 'bold 18px "JetBrains Mono", monospace';
        ctx.fillText(data.isDuplicate ? 'DISPATCH SUPPRESSED (DUPLICATE)' : 'ACTIVE PATROL DISPATCHES', 758, 414);

        const dispatches = data.dispatches || [];
        if (dispatches.length === 0) {
          ctx.fillStyle = '#94A3B8';
          ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
          ctx.fillText('Redundant dispatch prevented.', 758, 456);
          ctx.fillText(`Corroborated ${data.matchedAlertId || 'cluster'}.`, 758, 486);
        } else {
          dispatches.slice(0, 3).forEach((d, idx) => {
            const dy = 448 + idx * 48;
            ctx.fillStyle = '#F8FAFC';
            ctx.font = 'bold 19px "Plus Jakarta Sans", sans-serif';
            ctx.fillText(`${d.shortCode} (${d.priority})`, 758, dy);
            ctx.fillStyle = '#94A3B8';
            ctx.font = '500 15px "JetBrains Mono", monospace';
            ctx.fillText(`From ${d.outpost} · CF +${d.cf.toFixed(2)}`, 758, dy + 22);
          });
        }

        this.texture.needsUpdate = true;
      },
    });
  }

  // 7. Interactive Camera Orbit & Preset Rig (camera-correct Matrix4.lookAt orientation)
  if (!AFRAME.components['kws-camera-rig']) {
    AFRAME.registerComponent('kws-camera-rig', {
      schema: {
        preset: { type: 'string', default: 'overview' },
        focusX: { type: 'number', default: 0 },
        focusZ: { type: 'number', default: 4 },
      },
      init() {
        this.target = new THREE.Vector3(0, 0.5, 3);
        this.desiredTarget = new THREE.Vector3(0, 0.5, 3);
        this.spherical = new THREE.Spherical(36, 0.92, 0.14);
        this.desiredSpherical = new THREE.Spherical(36, 0.92, 0.14);
        this._up = new THREE.Vector3(0, 1, 0);
        this._lookMat = new THREE.Matrix4();
        this.isDragging = false;
        this.lastPointer = { x: 0, y: 0 };

        this._onPointerDown = (e) => {
          if (e.target.tagName !== 'CANVAS') return;
          this.isDragging = true;
          this.lastPointer = { x: e.clientX, y: e.clientY };
        };
        this._onPointerMove = (e) => {
          if (!this.isDragging) return;
          const dx = e.clientX - this.lastPointer.x;
          const dy = e.clientY - this.lastPointer.y;
          this.lastPointer = { x: e.clientX, y: e.clientY };
          this.desiredSpherical.theta -= dx * 0.006;
          this.desiredSpherical.phi = THREE.MathUtils.clamp(this.desiredSpherical.phi - dy * 0.005, 0.35, 1.42);
        };
        this._onPointerUp = () => {
          this.isDragging = false;
        };
        this._onWheel = (e) => {
          if (e.target.tagName !== 'CANVAS') return;
          e.preventDefault();
          this.desiredSpherical.radius = THREE.MathUtils.clamp(
            this.desiredSpherical.radius + e.deltaY * 0.025,
            10,
            62
          );
        };

        window.addEventListener('pointerdown', this._onPointerDown);
        window.addEventListener('pointermove', this._onPointerMove);
        window.addEventListener('pointerup', this._onPointerUp);
        window.addEventListener('wheel', this._onWheel, { passive: false });

        // Snap immediately on first frame so the scene is visible at t=0
        this.applyCameraPose();
      },
      remove() {
        window.removeEventListener('pointerdown', this._onPointerDown);
        window.removeEventListener('pointermove', this._onPointerMove);
        window.removeEventListener('pointerup', this._onPointerUp);
        window.removeEventListener('wheel', this._onWheel);
      },
      update(oldData) {
        if (
          oldData.preset === this.data.preset &&
          oldData.focusX === this.data.focusX &&
          oldData.focusZ === this.data.focusZ
        ) {
          return;
        }
        switch (this.data.preset) {
          case 'tsavo':
            this.desiredTarget.set(-12, 0.5, 14);
            this.desiredSpherical.set(22, 0.95, 0.25);
            break;
          case 'laikipia':
            this.desiredTarget.set(13, 0.7, -13);
            this.desiredSpherical.set(22, 0.92, -0.35);
            break;
          case 'nyeri':
            this.desiredTarget.set(5, 0.9, 6);
            this.desiredSpherical.set(20, 0.9, 0.1);
            break;
          case 'xai':
            this.desiredTarget.set(0, 9.2, -20);
            this.desiredSpherical.set(18, 1.48, 0.0);
            break;
          case 'incident':
            this.desiredTarget.set(this.data.focusX, 0.8, this.data.focusZ);
            this.desiredSpherical.set(18, 0.92, 0.25);
            break;
          default:
            this.desiredTarget.set(0, 0.5, 3);
            this.desiredSpherical.set(36, 0.92, 0.14);
            break;
        }
      },
      applyCameraPose() {
        const offset = new THREE.Vector3().setFromSpherical(this.spherical);
        const camPos = this.target.clone().add(offset);
        this.el.object3D.position.copy(camPos);
        // Matrix4.lookAt(eye, target, up) orients -Z toward target (required for A-Frame camera Group!)
        this._lookMat.lookAt(camPos, this.target, this._up);
        this.el.object3D.quaternion.setFromRotationMatrix(this._lookMat);
      },
      tick() {
        this.target.lerp(this.desiredTarget, 0.08);
        this.spherical.radius = THREE.MathUtils.lerp(this.spherical.radius, this.desiredSpherical.radius, 0.08);
        this.spherical.phi = THREE.MathUtils.lerp(this.spherical.phi, this.desiredSpherical.phi, 0.08);
        this.spherical.theta = THREE.MathUtils.lerp(this.spherical.theta, this.desiredSpherical.theta, 0.08);
        this.applyCameraPose();
      },
    });
  }
}
