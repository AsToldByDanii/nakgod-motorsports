{
  const $ = (id) => document.getElementById(id);
  const EMAIL = "info@nakgodmotorsports.com";
  const TEL = "tel:+16313819639";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // Mobile menu
  const setMenu = (open) => {
    $("nav").classList.toggle("open", open);
    $("menu").setAttribute("aria-expanded", open);
  };
  $("menu").addEventListener("click", () => setMenu(!$("nav").classList.contains("open")));
  $("nav").addEventListener("click", () => setMenu(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("nav").classList.contains("open")) { setMenu(false); $("menu").focus(); }
  });

  // Service buttons preselect the service in the booking form
  const choose = (e) => { const s = e.currentTarget.dataset.service; if (s) $("service").value = s; };
  document.querySelectorAll("[data-service], #aa").forEach((a) => a.addEventListener("click", choose));

  // Sound is only ever made after the visitor presses something
  let audio;
  const getAudio = () => {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    audio = audio || new A();
    audio.resume();
    return audio;
  };

  // Rev gauge
  const IDLE = 800, MAX = 8000;
  const angle = (r) => -135 + (r / MAX) * 270;
  const at = (deg, rad) => { const a = (deg - 90) * Math.PI / 180; return [200 + rad * Math.cos(a), 200 + rad * Math.sin(a)]; };
  let marks = "";
  for (let i = 0; i <= 16; i++) {
    const d = angle(i * 500), big = i % 2 === 0, [x1, y1] = at(d, 176), [x2, y2] = at(d, big ? 150 : 162);
    marks += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${i >= 13 ? "#ff2a20" : "#fff"}" stroke-width="${big ? 6 : 3}"/>`;
    if (big) { const [x, y] = at(d, 126); marks += `<text class="n" x="${x}" y="${y + 9}">${i / 2}</text>`; }
  }
  $("ticks").innerHTML = marks;
  $("lights").innerHTML = [0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${146 + i * 18}" cy="${345}" r="6"/>`).join("");
  const lamps = [...$("lights").children];

  let rpm = IDLE, best = 0, held = false, running = false, last = 0, engine = null;
  const draw = () => {
    const shake = held && !calm.matches && rpm > 6500 ? Math.random() * 3 - 1.5 : 0;
    $("needle").style.transform = `rotate(${angle(rpm) + shake}deg)`;
    $("rpm").textContent = Math.round(rpm / 50) * 50;
    lamps.forEach((l, i) => l.setAttribute("class", rpm > 2500 + i * 750 ? (i > 4 ? "hot" : "on") : ""));
  };
  const startEngine = () => {
    if (!$("sound").checked || engine) return;
    const ac = getAudio(); if (!ac) return;
    const gain = ac.createGain(), low = ac.createBiquadFilter();
    low.type = "lowpass"; gain.gain.value = 0; low.connect(gain).connect(ac.destination);
    const osc = [1, 0.5, 1.51].map((m) => { const o = ac.createOscillator(); o.type = "sawtooth"; o.m = m; o.connect(low); o.start(); return o; });
    engine = { gain, low, osc, ac };
  };
  const stopEngine = () => {
    if (!engine) return;
    const { gain, osc, ac } = engine; engine = null;
    gain.gain.setTargetAtTime(0, ac.currentTime, 0.08);
    osc.forEach((o) => o.stop(ac.currentTime + 0.5));
  };
  const tick = (t) => {
    const dt = Math.min((t - last) / 1000, 0.05); last = t;
    rpm += held ? (MAX + 300 - rpm) * 1.5 * dt : (IDLE - rpm) * 2.6 * dt;
    rpm = Math.min(rpm, MAX);
    best = Math.max(best, rpm);
    if (engine) {
      const { osc, low, gain, ac } = engine;
      osc.forEach((o) => { o.frequency.setTargetAtTime((38 + rpm / 48) * o.m, ac.currentTime, 0.03); });
      low.frequency.setTargetAtTime(200 + rpm / 5, ac.currentTime, 0.03);
      gain.gain.setTargetAtTime($("sound").checked ? 0.05 + rpm / 90000 : 0, ac.currentTime, 0.05);
    }
    draw();
    if (held || rpm > IDLE + 30) requestAnimationFrame(tick);
    else { rpm = IDLE; running = false; draw(); stopEngine(); }
  };
  const press = () => {
    if (held) return;
    held = true; startEngine();
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
  };
  const release = () => {
    if (!held) return;
    held = false;
    const b = Math.round(best / 50) * 50;
    $("peak").textContent = `Best rev: ${b.toLocaleString("en-US")} rpm${b >= 6500 ? ". Redline! Now let's take care of your car." : ""}`;
  };
  const pedal = $("pedal");
  pedal.addEventListener("pointerdown", press);
  ["pointerup", "pointercancel", "blur"].forEach((n) => addEventListener(n, release));
  pedal.addEventListener("contextmenu", (e) => e.preventDefault());
  pedal.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); press(); } });
  pedal.addEventListener("keyup", release);
  pedal.addEventListener("blur", release);
  // Screen readers and voice control send a plain click: give those a short rev
  let lastPointer = 0;
  pedal.addEventListener("pointerup", () => { lastPointer = Date.now(); });
  pedal.addEventListener("click", () => { if (Date.now() - lastPointer > 300) { press(); setTimeout(release, 1200); } });
  draw();

  // "What's your car telling you?" picker
  const answers = [
    ["You need a tow or roadside help", "Stay with your car if it's safe to, note the nearest exit or cross street, and call us. We're available 24/7.", "towing"],
    ["Safety first, then call us", "If anyone is hurt or in danger, call 911. Once everyone is safe, call us and we'll help get your vehicle moved.", "towing"],
    ["Book an auto repair consultation", "Our skilled mechanics will diagnose what's going on and talk you through the repair. Plan on about 2 hours.", "auto-repair", "Auto repair consultation"],
    ["Book a vehicle inspection", "We've got you covered. An inspection takes about 1 hour.", "inspection", "Vehicle inspection"],
    ["Book a car sales consultation", "Get personalized help with buying or selling. Plan on about 1 hour 30 minutes.", "car-sales", "Car sales consultation"],
    ["Let's customize it", "Performance, unique features or a whole new look. Tell us your vision and we'll help bring it to life.", "customization", "Customization"],
  ];
  $("picker").addEventListener("change", (e) => {
    const [head, text, img, service] = answers[e.target.value];
    $("ah").textContent = head; $("ap").textContent = text;
    $("aimg").src = `images/${img}.webp`;
    $("aa").href = service ? "#book" : TEL;
    $("aa").textContent = service ? "Request a booking" : "Call (631) 381-9639";
    $("aa").dataset.service = service || "Towing service";
  });

  // Tow truck drives across as you scroll
  const truck = $("truck"), scene = truck.parentElement;
  let queued = false;
  const drive = () => {
    queued = false;
    const r = scene.getBoundingClientRect();
    if (r.bottom < -50 || r.top > innerHeight + 50) return;
    const p = calm.matches ? 0.5 : Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
    const x = p * (r.width - truck.offsetWidth);
    truck.style.transform = `translateX(${x}px)`;
    truck.style.setProperty("--spin", `${x * 2.6}deg`);
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(drive); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  drive();
  truck.addEventListener("click", () => {
    truck.classList.add("honk"); setTimeout(() => truck.classList.remove("honk"), 600);
    const ac = getAudio(); if (!ac) return;
    const g = ac.createGain(), t = ac.currentTime; g.connect(ac.destination);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.02);
    g.gain.setValueAtTime(0.07, t + 0.45); g.gain.linearRampToValueAtTime(0, t + 0.55);
    [311, 370, 440].forEach((f) => { const o = ac.createOscillator(); o.type = "square"; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + 0.6); });
  });

  // Booking form: builds an email in the visitor's own email app
  const now = new Date(), pad = (n) => String(n).padStart(2, "0");
  $("date").min = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  $("year").textContent = now.getFullYear();
  $("form").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = (id) => $(id).value.trim();
    const body = [
      `Service: ${v("service")}`, `Name: ${v("name")}`, `Phone: ${v("phone")}`,
      v("city") && `City: ${v("city")}`, v("car") && `Vehicle: ${v("car")}`,
      v("date") && `Preferred date: ${v("date")}`, v("message") && `\n${v("message")}`,
    ].filter(Boolean).join("\n").replace(/\r?\n/g, "\r\n");
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(`Booking request: ${v("service")}`)}&body=${encodeURIComponent(body)}`;
    $("note").textContent = `Press send in your email app to finish. If nothing opened, email ${EMAIL} or call (631) 381-9639.`;
  });

  // Gallery viewer
  const viewer = $("viewer");
  document.querySelectorAll(".grid button").forEach((b) =>
    b.addEventListener("click", () => {
      const from = b.querySelector("img"), to = viewer.querySelector("img");
      to.src = from.src; to.alt = from.alt.replace("View larger: ", "");
      viewer.showModal();
    }));
  $("close").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });
}
