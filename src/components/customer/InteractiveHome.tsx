import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, MoveUpRight, House } from 'lucide-react';

export function InteractiveHome({ onExplore }: { onExplore: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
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
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.setAttribute('aria-hidden', 'true');
        element.appendChild(renderer.domElement);
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 70);
        camera.position.set(10.8, 9.4, 12.8);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.target.set(0, 0.7, 0);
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
        controls.update();
        scene.add(new THREE.HemisphereLight(0xffffff, 0xb8b2a7, 2));
        const sun = new THREE.DirectionalLight(0xfff5e6, 2.8);
        sun.position.set(4, 9, 6);
        sun.castShadow = true;
        sun.shadow.mapSize.set(1024, 1024);
        Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.1, far: 30 });
        sun.shadow.normalBias = 0.03;
        scene.add(sun);
        const fill = new THREE.DirectionalLight(0xc8dbff, 1);
        fill.position.set(-7, 5, -3);
        scene.add(fill);
        const house = new THREE.Group();
        scene.add(house);
        const shadowMaterial = new THREE.ShadowMaterial({ opacity: 0.14 });
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), shadowMaterial);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.51;
        ground.receiveShadow = true;
        scene.add(ground);
        const pickable: import('three').Mesh[] = [];
        const materials = new Map<string, import('three').MeshStandardMaterial>();
        const material = (color: string) => {
          if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.75 }));
          return materials.get(color)!;
        };
        const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, service?: string) => {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material(color));
          mesh.position.set(x, y, z);
          house.add(mesh);
          if (service) { mesh.userData.service = service; pickable.push(mesh); }
          return mesh;
        };
        const cylinder = (top: number, bottom: number, height: number, x: number, y: number, z: number, color: string) => {
          const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 24), material(color));
          mesh.position.set(x, y, z);
          house.add(mesh);
          return mesh;
        };
        // A small, self-contained architectural model. No external model downloads.
        box(8, 0.28, 6, 0, -0.16, 0, '#d4c8b6');
        box(7.6, 0.07, 5.6, 0, 0.02, 0, '#eee5d7');
        for (let i = 0; i < 11; i++) box(0.015, 0.006, 5.6, -3.4 + i * 0.67, 0.062, 0, '#dcd1bf');
        box(7.8, 2.9, 0.18, 0, 1.45, -2.8, '#f6f0e6');
        box(0.18, 2.9, 5.6, -3.9, 1.45, 0, '#e7e4dd');
        // Open gable: the interior stays visible while the silhouette reads as a home.
        const triangle = new THREE.Shape();
        triangle.moveTo(-4, 2.9); triangle.lineTo(0, 4.7); triangle.lineTo(4, 2.9); triangle.closePath();
        const gable = new THREE.Mesh(new THREE.ShapeGeometry(triangle), material('#eee8dc'));
        gable.position.z = -2.82;
        house.add(gable);
        const beam = (x: number, angle: number) => {
          const roof = box(4.48, 0.22, 0.4, x, 3.8, -2.8, '#35484a');
          roof.rotation.z = angle;
        };
        beam(-2, Math.atan(1.8 / 4)); beam(2, -Math.atan(1.8 / 4));
        box(0.52, 1.08, 0.52, 2.7, 3.6, -2.8, '#35484a');
        // Window and architectural frame.
        box(2, 1.6, 0.06, -2.3, 1.8, -2.66, '#c1d5d9');
        for (const x of [-3.35, -2.3, -1.25]) box(0.07, 1.75, 0.12, x, 1.8, -2.6, '#fffdf7');
        for (const y of [0.95, 1.8, 2.65]) box(2.17, 0.07, 0.12, -2.3, y, -2.6, '#fffdf7');
        // Living room, mapped to Interior.
        box(3.45, 0.04, 2.65, -1.25, 0.08, 0.6, '#c7d3cd');
        box(3.0, 0.45, 1.1, -1.5, 0.5, -1.4, '#d7c8b5', 'interior');
        box(3.0, 0.85, 0.28, -1.5, 0.8, -1.95, '#eee1d0', 'interior');
        for (const x of [-3.04, 0.04]) box(0.28, 0.62, 1.22, x, 0.68, -1.4, '#eee1d0', 'interior');
        for (const x of [-2.45, -1.5, -0.55]) box(0.88, 0.15, 0.9, x, 0.78, -1.32, '#f7eee1', 'interior');
        box(0.57, 0.54, 0.18, -2.4, 1.04, -1.7, '#829f9c', 'interior').rotation.z = -0.13;
        box(0.57, 0.54, 0.18, -0.65, 1.04, -1.7, '#455f68', 'interior').rotation.z = 0.15;
        cylinder(0.85, 0.85, 0.12, -1.15, 0.57, 0.55, '#af8e67');
        cylinder(0.27, 0.38, 0.46, -1.15, 0.29, 0.55, '#b79d7c');
        cylinder(0.14, 0.11, 0.25, -1.27, 0.75, 0.5, '#f9f5ec');
        box(0.4, 0.035, 0.3, -0.91, 0.66, 0.72, '#455f68');
        // Kitchen, mapped to appliance service and plumbing.
        box(2.5, 0.95, 0.9, 2.1, 0.54, -2.12, '#d3d9cd', 'ac-repair');
        box(2.65, 0.1, 1.0, 2.1, 1.08, -2.12, '#fbf7ed', 'plumber');
        for (const x of [1.3, 2.12, 2.95]) {
          box(0.012, 0.8, 0.03, x - 0.4, 0.55, -1.65, '#aab3a4');
          box(0.07, 0.19, 0.04, x + 0.22, 0.64, -1.63, '#647668');
        }
        box(0.67, 0.018, 0.48, 1.5, 1.145, -2.1, '#657779', 'plumber');
        cylinder(0.035, 0.035, 0.46, 1.5, 1.36, -2.36, '#9d8b68');
        box(0.28, 0.06, 0.06, 1.62, 1.58, -2.36, '#9d8b68', 'plumber');
        box(0.7, 1.58, 0.75, 3.18, 0.87, -0.3, '#f2f1e9', 'ac-repair');
        box(0.04, 0.45, 0.04, 2.99, 1.12, 0.1, '#586b6e', 'ac-repair');
        box(0.66, 0.025, 0.03, 3.18, 0.8, 0.1, '#c6cbc6', 'ac-repair');
        // Floor lamp and artwork.
        cylinder(0.35, 0.35, 0.05, 0.5, 0.1, -0.4, '#596a68');
        cylinder(0.035, 0.035, 1.9, 0.5, 1.05, -0.4, '#596a68');
        const lamp = cylinder(0.3, 0.48, 0.42, 0.5, 2.02, -0.4, '#f8ebc9');
        lamp.userData.service = 'electrician'; pickable.push(lamp);
        box(1.0, 1.15, 0.08, 0.1, 2.0, -2.65, '#b49b75');
        box(0.88, 1.03, 0.02, 0.1, 2.0, -2.59, '#d0d8cf');
        box(0.34, 0.62, 0.02, 0.07, 1.96, -2.57, '#536e6a');
        // Leaf clusters, ceramic planter, and front steps.
        cylinder(0.32, 0.23, 0.55, -3.18, 0.37, 1.9, '#f4eee1');
        for (let i = 0; i < 8; i++) {
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), material(i % 2 ? '#6d9279' : '#426b58'));
          const angle = i * 2.4;
          leaf.position.set(-3.18 + Math.cos(angle) * 0.23, 0.88 + i * 0.075, 1.9 + Math.sin(angle) * 0.23);
          leaf.scale.set(0.65, 1.7, 0.4);
          leaf.rotation.z = Math.cos(angle) * 0.6;
          house.add(leaf);
        }
        box(2.6, 0.18, 0.45, 0, -0.31, 3.1, '#d0c3af');
        box(2.8, 0.12, 0.4, 0, -0.43, 3.4, '#dfd4c3');
        house.traverse((object) => {
          if (object instanceof THREE.Mesh) { object.castShadow = true; object.receiveShadow = true; }
        });
        // Canvas events are service links only when the gesture is a click, not a drag.
        const pointer = new THREE.Vector2();
        const ray = new THREE.Raycaster();
        let start = { x: 0, y: 0 };
        const down = (event: PointerEvent) => { start = { x: event.clientX, y: event.clientY }; };
        const up = (event: PointerEvent) => {
          if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return;
          const rect = element.getBoundingClientRect();
          pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
          ray.setFromCamera(pointer, camera);
          const hit = ray.intersectObjects(pickable)[0];
          if (hit) explore.current(hit.object.userData.service);
        };
        renderer.domElement.addEventListener('pointerdown', down);
        renderer.domElement.addEventListener('pointerup', up);
        let dirty = true;
        const markDirty = () => { dirty = true; };
        controls.addEventListener('change', markDirty);
        const resize = new ResizeObserver(() => {
          const { width, height } = element.getBoundingClientRect();
          renderer.setSize(width, height);
          camera.aspect = width / Math.max(height, 1);
          camera.updateProjectionMatrix();
          dirty = true;
        });
        resize.observe(element);
        let visible = true;
        const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
        observer.observe(element);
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
            dirty = false;
          }
        };
        frame = requestAnimationFrame(render);
        actions.current = {
          rotate: (direction) => { house.rotation.y += direction * Math.PI / 8; dirty = true; },
          reset: () => { dirty = true; house.rotation.y = 0; camera.position.set(10.8, 9.4, 12.8); controls.target.set(0, 0.7, 0); controls.update(); },
        };
        const lost = (event: Event) => { event.preventDefault(); setStatus('fallback'); };
        renderer.domElement.addEventListener('webglcontextlost', lost);
        release = () => {
          cancelAnimationFrame(frame); resize.disconnect(); observer.disconnect(); controls.removeEventListener('change', markDirty); controls.dispose();
          renderer.domElement.removeEventListener('pointerdown', down);
          renderer.domElement.removeEventListener('pointerup', up);
          renderer.domElement.removeEventListener('webglcontextlost', lost);
          house.traverse((object) => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
          ground.geometry.dispose(); shadowMaterial.dispose(); sun.shadow.map?.dispose();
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
    <div className="home-model-label"><span /> THE HOMESERV HOUSE <span className="model-live">{status === 'ready' ? 'INTERACTIVE 3D' : 'EXPLORE YOUR HOME'}</span></div>
    <div ref={host} className={'home-model-canvas ' + (status === 'fallback' ? 'model-unavailable' : '')} />
    {status !== 'ready' && <div className="model-fallback" role="status"><House size={78} strokeWidth={0.8} /><p>{status === 'loading' ? 'Making yourself at home…' : 'A little care for every corner.'}</p><span>{status === 'fallback' ? 'Explore our home services below.' : 'Loading your interactive home'}</span></div>}
    <div className="model-floating-note"><span className="model-note-icon"><House size={17} /></span><span>Good people.<br /><strong>A better everyday.</strong></span></div>
    <div className="model-toolbar"><span>{status === 'ready' ? (touchDevice ? 'Use arrows to explore. Tap a room feature.' : 'Drag to explore. Click a room feature.') : 'Your home, thoughtfully cared for.'}</span>
      <div><button disabled={status !== 'ready'} onClick={() => actions.current?.rotate(-1)} aria-label="Rotate home left"><ArrowLeft size={16} /></button><button disabled={status !== 'ready'} onClick={() => actions.current?.rotate(1)} aria-label="Rotate home right"><ArrowRight size={16} /></button><button disabled={status !== 'ready'} onClick={() => actions.current?.reset()} aria-label="Reset 3D view"><RotateCcw size={16} /></button></div>
    </div>
    <button className="model-explore-link" onClick={() => onExplore('interior')}>Explore interior services <MoveUpRight size={14} /></button>
  </section>;
}
