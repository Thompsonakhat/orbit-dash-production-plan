import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { haptic } from "../telegram.js";

const waveTypes = ["swarm", "spiral", "sentinel", "crossfire"];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function makeShip() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.72, 4),
    new THREE.MeshStandardMaterial({ color: 0xeaf7ff, metalness: 0.55, roughness: 0.2, emissive: 0x082033 }),
  );
  body.rotation.x = Math.PI / 2;
  group.add(body);

  const wing = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.06, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x29dfff, metalness: 0.35, roughness: 0.25, emissive: 0x003344 }),
  );
  wing.position.z = 0.04;
  group.add(wing);
  return group;
}

export default function OrbitDashGame({ paused, onPause, onResume, onGameOver, bestScore }) {
  const canvasRef = useRef(null);
  const joystickRef = useRef(null);
  const fireRef = useRef(false);
  const stateRef = useRef(null);
  const [hud, setHud] = useState({ score: 0, health: 100, wave: 1, combo: 0, shields: 100 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setClearColor(0x030512, 1);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050816, 0.03);

    const camera = new THREE.PerspectiveCamera(64, 1, 0.1, 220);
    const clock = new THREE.Clock();

    scene.add(new THREE.AmbientLight(0xbcdfff, 0.45));
    const sun = new THREE.PointLight(0x32e6ff, 6, 70);
    scene.add(sun);
    const purple = new THREE.PointLight(0x8b5cf6, 3, 80);
    purple.position.set(-12, 8, 12);
    scene.add(purple);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.55, 4),
      new THREE.MeshStandardMaterial({ color: 0x7df9ff, emissive: 0x0c9cff, emissiveIntensity: 1.8, roughness: 0.16, metalness: 0.2 }),
    );
    scene.add(core);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(5, 0.025, 8, 180),
      new THREE.MeshBasicMaterial({ color: 0x2dd4ff, transparent: true, opacity: 0.5 }),
    );
    ring.rotation.x = Math.PI / 2;
    scene.add(ring);

    const starGeometry = new THREE.BufferGeometry();
    const starPositions = new Float32Array(900);
    for (let i = 0; i < starPositions.length; i += 3) {
      starPositions[i] = (Math.random() - 0.5) * 130;
      starPositions[i + 1] = (Math.random() - 0.5) * 90;
      starPositions[i + 2] = (Math.random() - 0.5) * 130;
    }
    starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xffffff, size: 0.08, transparent: true, opacity: 0.7 }));
    scene.add(stars);

    const ship = makeShip();
    scene.add(ship);

    const enemyGeo = new THREE.IcosahedronGeometry(0.32, 1);
    const enemyMat = new THREE.MeshStandardMaterial({ color: 0xff3b7f, emissive: 0x5f0024, emissiveIntensity: 0.85, roughness: 0.35 });
    const heavyMat = new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0x4a1800, emissiveIntensity: 0.75, roughness: 0.32 });
    const bulletGeo = new THREE.SphereGeometry(0.08, 10, 10);
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0x9effff });

    const state = {
      renderer,
      scene,
      camera,
      clock,
      core,
      ship,
      enemies: [],
      bullets: [],
      particles: [],
      angle: 0,
      orbitRadius: 5,
      score: 0,
      health: 100,
      shields: 100,
      wave: 1,
      combo: 0,
      maxCombo: 0,
      destroyed: 0,
      elapsed: 0,
      spawnTimer: 0,
      fireCooldown: 0,
      running: true,
      lastHud: 0,
    };
    stateRef.current = state;

    function resize() {
      const width = window.innerWidth;
      const height = window.innerHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    function spawnEnemy() {
      const type = waveTypes[(state.wave - 1) % waveTypes.length];
      const enemy = new THREE.Mesh(enemyGeo, type === "sentinel" ? heavyMat : enemyMat);
      const baseAngle = Math.random() * Math.PI * 2;
      const offset = type === "spiral" ? state.enemies.length * 0.75 : 0;
      const radius = type === "crossfire" ? 10 + Math.random() * 4 : 8 + Math.random() * 7;
      enemy.position.set(Math.cos(baseAngle + offset) * radius, (Math.random() - 0.5) * 1.8, Math.sin(baseAngle + offset) * radius);
      enemy.userData = {
        type,
        hp: type === "sentinel" ? 3 : 1,
        speed: 0.75 + state.wave * 0.12 + Math.random() * 0.7,
        angleDrift: type === "spiral" ? 0.85 : type === "crossfire" ? -0.55 : 0.15,
      };
      scene.add(enemy);
      state.enemies.push(enemy);
    }

    function fire() {
      const bullet = new THREE.Mesh(bulletGeo, bulletMat);
      bullet.position.copy(ship.position);
      const dir = new THREE.Vector3().subVectors(new THREE.Vector3(0, 0, 0), ship.position).normalize();
      bullet.userData = { velocity: dir.multiplyScalar(12), life: 1.2 };
      scene.add(bullet);
      state.bullets.push(bullet);
      haptic("light");
    }

    function burst(position, color = 0x2dd4ff) {
      for (let i = 0; i < 7; i += 1) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), new THREE.MeshBasicMaterial({ color }));
        p.position.copy(position);
        p.userData = {
          velocity: new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4),
          life: 0.35,
        };
        scene.add(p);
        state.particles.push(p);
      }
    }

    function endRun() {
      if (!state.running) return;
      state.running = false;
      onGameOver({
        runId: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        score: Math.floor(state.score),
        survivalTime: Math.floor(state.elapsed),
        wave: state.wave,
        destroyed: state.destroyed,
        combo: state.maxCombo,
      });
    }

    function tick() {
      if (!state.running) return;
      const dt = Math.min(clock.getDelta(), 0.033);

      if (!paused) {
        state.elapsed += dt;
        const stick = joystickRef.current || { x: 0, y: 0 };
        const move = clamp(stick.x, -1, 1);
        state.angle += move * dt * (1.8 + Math.min(state.wave, 20) * 0.025);
        state.wave = Math.max(1, Math.floor(state.elapsed / 18) + 1);
        const waveType = waveTypes[(state.wave - 1) % waveTypes.length];

        const x = Math.cos(state.angle) * state.orbitRadius;
        const z = Math.sin(state.angle) * state.orbitRadius;
        ship.position.set(x, Math.sin(state.elapsed * 3) * 0.12, z);
        ship.lookAt(0, 0, 0);
        ship.rotateY(Math.PI / 2);

        state.fireCooldown -= dt;
        if (fireRef.current && state.fireCooldown <= 0) {
          fire();
          state.fireCooldown = 0.18;
        }

        const spawnRate = Math.max(0.18, 1.18 - state.wave * 0.055);
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          const count = waveType === "swarm" ? 2 : waveType === "sentinel" ? 1 : 1 + Math.floor(state.wave / 6);
          for (let i = 0; i < count; i += 1) spawnEnemy();
          state.spawnTimer = spawnRate;
        }

        for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
          const bullet = state.bullets[i];
          bullet.position.addScaledVector(bullet.userData.velocity, dt);
          bullet.userData.life -= dt;
          if (bullet.userData.life <= 0) {
            scene.remove(bullet);
            state.bullets.splice(i, 1);
          }
        }

        for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
          const enemy = state.enemies[i];
          const inward = new THREE.Vector3().subVectors(new THREE.Vector3(0, 0, 0), enemy.position).normalize();
          const tangent = new THREE.Vector3(-enemy.position.z, 0, enemy.position.x).normalize().multiplyScalar(enemy.userData.angleDrift);
          enemy.position.addScaledVector(inward.add(tangent).normalize(), enemy.userData.speed * dt);
          enemy.rotation.x += dt * 2;
          enemy.rotation.y += dt * 3;

          let removed = false;
          for (let b = state.bullets.length - 1; b >= 0; b -= 1) {
            const bullet = state.bullets[b];
            if (bullet.position.distanceTo(enemy.position) < 0.45) {
              scene.remove(bullet);
              state.bullets.splice(b, 1);
              enemy.userData.hp -= 1;
              burst(enemy.position, 0xff66aa);
              if (enemy.userData.hp <= 0) {
                scene.remove(enemy);
                state.enemies.splice(i, 1);
                state.combo += 1;
                state.maxCombo = Math.max(state.maxCombo, state.combo);
                state.destroyed += 1;
                state.score += 120 + state.wave * 35 + state.combo * 18;
                removed = true;
                haptic("light");
              }
              break;
            }
          }
          if (removed) continue;

          if (enemy.position.distanceTo(ship.position) < 0.62) {
            scene.remove(enemy);
            state.enemies.splice(i, 1);
            state.combo = 0;
            const damage = 18 + Math.min(state.wave, 20);
            if (state.shields > 0) state.shields = Math.max(0, state.shields - damage);
            else state.health = Math.max(0, state.health - damage);
            burst(ship.position, 0xff3355);
            haptic("warning");
          } else if (enemy.position.length() < 1.35) {
            scene.remove(enemy);
            state.enemies.splice(i, 1);
            state.score = Math.max(0, state.score - 80);
            state.combo = 0;
          }
        }

        for (let i = state.particles.length - 1; i >= 0; i -= 1) {
          const p = state.particles[i];
          p.position.addScaledVector(p.userData.velocity, dt);
          p.userData.life -= dt;
          p.scale.multiplyScalar(0.94);
          if (p.userData.life <= 0) {
            scene.remove(p);
            state.particles.splice(i, 1);
          }
        }

        state.score += dt * (12 + state.wave * 2);
        state.shields = Math.min(100, state.shields + dt * 2.2);
        core.rotation.x += dt * 0.4;
        core.rotation.y += dt * 0.7;
        stars.rotation.y += dt * 0.015;

        if (state.health <= 0) endRun();
      }

      const camBehind = new THREE.Vector3(Math.cos(state.angle) * 8.4, 4.3, Math.sin(state.angle) * 8.4);
      camera.position.lerp(camBehind, 0.075);
      camera.lookAt(ship.position.x * 0.45, 0.35, ship.position.z * 0.45);
      renderer.render(scene, camera);

      const now = performance.now();
      if (now - state.lastHud > 120) {
        state.lastHud = now;
        setHud({
          score: Math.floor(state.score),
          health: Math.floor(state.health),
          shields: Math.floor(state.shields),
          wave: state.wave,
          combo: state.combo,
        });
      }

      requestAnimationFrame(tick);
    }

    resize();
    window.addEventListener("resize", resize);
    requestAnimationFrame(tick);

    return () => {
      state.running = false;
      window.removeEventListener("resize", resize);
      for (const item of [...state.enemies, ...state.bullets, ...state.particles]) scene.remove(item);
      renderer.dispose();
    };
  }, [onGameOver, paused]);

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="h-full w-full" />
      <div className="safe-pad pointer-events-none absolute inset-0 flex flex-col justify-between">
        <div className="grid grid-cols-5 gap-2 text-xs sm:text-sm">
          <HudTile label="Score" value={hud.score.toLocaleString()} />
          <HudTile label="Health" value={hud.health} />
          <HudTile label="Shield" value={hud.shields} />
          <HudTile label="Wave" value={hud.wave} />
          <HudTile label="Combo" value={`${hud.combo}x`} />
        </div>
        <div className="flex items-end justify-between gap-4">
          <Joystick onMove={(value) => { joystickRef.current = value; }} />
          <div className="pointer-events-auto flex flex-col items-end gap-3">
            <button className="glass min-h-12 rounded-2xl px-5 text-sm font-black" onClick={paused ? onResume : onPause}>{paused ? "Resume" : "Pause"}</button>
            <button
              className="grid h-24 w-24 place-items-center rounded-full border border-cyanflare/50 bg-cyanflare/20 text-lg font-black shadow-[0_0_50px_rgba(45,212,255,.35)] active:scale-95"
              onPointerDown={() => { fireRef.current = true; }}
              onPointerUp={() => { fireRef.current = false; }}
              onPointerCancel={() => { fireRef.current = false; }}
              onPointerLeave={() => { fireRef.current = false; }}
            >
              Fire
            </button>
          </div>
        </div>
      </div>
      {paused && (
        <div className="safe-pad absolute inset-0 grid place-items-center bg-black/45 backdrop-blur-sm">
          <div className="glass rounded-3xl p-6 text-center">
            <div className="text-3xl font-black">Paused</div>
            <p className="mt-2 text-white/70">Take a breath, pilot. The wave is waiting.</p>
            <button className="neon-button mt-5 min-h-12 rounded-2xl px-8 font-black" onClick={onResume}>Resume</button>
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/25 px-3 py-1 text-xs text-white/55">
        Best {bestScore.toLocaleString()}
      </div>
    </div>
  );
}

