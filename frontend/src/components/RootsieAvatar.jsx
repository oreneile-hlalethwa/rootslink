import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const MODEL_URL = "/models/rootsie.glb";

// Rootsie in 3D. The page tells it what to do with `mood`:
// "hello" waves, "thinking" paces, "listening" leans in, "talking" moves the mouth, "happy" jumps,
// tapping makes it dance. While `speaking` is true the mouth keeps moving (for the voice).
export default function RootsieAvatar({ mood = "idle", height = 180, speaking = false }) {
  const box = useRef(null);
  const speakingRef = useRef(speaking);
  speakingRef.current = speaking;
  const api = useRef(null); // functions the mood effect can call once the model is loaded
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = box.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
    camera.position.set(0, 0.62, 3.1);
    camera.lookAt(0, 0.5, 0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8f8578, 1.7));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(2, 3, 4);
    scene.add(sun);

    const resize = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clock = new THREE.Clock();
    let mixer = null;
    let model = null;
    let mouth = null;
    let head = null;
    let talkUntil = 0;
    let base = "idle"; // the looping animation to go back to
    const actions = {};
    let current = null;

    function fadeTo(name, once = false) {
      const next = actions[name];
      if (!next || (next === current && !once)) return;
      next.reset();
      next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
      next.clampWhenFinished = false;
      next.play();
      if (current && current !== next) current.crossFadeTo(next, 0.25, false);
      current = next;
    }

    new GLTFLoader().load(
      MODEL_URL,
      (gltf) => {
        model = gltf.scene;
        model.traverse((o) => {
          if (o.name === "mouth") mouth = o;
          if (o.name === "head") head = o;
        });
        scene.add(model);
        mixer = new THREE.AnimationMixer(model);
        gltf.animations.forEach((clip) => {
          actions[clip.name] = mixer.clipAction(clip);
        });
        mixer.addEventListener("finished", () => fadeTo(base));
        fadeTo("idle");
        api.current = {
          once(name) {
            if (!reduced) fadeTo(name, true);
          },
          loop(name) {
            base = name;
            fadeTo(reduced || !actions[name] ? "idle" : name);
          },
          talk(ms) {
            talkUntil = performance.now() + ms;
          },
        };
        api.current.ready = true;
        el.dispatchEvent(new Event("rootsie-ready"));
      },
      undefined,
      () => {
        cancelAnimationFrame(frame);
        setFailed(true);
      }
    );

    let frame = 0;
    function tick() {
      frame = requestAnimationFrame(tick);
      if (document.hidden) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      if (mixer) mixer.update(dt);
      const now = performance.now();
      const listening = base === "listen";
      if (head) {
        // Lean in and tilt the head while listening
        const target = listening ? 0.18 : 0;
        head.rotation.z += (target - head.rotation.z) * 0.1;
      }
      if (mouth && (now < talkUntil || speakingRef.current)) {
        const t = now / 1000;
        const open = Math.abs(Math.sin(t * 13)) * 0.9 + 0.35;
        mouth.scale.set(1 + open * 0.15, open, 1);
        if (head && !listening) head.rotation.z = Math.sin(t * 5) * 0.05;
      }
      renderer.render(scene, camera);
    }
    tick();

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      api.current = null;
      if (mixer) mixer.stopAllAction();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) [].concat(o.material).forEach((m) => m.dispose());
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  // React to mood changes (also once the model finishes loading)
  useEffect(() => {
    const el = box.current;
    function apply() {
      const a = api.current;
      if (!a?.ready) return;
      if (mood === "hello") {
        a.loop("idle");
        a.once("wave");
      } else if (mood === "thinking") {
        a.loop("walk");
      } else if (mood === "listening") {
        a.loop("listen"); // no clip with this name: stays on idle and leans the head in
      } else if (mood === "happy") {
        a.loop("idle");
        a.once("jump");
        if (!speakingRef.current) a.talk(2600);
      } else if (mood === "talking") {
        a.loop("idle");
        if (!speakingRef.current) a.talk(2600);
      } else {
        a.loop("idle");
      }
    }
    apply();
    el?.addEventListener("rootsie-ready", apply);
    return () => el?.removeEventListener("rootsie-ready", apply);
  }, [mood]);

  if (failed) {
    return (
      <div className="rootsie-stage" style={{ height }}>
        <RootsieFace size={96} />
      </div>
    );
  }

  return (
    <button
      type="button"
      ref={box}
      className="rootsie-stage"
      style={{ height }}
      aria-label="Rootsie. Tap to make Rootsie dance"
      onClick={() => api.current?.once("dance")}
    />
  );
}

// A flat drawing of Rootsie for small spots (the floating bubble) and when 3D can't run
export function RootsieFace({ size = 56 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#A6C5F7" stroke="#2A1210" strokeWidth="3" />
      <ellipse cx="23" cy="29" rx="6" ry="7" fill="#fff" stroke="#2A1210" strokeWidth="2" />
      <ellipse cx="41" cy="29" rx="6" ry="7" fill="#fff" stroke="#2A1210" strokeWidth="2" />
      <circle cx="24" cy="30" r="3" fill="#2A1210" />
      <circle cx="40" cy="30" r="3" fill="#2A1210" />
      <path d="M24 43 Q32 50 40 43" fill="none" stroke="#2A1210" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}