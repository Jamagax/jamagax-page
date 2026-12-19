const MODELS = [
  {
    name: "Polyhedra · Teseracto",
    type: { es: "Escultura · pieza digital", en: "Sculpture · digital piece" },
    credit: { es: "Diseño: Jamagax / Eclectica", en: "Design: Jamagax / Eclectica" },
    description: { es: "Modelo paramétrico basado en simetría multidimensional, estelaciones y detalle recursivo.", en: "Parametric model based on multidimensional symmetry, stellations and recursive detail." },
    source: "jamagax_models/Escultura_Polyhedra.glb"
  },
  {
    name: "M-Size Shell",
    type: { es: "Arquitectura · impresión 3D", en: "Architecture · 3D printing" },
    credit: { es: "Diseño arquitectónico: Arq. Jacobo Ruiz", en: "Architectural design: Arch. Jacobo Ruiz" },
    description: { es: "Nuestro rol: modelo paramétrico, maqueta impresa en 3D a color, desarrollo y fabricación en acero.", en: "Our role: parametric model, full-color 3D-printed scale model, development and steel fabrication." },
    source: "jamagax_models/M-Size.glb"
  },
  {
    name: "Templo de Morfeo",
    type: { es: "Arquitectura paramétrica", en: "Parametric architecture" },
    credit: { es: "Diseño: Jamagax", en: "Design: Jamagax" },
    description: { es: "Arcos continuos y bóvedas fluidas pensadas para la luz tropical.", en: "Continuous arches and fluid vaults designed for tropical light." },
    source: "jamagax_models/TemploDeMorfeo.glb"
  },
  {
    name: "A-Frame",
    type: { es: "Sistema constructivo", en: "Building system" },
    credit: { es: "Diseño arquitectónico: Arq. Jacobo Ruiz", en: "Architectural design: Arch. Jacobo Ruiz" },
    description: { es: "Nuestro rol: modelo paramétrico y maqueta impresa en 3D a color.", en: "Our role: parametric model and full-color 3D-printed scale model." },
    source: "jamagax_models/A-Frame.glb"
  }
];

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let currentLanguage = "es";
let activeModel = 0;
let scene, camera, renderer, controls, currentObject;
let loadToken = 0;
let viewerVisible = false;

/* ---------- Idioma ---------- */
const translatable = [...document.querySelectorAll("[data-en]")].map((el) => ({ el, es: el.innerHTML, en: el.dataset.en }));
const META = {
  es: {
    title: "JAMAGAX — Geometría, código, sonido y materia",
    description: document.querySelector('meta[name="description"]').content,
    loading: "Cargando modelo",
    error: "No se pudo cargar el modelo · prueba otro"
  },
  en: {
    title: "JAMAGAX — Geometry, code, sound and matter",
    description: "JAMAGAX (Javier Martínez Gaxiola): geometer, musician, writer and computational designer. He leads Jamagax Studio, the creative studio of Dimensión N, and directs SubstraTulum. Agentic 3D modeling, synthesizers, simulators, digital twins and 20+ years of digital fabrication. Tulum, Mexico.",
    loading: "Loading model",
    error: "Model unavailable · try another"
  }
};

function setLanguage(language, persist = true) {
  currentLanguage = language === "en" ? "en" : "es";
  document.documentElement.lang = currentLanguage;
  translatable.forEach(({ el, es, en }) => { el.innerHTML = currentLanguage === "en" ? en : es; });
  document.querySelectorAll(".language-switcher button").forEach((button) => {
    const active = button.dataset.lang === currentLanguage;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  document.title = META[currentLanguage].title;
  document.querySelector('meta[name="description"]').content = META[currentLanguage].description;
  updateModelCopy(activeModel);
  if (persist) {
    localStorage.setItem("jamagax-language", currentLanguage);
    const url = new URL(window.location.href);
    url.searchParams.set("lang", currentLanguage);
    history.replaceState(null, "", url);
  }
}

document.querySelectorAll(".language-switcher button").forEach((button) => {
  button.addEventListener("click", () => setLanguage(button.dataset.lang));
});

/* ---------- Menú móvil ---------- */
const menuButton = document.querySelector(".menu-toggle");
menuButton?.addEventListener("click", () => {
  const open = document.body.classList.toggle("menu-open");
  menuButton.setAttribute("aria-expanded", String(open));
});
document.querySelectorAll(".site-nav a").forEach((link) => link.addEventListener("click", () => {
  document.body.classList.remove("menu-open");
  menuButton?.setAttribute("aria-expanded", "false");
}));

const header = document.querySelector(".site-header");
const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 24);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

document.getElementById("year").textContent = new Date().getFullYear();

/* ---------- Visor 3D ---------- */
function updateModelCopy(index) {
  const model = MODELS[index];
  document.getElementById("info-type").textContent = model.type[currentLanguage];
  document.getElementById("info-title").textContent = model.name;
  document.getElementById("info-credit").textContent = model.credit[currentLanguage];
  document.getElementById("info-desc").textContent = model.description[currentLanguage];
  document.getElementById("model-counter").textContent = `${index + 1} / ${MODELS.length}`;
}

function disposeObject(object) {
  object.traverse((child) => {
    if (!child.isMesh) return;
    child.geometry?.dispose();
    (Array.isArray(child.material) ? child.material : [child.material]).forEach((m) => m?.dispose());
  });
}

function styleObject(object) {
  const palette = [0xe8e1d3, 0xb9c9c4, 0xd9c7a6];
  let i = 0;
  object.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
    child.material = new THREE.MeshStandardMaterial({ color: palette[i++ % palette.length], roughness: .7, metalness: .05, side: THREE.DoubleSide });
  });
}