function HudTile({ label, value }) {
  return (
    <div className="glass rounded-2xl px-2 py-2 text-center">
      <div className="text-[10px] uppercase tracking-wider text-white/50">{label}</div>
      <div className="truncate font-black">{value}</div>
    </div>
  );
}

function Joystick({ onMove }) {
  const active = useRef(false);
  const origin = useRef({ x: 0, y: 0 });
  const knob = useRef(null);

  function update(event) {
    const dx = event.clientX - origin.current.x;
    const dy = event.clientY - origin.current.y;
    const distance = Math.min(42, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    if (knob.current) knob.current.style.transform = `translate(${x}px, ${y}px)`;
    onMove({ x: clamp(dx / 42, -1, 1), y: clamp(dy / 42, -1, 1) });
  }

  function reset() {
    active.current = false;
    if (knob.current) knob.current.style.transform = "translate(0, 0)";
    onMove({ x: 0, y: 0 });
  }

  return (
    <div
      className="pointer-events-auto relative grid h-32 w-32 place-items-center rounded-full border border-white/15 bg-white/10"
      onPointerDown={(event) => {
        active.current = true;
        origin.current = { x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (active.current) update(event);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
    >
      <div className="absolute h-16 w-16 rounded-full border border-cyanflare/20" />
      <div ref={knob} className="h-14 w-14 rounded-full bg-cyanflare/80 shadow-[0_0_35px_rgba(45,212,255,.45)] transition-transform duration-75" />
    </div>
  );
}
