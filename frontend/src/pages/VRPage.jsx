import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import * as THREE from "three";
import { ChevronLeft, Compass, Glasses, Volume2, VolumeX, X, Clock, Crown, Smartphone, Play } from "lucide-react";
import GoPremiumSheet from "../components/GoPremiumSheet.jsx";
import { api } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { rand } from "../utils/format.js";

const PREVIEW_SECONDS = 30;
const GAZE_SECONDS = 2;

// A floating button inside the 360 scene, chosen in VR mode by looking at it for 2 seconds
function makeButton(text, colour) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = colour;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(8, 8, 496, 144, 72);
  else ctx.rect(8, 8, 496, 144);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 64px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 84);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(64, 20), new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
  return mesh;
}

// Places a mesh on the inside of the sphere at a direction (degrees) and turns it to face the viewer
function place(mesh, lon, lat, distance = 200) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon);
  mesh.position.setFromSphericalCoords(distance, phi, theta);
  mesh.lookAt(0, 0, 0);
}

export default function VRPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile, role } = useAuth();
  const [exp, setExp] = useState(null);
  const [error, setError] = useState("");
  const [started, setStarted] = useState(false);
  const [left, setLeft] = useState(PREVIEW_SECONDS);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(true);
  const [motion, setMotion] = useState(false);
  const [vr, setVr] = useState(false); // split-screen headset mode
  const [vrIntro, setVrIntro] = useState(false);
  const [gaze, setGaze] = useState(0); // 0 to 1 while looking at a button
  const [premiumSheet, setPremiumSheet] = useState(false);

  const mount = useRef(null);
  const video = useRef(null);
  const view = useRef({ lon: 0, lat: 0 });
  const drag = useRef(null);
  const orientation = useRef(null);
  const vrRef = useRef(false);
  const actions = useRef({});
  // One fixed function, so it can be removed again later
  const handleOrientation = useRef((e) => {
    orientation.current = { alpha: e.alpha, beta: e.beta, gamma: e.gamma };
  }).current;

  const premium = Boolean(profile?.premium_until && new Date(profile.premium_until) > new Date());
  const owner = exp && profile?.id === exp.host.id;
  const full = premium || owner; // full tour and VR mode
  const fullRef = useRef(full);
  fullRef.current = full;

  useEffect(() => {
    api(`/experiences/${id}`)
      .then((e) => (e.vr_url ? setExp(e) : setError("This host hasn't added a 360 tour yet.")))
      .catch((err) => setError(err.message));
  }, [id]);

  const exitVr = useCallback(() => {
    vrRef.current = false;
    setVr(false);
    setGaze(0);
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    screen.orientation?.unlock?.();
  }, []);

  actions.current = {
    exit: exitVr,
    book: () => {
      exitVr();
      navigate(`/experience/${id}/book`);
    },
  };

  // ---------- the 3D scene ----------
  useEffect(() => {
    if (!exp || !started) return undefined;
    const el = mount.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, el.clientWidth / el.clientHeight, 1, 1100);

    const vid = document.createElement("video");
    vid.src = exp.vr_url;
    vid.crossOrigin = "anonymous";
    vid.loop = true;
    vid.muted = true;
    vid.playsInline = true;
    vid.setAttribute("playsinline", "");
    vid.play().catch(() => {});
    video.current = vid;

    const texture = new THREE.VideoTexture(vid);
    texture.colorSpace = THREE.SRGBColorSpace;
    const geometry = new THREE.SphereGeometry(500, 60, 40);
    geometry.scale(-1, 1, 1); // look at the inside of the sphere
    scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture })));

    // Buttons you look at in VR mode
    const exitBtn = makeButton("Exit VR", "#1F1F1F");
    place(exitBtn, -20, -35);
    exitBtn.userData.action = "exit";
    const targets = [exitBtn];
    scene.add(exitBtn);
    if (exp.kind !== "online" && role === "visitor") {
      const bookBtn = makeButton(`Book · R${exp.price}`, "#B04E26");
      place(bookBtn, 20, -35);
      bookBtn.userData.action = "book";
      targets.push(bookBtn);
      scene.add(bookBtn);
    }
    targets.forEach((t) => (t.visible = false));

    const raycaster = new THREE.Raycaster();
    const centre = new THREE.Vector2(0, 0);
    const euler = new THREE.Euler();
    const zee = new THREE.Vector3(0, 0, 1);
    const q0 = new THREE.Quaternion();
    const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // camera looks out the back of the phone
    let gazeTarget = null;
    let gazeTime = 0;
    let last = performance.now();
    let frame;

    function render(now) {
      const dt = (now - last) / 1000;
      last = now;
      const o = orientation.current;
      if (o && o.alpha !== null) {
        // Phone motion steers the view
        const a = THREE.MathUtils.degToRad(o.alpha || 0);
        const b = THREE.MathUtils.degToRad(o.beta || 0);
        const g = THREE.MathUtils.degToRad(o.gamma || 0);
        const screenAngle = THREE.MathUtils.degToRad(screen.orientation?.angle || window.orientation || 0);
        euler.set(b, a, -g, "YXZ");
        camera.quaternion.setFromEuler(euler);
        camera.quaternion.multiply(q1);
        camera.quaternion.multiply(q0.setFromAxisAngle(zee, -screenAngle));
      } else {
        const { lon, lat } = view.current;
        const phi = THREE.MathUtils.degToRad(90 - Math.max(-85, Math.min(85, lat)));
        const theta = THREE.MathUtils.degToRad(lon);
        camera.lookAt(new THREE.Vector3().setFromSphericalCoords(1, phi, theta));
      }

      const w = el.clientWidth;
      const h = el.clientHeight;
      if (vrRef.current) {
        // Split screen: one picture per eye for a phone headset
        targets.forEach((t) => (t.visible = true));
        camera.aspect = w / 2 / h;
        camera.updateProjectionMatrix();
        renderer.setScissorTest(true);
        for (const x of [0, w / 2]) {
          renderer.setViewport(x, 0, w / 2, h);
          renderer.setScissor(x, 0, w / 2, h);
          renderer.render(scene, camera);
        }
        renderer.setScissorTest(false);

        // Look at a button for 2 seconds to press it
        raycaster.setFromCamera(centre, camera);
        const hit = raycaster.intersectObjects(targets)[0]?.object || null;
        if (hit && hit === gazeTarget) {
          gazeTime += dt;
          setGaze(Math.min(1, gazeTime / GAZE_SECONDS));
          if (gazeTime >= GAZE_SECONDS) {
            gazeTime = 0;
            gazeTarget = null;
            setGaze(0);
            actions.current[hit.userData.action]?.();
          }
        } else {
          gazeTarget = hit;
          gazeTime = 0;
          setGaze(0);
        }
      } else {
        targets.forEach((t) => (t.visible = false));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setViewport(0, 0, w, h);
        renderer.render(scene, camera);
      }
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);

    const onResize = () => renderer.setSize(el.clientWidth, el.clientHeight);
    window.addEventListener("resize", onResize);

    // Free preview: 30 seconds of playing, then stop
    const timer = setInterval(() => {
      if (fullRef.current || vid.paused) return;
      setLeft((s) => {
        if (s <= 1) {
          vid.pause();
          setEnded(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);

    return () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
      window.removeEventListener("resize", onResize);
      vid.pause();
      vid.removeAttribute("src");
      vid.load();
      texture.dispose();
      geometry.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, [exp, started, role]);

  // Leaving VR mode when the phone is turned upright again
  useEffect(() => {
    const onTurn = () => {
      if (vrRef.current && window.innerHeight > window.innerWidth) exitVr();
    };
    window.addEventListener("resize", onTurn);
    return () => window.removeEventListener("resize", onTurn);
  }, [exitVr]);

  // ---------- controls ----------
  const onDown = (e) => {
    if (motion) return;
    drag.current = { x: e.clientX, y: e.clientY, ...view.current };
  };
  const onMove = (e) => {
    if (!drag.current) return;
    view.current = {
      lon: drag.current.lon - (e.clientX - drag.current.x) * 0.2,
      lat: drag.current.lat + (e.clientY - drag.current.y) * 0.2,
    };
  };
  const onUp = () => {
    drag.current = null;
  };

  async function enableMotion() {
    if (motion) {
      window.removeEventListener("deviceorientation", handleOrientation);
      orientation.current = null;
      setMotion(false);
      return true;
    }
    try {
      if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        const answer = await DeviceOrientationEvent.requestPermission();
        if (answer !== "granted") return false;
      }
      window.addEventListener("deviceorientation", handleOrientation);
      setMotion(true);
      return true;
    } catch {
      return false;
    }
  }

  useEffect(() => () => window.removeEventListener("deviceorientation", handleOrientation), [handleOrientation]);

  async function startVr() {
    if (!full) {
      setPremiumSheet(true);
      return;
    }
    setVrIntro(true);
    if (!motion) await enableMotion();
    try {
      await document.documentElement.requestFullscreen?.();
      await screen.orientation?.lock?.("landscape");
    } catch {
      // iPhone can't lock the screen; the person turns the phone themselves
    }
    setTimeout(() => {
      setVrIntro(false);
      vrRef.current = true;
      setVr(true);
    }, 2800);
  }

  function toggleSound() {
    const next = !muted;
    setMuted(next);
    if (video.current) {
      video.current.muted = next;
      video.current.play().catch(() => {});
    }
  }

  function replay() {
    setEnded(false);
    setLeft(PREVIEW_SECONDS);
    if (video.current) {
      video.current.currentTime = 0;
      video.current.play().catch(() => {});
    }
  }

  // ---------- screens ----------
  if (error) {
    return (
      <div className="vr-screen">
        <button type="button" className="vr-round" style={{ position: "absolute", left: 14, top: 14 }} aria-label="Back" onClick={() => navigate(-1)}>
          <ChevronLeft size={22} />
        </button>
        <div className="empty-state" style={{ color: "#D9D2C8", paddingTop: 120 }}>
          {error}
        </div>
      </div>
    );
  }
  if (!exp) return <div className="vr-screen"><div className="empty-state" style={{ color: "#D9D2C8", paddingTop: 120 }}>Loading tour...</div></div>;

  return (
    <div className="vr-screen">
      <div ref={mount} className="vr-canvas" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />

      {!started && (
        <div className="vr-start">
          <div className="vr-start-icon">
            <Play size={30} fill="currentColor" />
          </div>
          <b>{exp.title}</b>
          <span>{full ? "Full 360 tour" : "Free 30 second preview"}</span>
          <button type="button" className="exp-book" onClick={() => setStarted(true)}>
            Start the tour
          </button>
        </div>
      )}

      {/* Normal 360 view */}
      {started && !vr && (
        <>
          <header className="vr-head">
            <button type="button" className="vr-round" aria-label="Back" onClick={() => navigate(-1)}>
              <ChevronLeft size={22} />
            </button>
            <div className="vr-title">
              <b>360 VR tour</b>
              <span>{exp.title}</span>
            </div>
            <button type="button" className={`vr-round ${motion ? "on" : ""}`} aria-label={motion ? "Stop moving with phone" : "Move with your phone"} onClick={enableMotion}>
              <Compass size={20} />
            </button>
            <button type="button" className="vr-round" aria-label={muted ? "Sound on" : "Sound off"} onClick={toggleSound}>
              {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
          </header>

          {!full && !ended && (
            <div className="vr-timer">
              <Clock size={14} />
              Free preview · 0:{String(left).padStart(2, "0")} left
            </div>
          )}

          {!ended && <div className="vr-hint">{motion ? "Move your phone to look around" : "Drag to look around"}</div>}

          <footer className="vr-foot">
            <button type="button" className="vr-ghost" onClick={startVr}>
              <Glasses size={20} />
              VR mode
              {!full && <span className="vr-badge">Premium</span>}
            </button>
            {exp.kind !== "online" && role === "visitor" && (
              <button type="button" className="exp-book" style={{ flex: 1, justifyContent: "center" }} onClick={() => navigate(`/experience/${exp.id}/book`)}>
                Book · {rand(exp.price)}
              </button>
            )}
          </footer>
        </>
      )}

      {/* Headset mode: two views, a pointer dot in each, look at a button to press it */}
      {vr && (
        <>
          <div className="vr-divider" aria-hidden="true" />
          {[25, 75].map((x) => (
            <span key={x} className="vr-reticle" style={{ left: `${x}%`, background: `conic-gradient(#E0A526 ${gaze * 360}deg, rgba(255,255,255,0.85) 0)` }} aria-hidden="true" />
          ))}
          <button type="button" className="vr-round vr-exit" aria-label="Exit VR" onClick={exitVr}>
            <X size={20} />
          </button>
        </>
      )}

      {vrIntro && (
        <div className="vr-intro" role="status">
          <Smartphone size={54} className="vr-phone" />
          <b>Turn your phone sideways</b>
          <span>Then place it in your VR headset. Look at a button for 2 seconds to press it.</span>
        </div>
      )}

      {ended && (
        <div className="vr-ended">
          <div className="vr-ended-card">
            <h2>Liked what you saw?</h2>
            <p>Your free 30 second preview has ended.</p>
            <div className="vr-premium">
              <div className="vr-premium-top">
                <span>
                  <Crown size={18} />
                  RootsLink Premium
                </span>
                <b>R49 / month</b>
              </div>
              <span>Full 360 tours, VR headset mode, Learn at home lessons and no booking fees</span>
              <button type="button" className="vr-gold" onClick={() => setPremiumSheet(true)}>
                Go Premium
              </button>
            </div>
            {exp.kind !== "online" && role === "visitor" && (
              <button type="button" className="exp-book" style={{ width: "100%", justifyContent: "center" }} onClick={() => navigate(`/experience/${exp.id}/book`)}>
                Book the real visit · {rand(exp.price)}
              </button>
            )}
            <button type="button" className="btn-danger-text" style={{ color: "var(--text-muted)" }} onClick={replay}>
              Watch the preview again
            </button>
          </div>
        </div>
      )}

      {premiumSheet && (
        <GoPremiumSheet
          onClose={() => setPremiumSheet(false)}
          onDone={() => {
            setPremiumSheet(false);
            setEnded(false);
            video.current?.play().catch(() => {});
          }}
        />
      )}
    </div>
  );
}