function frameObject(object) {
  const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
  object.scale.setScalar(5.4 / (Math.max(size.x, size.y, size.z) || 1));
  const bounds = new THREE.Box3().setFromObject(object);
  const center = bounds.getCenter(new THREE.Vector3());
  object.position.x -= center.x;
  object.position.z -= center.z;
  object.position.y -= bounds.min.y + 1.65;
  controls.target.set(0, -.35, 0);
  camera.position.set(7.4, 3.8, 8.8);
  controls.update();
}

function showModel(index) {
  activeModel = (index + MODELS.length) % MODELS.length;
  updateModelCopy(activeModel);
  if (!window.THREE || !scene) return;
  const token = ++loadToken;
  const loader = document.getElementById("loading-indicator");
  const label = loader.querySelector("b");
  loader.classList.remove("hidden", "error");
  label.textContent = `${META[currentLanguage].loading} · 0%`;

  new THREE.GLTFLoader().load(
    MODELS[activeModel].source,
    (gltf) => {
      if (token !== loadToken) return disposeObject(gltf.scene);
      if (currentObject) { scene.remove(currentObject); disposeObject(currentObject); }
      currentObject = gltf.scene;
      styleObject(currentObject);
      scene.add(currentObject);
      frameObject(currentObject);
      loader.classList.add("hidden");
    },
    (event) => {
      if (token === loadToken && event.total) label.textContent = `${META[currentLanguage].loading} · ${Math.min(99, Math.round(event.loaded / event.total * 100))}%`;
    },
    (error) => {
      console.error("No se pudo cargar el modelo 3D:", MODELS[activeModel].source, error);
      loader.classList.add("error");
      label.textContent = META[currentLanguage].error;
    }
  );
}

function initViewer() {
  const canvas = document.getElementById("three-canvas");
  const wrapper = canvas.parentElement;
  if (!window.THREE || !THREE.GLTFLoader || !THREE.OrbitControls) {
    wrapper.classList.add("no-webgl");
    document.getElementById("loading-indicator").classList.add("hidden");
    return;
  }

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, wrapper.clientWidth / wrapper.clientHeight, .1, 100);
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(wrapper.clientWidth, wrapper.clientHeight, false);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.autoRotate = !prefersReducedMotion;
  controls.autoRotateSpeed = .5;
  controls.minDistance = 4;
  controls.maxDistance = 22;
  controls.maxPolarAngle = Math.PI * .56;
  controls.enableZoom = true;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a2a2a, 1.4));
  const key = new THREE.DirectionalLight(0xfff4df, 2.2);
  key.position.set(6, 9, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fd6d0, .9);
  rim.position.set(-7, 3, -5);
  scene.add(rim);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(7, 64), new THREE.ShadowMaterial({ opacity: .22 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.66;
  ground.receiveShadow = true;
  scene.add(ground);

  const loop = () => {
    requestAnimationFrame(loop);
    if (!viewerVisible || document.hidden) return;
    controls.update();
    renderer.render(scene, camera);
  };
  loop();

  new ResizeObserver(() => {
    camera.aspect = wrapper.clientWidth / wrapper.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(wrapper.clientWidth, wrapper.clientHeight, false);
  }).observe(wrapper);

  showModel(activeModel);
}

document.getElementById("model-prev").addEventListener("click", () => showModel(activeModel - 1));
document.getElementById("model-next").addEventListener("click", () => showModel(activeModel + 1));

const viewerEl = document.querySelector(".viewer");
let viewerStarted = false;
new IntersectionObserver((entries) => {
  viewerVisible = entries.some((entry) => entry.isIntersecting);
  if (viewerVisible && !viewerStarted) {
    viewerStarted = true;
    initViewer();
  }
}, { rootMargin: "300px 0px" }).observe(viewerEl);

const requestedLanguage = new URLSearchParams(window.location.search).get("lang");
setLanguage(requestedLanguage || localStorage.getItem("jamagax-language") || "es", false);

/* ---------- Plataformas embebidas ---------- */
(() => {
  const frame = document.getElementById("browser-frame");
  if (!frame) return;
  const tabs = [...document.querySelectorAll(".browser-bar [role=tab]")];
  const open = document.getElementById("browser-open");
  const url = document.getElementById("browser-url");
  const loading = document.getElementById("browser-loading");
  frame.addEventListener("load", () => loading.classList.add("hidden"));

  function select(tab) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", String(on));
    });
    open.href = tab.dataset.src;
    url.textContent = tab.dataset.url;
    frame.title = tab.dataset.title;
    if (frame.dataset.started) {
      loading.classList.remove("hidden");
      frame.src = tab.dataset.src;
    }
  }
  tabs.forEach((tab) => tab.addEventListener("click", () => {
    frame.dataset.started = "1";
    select(tab);
  }));

  new IntersectionObserver((entries, observer) => {
    if (!entries[0].isIntersecting) return;
    frame.dataset.started = "1";
    select(tabs.find((t) => t.classList.contains("active")) || tabs[0]);
    observer.disconnect();
  }, { rootMargin: "200px 0px" }).observe(frame);
})();
