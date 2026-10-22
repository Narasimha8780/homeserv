import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, House, Sofa, Zap, Droplets, Snowflake, Paintbrush } from 'lucide-react';
import { serviceToneStyle } from '../../utils/serviceTones';

// Floating labels anchored to features of the model. They are real buttons, so the
// services stay reachable by keyboard and touch without hitting the canvas.
const HOTSPOTS = [
  { service: 'interior', label: 'Interior', icon: Sofa, at: [-2.3, 1.55, -1.3] },
  { service: 'electrician', label: 'Electrician', icon: Zap, at: [0.5, 2.6, -0.4] },
  { service: 'plumber', label: 'Plumber', icon: Droplets, at: [1.5, 1.95, -2.36] },
  { service: 'ac-repair', label: 'Appliances', icon: Snowflake, at: [3.18, 1.95, -0.3] },
  { service: 'painter', label: 'Painter', icon: Paintbrush, at: [-3.9, 3.35, 0.9] },
] as const;

export function InteractiveHome({ onExplore }: { onExplore: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLButtonElement | null)[]>([]);
  const actions = useRef<{ rotate: (direction: number) => void; reset: () => void } | null>(null);
  const explore = useRef(onExplore);
  const [touchDevice] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  useEffect(() => { explore.current = onExplore; }, [onExplore]);

  useEffect(() => {
    let stopped = false;
    let release: (() => void) | undefined;
    async function init() {
      try {
        const THREE = await import('three');
        const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
        if (stopped || !host.current) return;
        const element = host.current;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.setAttribute('aria-hidden', 'true');
        element.appendChild(renderer.domElement);
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 70);
        const home = { position: new THREE.Vector3(10.8, 8.6, 12.8), target: new THREE.Vector3(0, 0.65, 0) };
        camera.position.copy(home.position);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.target.copy(home.target);
        controls.enableZoom = false;
        controls.enablePan = false;
        controls.enableDamping = true;
        // Keep vertical page scrolling usable on phones; the arrow controls also
        // offer rotation without a pointer gesture.
        controls.touches.ONE = null;
        renderer.domElement.style.touchAction = 'pan-y';
        controls.dampingFactor = 0.09;
        controls.minPolarAngle = 0.35;
        controls.maxPolarAngle = 1.32;
        controls.autoRotate = !reducedMotion;
        controls.autoRotateSpeed = 0.6;
        controls.update();
        // Pause the idle spin while someone is exploring, then resume.
        let resume = 0;
        const holdSpin = () => { controls.autoRotate = false; window.clearTimeout(resume); };
        const releaseSpin = () => { if (!reducedMotion) resume = window.setTimeout(() => { controls.autoRotate = true; }, 5000); };
        controls.addEventListener('start', holdSpin);
        controls.addEventListener('end', releaseSpin);

        scene.add(new THREE.HemisphereLight(0xffffff, 0x6d5df5, 1.7));
        const sun = new THREE.DirectionalLight(0xfff1dc, 2.9);
        sun.position.set(4, 9, 6);
        sun.castShadow = true;
        sun.shadow.mapSize.set(1024, 1024);
        Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.1, far: 30 });
        sun.shadow.normalBias = 0.03;
        scene.add(sun);
        const rim = new THREE.DirectionalLight(0xff7ab8, 1.4);
        rim.position.set(-7, 4, -6);
        scene.add(rim);
        const fill = new THREE.DirectionalLight(0x7dd3fc, 0.8);
        fill.position.set(-6, 3, 7);
        scene.add(fill);

        const house = new THREE.Group();
        scene.add(house);
        const materials = new Map<string, import('three').MeshStandardMaterial>();
        const material = (color: string, emissive?: string) => {
          const key = color + (emissive || '');
          if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...(emissive ? { emissive, emissiveIntensity: 0.9 } : {}) }));
          return materials.get(key)!;
        };
        // Glowing podium the house sits on; the shadow catcher rests on top of it.
        const podium = new THREE.Mesh(new THREE.CylinderGeometry(5.7, 6.0, 0.34, 64), material('#4338ca', '#312e81'));
        podium.position.y = -0.69;
        podium.receiveShadow = true;
        scene.add(podium);
        const halo = new THREE.Mesh(new THREE.TorusGeometry(5.85, 0.05, 8, 96), material('#c4b5fd', '#a78bfa'));
        halo.rotation.x = Math.PI / 2;
        halo.position.y = -0.52;
        scene.add(halo);
        const shadowMaterial = new THREE.ShadowMaterial({ opacity: 0.32 });
        const ground = new THREE.Mesh(new THREE.CircleGeometry(5.7, 64), shadowMaterial);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.51;
        ground.receiveShadow = true;
        scene.add(ground);

        const pickable: import('three').Mesh[] = [];
        const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, service?: string) => {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material(color));
          mesh.position.set(x, y, z);
          house.add(mesh);
          if (service) { mesh.userData.service = service; pickable.push(mesh); }
          return mesh;
        };
        const cylinder = (top: number, bottom: number, height: number, x: number, y: number, z: number, color: string, emissive?: string) => {
          const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 24), material(color, emissive));
          mesh.position.set(x, y, z);
          house.add(mesh);
          return mesh;
        };
        // A small, self-contained architectural model. No external model downloads.
        box(8, 0.28, 6, 0, -0.16, 0, '#e0e7ff');
        box(7.6, 0.07, 5.6, 0, 0.02, 0, '#f3d3a8');
        for (let i = 0; i < 11; i++) box(0.015, 0.006, 5.6, -3.4 + i * 0.67, 0.062, 0, '#e2b682');
        box(7.8, 2.9, 0.18, 0, 1.45, -2.8, '#fff4e4');
        box(0.18, 2.9, 5.6, -3.9, 1.45, 0, '#ff9f8f', 'painter');
        // Open gable: the interior stays visible while the silhouette reads as a home.
        const triangle = new THREE.Shape();
        triangle.moveTo(-4, 2.9); triangle.lineTo(0, 4.7); triangle.lineTo(4, 2.9); triangle.closePath();
        const gable = new THREE.Mesh(new THREE.ShapeGeometry(triangle), material('#ffe2c2'));
        gable.position.z = -2.82;
        house.add(gable);
        const beam = (x: number, angle: number) => {
          const roof = box(4.48, 0.22, 0.4, x, 3.8, -2.8, '#1e3a8a');
          roof.rotation.z = angle;
        };
        beam(-2, Math.atan(1.8 / 4)); beam(2, -Math.atan(1.8 / 4));
        box(0.52, 1.08, 0.52, 2.7, 3.6, -2.8, '#f97316');
        // Window and architectural frame.
        box(2, 1.6, 0.06, -2.3, 1.8, -2.66, '#7dd3fc');
        for (const x of [-3.35, -2.3, -1.25]) box(0.07, 1.75, 0.12, x, 1.8, -2.6, '#ffffff');
        for (const y of [0.95, 1.8, 2.65]) box(2.17, 0.07, 0.12, -2.3, y, -2.6, '#ffffff');
        // Living room, mapped to Interior.
        box(3.45, 0.04, 2.65, -1.25, 0.08, 0.6, '#14b8a6');
        box(3.0, 0.45, 1.1, -1.5, 0.5, -1.4, '#2563eb', 'interior');
        box(3.0, 0.85, 0.28, -1.5, 0.8, -1.95, '#3b82f6', 'interior');
        for (const x of [-3.04, 0.04]) box(0.28, 0.62, 1.22, x, 0.68, -1.4, '#3b82f6', 'interior');
        for (const x of [-2.45, -1.5, -0.55]) box(0.88, 0.15, 0.9, x, 0.78, -1.32, '#dbeafe', 'interior');
        box(0.57, 0.54, 0.18, -2.4, 1.04, -1.7, '#f472b6', 'interior').rotation.z = -0.13;
        box(0.57, 0.54, 0.18, -0.65, 1.04, -1.7, '#facc15', 'interior').rotation.z = 0.15;
        cylinder(0.85, 0.85, 0.12, -1.15, 0.57, 0.55, '#9a5b2a');
        cylinder(0.27, 0.38, 0.46, -1.15, 0.29, 0.55, '#b9773f');
        cylinder(0.14, 0.11, 0.25, -1.27, 0.75, 0.5, '#ffffff');
        box(0.4, 0.035, 0.3, -0.91, 0.66, 0.72, '#7c3aed');
        // Kitchen, mapped to appliance service and plumbing.
        box(2.5, 0.95, 0.9, 2.1, 0.54, -2.12, '#10b981', 'ac-repair');
        box(2.65, 0.1, 1.0, 2.1, 1.08, -2.12, '#f8fafc', 'plumber');
        for (const x of [1.3, 2.12, 2.95]) {
          box(0.012, 0.8, 0.03, x - 0.4, 0.55, -1.65, '#047857');
          box(0.07, 0.19, 0.04, x + 0.22, 0.64, -1.63, '#fef3c7');
        }
        box(0.67, 0.018, 0.48, 1.5, 1.145, -2.1, '#64748b', 'plumber');
        cylinder(0.035, 0.035, 0.46, 1.5, 1.36, -2.36, '#cbd5e1');
        box(0.28, 0.06, 0.06, 1.62, 1.58, -2.36, '#cbd5e1', 'plumber');
        box(0.7, 1.58, 0.75, 3.18, 0.87, -0.3, '#f43f5e', 'ac-repair');
        box(0.04, 0.45, 0.04, 2.99, 1.12, 0.1, '#ffffff', 'ac-repair');
        box(0.66, 0.025, 0.03, 3.18, 0.8, 0.1, '#be123c', 'ac-repair');
        // Floor lamp and artwork.
        cylinder(0.35, 0.35, 0.05, 0.5, 0.1, -0.4, '#1e293b');
        cylinder(0.035, 0.035, 1.9, 0.5, 1.05, -0.4, '#1e293b');
        const lamp = cylinder(0.3, 0.48, 0.42, 0.5, 2.02, -0.4, '#fde047', '#f59e0b');
        lamp.userData.service = 'electrician'; pickable.push(lamp);
        const bulb = new THREE.PointLight(0xffc56b, 6, 4.5, 2);
        bulb.position.set(0.5, 1.75, -0.4);
        house.add(bulb);
        box(1.0, 1.15, 0.08, 0.1, 2.0, -2.65, '#b45309');
        box(0.88, 1.03, 0.02, 0.1, 2.0, -2.59, '#fef9c3');
        box(0.34, 0.62, 0.02, 0.07, 1.96, -2.57, '#8b5cf6');
        // Leaf clusters, terracotta planter, and front steps.
        cylinder(0.32, 0.23, 0.55, -3.18, 0.37, 1.9, '#ea580c');
        for (let i = 0; i < 8; i++) {
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), material(i % 2 ? '#4ade80' : '#16a34a'));
          const angle = i * 2.4;
          leaf.position.set(-3.18 + Math.cos(angle) * 0.23, 0.88 + i * 0.075, 1.9 + Math.sin(angle) * 0.23);
          leaf.scale.set(0.65, 1.7, 0.4);
          leaf.rotation.z = Math.cos(angle) * 0.6;
          house.add(leaf);
        }
        box(2.6, 0.18, 0.45, 0, -0.31, 3.1, '#c7d2fe');
        box(2.8, 0.12, 0.4, 0, -0.43, 3.4, '#a5b4fc');
        house.traverse((object) => {
          if (object instanceof THREE.Mesh) { object.castShadow = true; object.receiveShadow = true; }
        });

        // Canvas events are service links only when the gesture is a click, not a drag.
        const pointer = new THREE.Vector2();
        const ray = new THREE.Raycaster();
        const hitService = (event: PointerEvent) => {
          const rect = element.getBoundingClientRect();
          pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
          ray.setFromCamera(pointer, camera);
          return ray.intersectObjects(pickable)[0]?.object.userData.service as string | undefined;
        };
        let start = { x: 0, y: 0 };
        const down = (event: PointerEvent) => { start = { x: event.clientX, y: event.clientY }; };
        const up = (event: PointerEvent) => {
          if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return;
          const service = hitService(event);
          if (service) explore.current(service);
        };
        const move = (event: PointerEvent) => {
          if (event.buttons) return;
          renderer.domElement.style.cursor = hitService(event) ? 'pointer' : '';
        };
        renderer.domElement.addEventListener('pointerdown', down);
        renderer.domElement.addEventListener('pointerup', up);
        renderer.domElement.addEventListener('pointermove', move);

        let dirty = true;
        const markDirty = () => { dirty = true; };
        controls.addEventListener('change', markDirty);
        let size = { width: 1, height: 1 };
        const resize = new ResizeObserver(() => {
          const { width, height } = element.getBoundingClientRect();
          size = { width, height };
          renderer.setSize(width, height);
          camera.aspect = width / Math.max(height, 1);
          camera.updateProjectionMatrix();
          dirty = true;
        });
        resize.observe(element);
        let visible = true;
        const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
        observer.observe(element);

        const anchor = new THREE.Vector3();
        // Returns false until React has mounted the labels, so the next frame retries.
        const placeLabels = () => HOTSPOTS.every(({ at }, index) => {
          const label = labels.current[index];
          if (!label) return false;
          anchor.set(at[0], at[1], at[2]);
          house.localToWorld(anchor);
          anchor.project(camera);
          const x = (anchor.x + 1) / 2 * size.width;
          const y = (1 - anchor.y) / 2 * size.height;
          label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
          label.style.opacity = '1';
          return true;
        });
        let frame = 0;
        let last = 0;
        const render = (time: number) => {
          if (stopped) return;
          frame = requestAnimationFrame(render);
          if (!visible || document.hidden || time - last < 33) return;
          last = time;
          const changed = controls.update();
          if (dirty || changed) {
            renderer.render(scene, camera);
            dirty = !placeLabels();
          }
        };
        frame = requestAnimationFrame(render);
        actions.current = {
          rotate: (direction) => { holdSpin(); releaseSpin(); house.rotation.y += direction * Math.PI / 8; dirty = true; },
          reset: () => { dirty = true; house.rotation.y = 0; camera.position.copy(home.position); controls.target.copy(home.target); controls.update(); },
        };
        const lost = (event: Event) => { event.preventDefault(); setStatus('fallback'); };
        renderer.domElement.addEventListener('webglcontextlost', lost);
        release = () => {
          cancelAnimationFrame(frame); window.clearTimeout(resume); resize.disconnect(); observer.disconnect();
          controls.removeEventListener('change', markDirty); controls.removeEventListener('start', holdSpin); controls.removeEventListener('end', releaseSpin); controls.dispose();
          renderer.domElement.removeEventListener('pointerdown', down);
          renderer.domElement.removeEventListener('pointerup', up);
          renderer.domElement.removeEventListener('pointermove', move);
          renderer.domElement.removeEventListener('webglcontextlost', lost);
          house.traverse((object) => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
          podium.geometry.dispose(); halo.geometry.dispose(); ground.geometry.dispose(); shadowMaterial.dispose(); sun.shadow.map?.dispose();
          materials.forEach((value) => value.dispose());
          renderer.dispose(); renderer.domElement.remove(); actions.current = null;
        };
        if (stopped) release();
        else setStatus('ready');
      } catch {
        release?.();
        if (!stopped) setStatus('fallback');
      }
    }
    void init();
    return () => { stopped = true; release?.(); };
  }, []);
  return <section className="interactive-home" aria-label="Interactive 3D home">
    <div className="home-model-label"><span /> The HomeServ house <span className="model-live">{status === 'ready' ? 'Interactive 3D' : 'Explore your home'}</span></div>
    <div ref={host} className={'home-model-canvas ' + (status === 'fallback' ? 'model-unavailable' : '')} />
    {status === 'ready' && <div className="model-hotspots">{HOTSPOTS.map(({ service, label, icon: Icon }, index) => (
        <button key={service} ref={(node) => { labels.current[index] = node; }} className="model-hotspot" style={serviceToneStyle(service)} onClick={() => onExplore(service)} aria-label={`Explore ${label} services`}>
          <span><Icon size={15} strokeWidth={2.2} /></span><em>{label}</em>
        </button>
    ))}</div>}
    {status !== 'ready' && <div className="model-fallback" role="status"><House size={78} strokeWidth={0.9} /><p>{status === 'loading' ? 'Making yourself at home…' : 'A little care for every corner.'}</p><span>{status === 'fallback' ? 'Explore our home services below.' : 'Loading your interactive home'}</span></div>}
    <div className="model-toolbar"><span>{status === 'ready' ? (touchDevice ? 'Use the arrows to turn the house. Tap a pin to explore.' : 'Drag to explore. Click a pin or room feature.') : 'Your home, thoughtfully cared for.'}</span>
      <div><button disabled={status !== 'ready'} onClick={() => actions.current?.rotate(-1)} aria-label="Rotate home left"><ArrowLeft size={16} /></button><button disabled={status !== 'ready'} onClick={() => actions.current?.rotate(1)} aria-label="Rotate home right"><ArrowRight size={16} /></button><button disabled={status !== 'ready'} onClick={() => actions.current?.reset()} aria-label="Reset 3D view"><RotateCcw size={16} /></button></div>
    </div>
  </section>;
}
