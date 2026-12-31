// globe-trotteur.js - un globe qui flotte dans le paysage 3D et mène au quiz « Globe-trotteur » (quizz/).
// Il se greffe sur la scène par le système de modules de portefolio.min.js, sans le modifier.
"use strict";
(function () {
  const paysage = (window.paysage3d = window.paysage3d || {});
  (paysage.modules = paysage.modules || []).push({ nom: "globe-trotteur", ordre: 90, creer });

  const LIEN = "quizz/";

  // Une mappemonde stylisée : océan, quadrillage, terres aux couleurs du quiz.
  function carte(THREE) {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 512;
    const x = c.getContext("2d");
    const mer = x.createLinearGradient(0, 0, 0, 512);
    mer.addColorStop(0, "#2f6fd0");
    mer.addColorStop(0.5, "#1f52ad");
    mer.addColorStop(1, "#173f8c");
    x.fillStyle = mer;
    x.fillRect(0, 0, 1024, 512);
    x.strokeStyle = "rgba(255,255,255,.16)";
    x.lineWidth = 2;
    for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo(i * 1024 / 12, 0); x.lineTo(i * 1024 / 12, 512); x.stroke(); }
    for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(0, i * 512 / 6); x.lineTo(1024, i * 512 / 6); x.stroke(); }
    const teintes = ["#f2c14e", "#6fcf97", "#eb6f8e", "#a78bfa", "#f2994a", "#9ccc65", "#4fc3a1"];
    let graine = 20270101;
    const alea = () => { graine = (graine * 1664525 + 1013904223) >>> 0; return graine / 4294967296; };
    // Chaque continent : un centre, une taille, découpé en « pays » colorés.
    const continents = [[160, 150, 120, 95], [250, 340, 75, 110], [500, 130, 85, 65], [540, 300, 90, 115], [740, 160, 170, 100], [860, 360, 80, 55], [60, 400, 55, 35], [980, 120, 60, 50], [390, 230, 45, 40], [660, 380, 50, 45]];
    for (const [cx, cy, rx, ry] of continents) {
      const pays = 5 + Math.floor(alea() * 3);
      for (let k = 0; k < pays; k++) {
        const px = cx + (alea() - 0.5) * rx * 1.1, py = cy + (alea() - 0.5) * ry * 1.1;
        const r = (0.5 + alea() * 0.3) * Math.min(rx, ry);
        x.beginPath();
        const n = 11;
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * Math.PI * 2, d = r * (0.72 + alea() * 0.5);
          const qx = px + Math.cos(a) * d * (rx / Math.min(rx, ry)) * 0.8, qy = py + Math.sin(a) * d * (ry / Math.min(rx, ry)) * 0.8;
          if (i === 0) x.moveTo(qx, qy); else x.lineTo(qx, qy);
        }
        x.closePath();
        x.fillStyle = teintes[Math.floor(alea() * teintes.length)];
        x.fill();
        x.strokeStyle = "rgba(20,30,70,.75)";
        x.lineWidth = 3;
        x.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  // Lumière et ombre peintes sur un disque : le globe garde son relief sans dépendre des lampes de la scène.
  function voile(THREE, dessin) {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    dessin(c.getContext("2d"));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function etiquette(THREE) {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 224;
    const x = c.getContext("2d");
    const r = 56;
    x.beginPath();
    x.roundRect(8, 8, 752, 208, r);
    x.fillStyle = "rgba(18,26,60,.92)";
    x.fill();
    x.lineWidth = 6;
    x.strokeStyle = "#ffd65a";
    x.stroke();
    x.textAlign = "center";
    x.fillStyle = "#ffffff";
    x.font = "700 78px Georgia, 'Times New Roman', serif";
    x.fillText("Globe-trotteur", 384, 100);
    x.fillStyle = "#ffd65a";
    x.font = "600 46px system-ui, -apple-system, 'Segoe UI', sans-serif";
    x.fillText("Jouer au quiz  →", 384, 172);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function creer(ctx) {
    const { THREE, scene, camera, mount, isCoarse } = ctx;
    const groupe = new THREE.Group();
    groupe.renderOrder = 900;
    const toujours = { depthTest: false, depthWrite: false, fog: false, transparent: true };

    const halo = new THREE.Sprite(new THREE.SpriteMaterial(Object.assign({
      map: voile(THREE, (x) => {
        const g = x.createRadialGradient(128, 128, 60, 128, 128, 128);
        g.addColorStop(0, "rgba(120,180,255,.75)");
        g.addColorStop(0.55, "rgba(120,180,255,.28)");
        g.addColorStop(1, "rgba(120,180,255,0)");
        x.fillStyle = g;
        x.fillRect(0, 0, 256, 256);
      }),
    }, toujours)));
    halo.scale.set(3.1, 3.1, 1);
    halo.renderOrder = 900;
    groupe.add(halo);

    // La sphère porte son propre éclairage (lumière en haut à gauche, bord assombri) : il la suit
    // exactement, même déformée par la perspective sur le côté de l'image.
    const boule = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({
      uniforms: { carte: { value: carte(THREE) } },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormale;
        varying vec3 vRegard;
        void main() {
          vUv = uv;
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          vNormale = normalize(normalMatrix * normal);
          vRegard = normalize(-p.xyz);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        uniform sampler2D carte;
        varying vec2 vUv;
        varying vec3 vNormale;
        varying vec3 vRegard;
        void main() {
          vec3 n = normalize(vNormale);
          float face = clamp(dot(n, normalize(vRegard)), 0.0, 1.0);
          float jour = clamp(dot(n, normalize(vec3(-0.5, 0.55, 0.67))), 0.0, 1.0);
          vec3 c = texture2D(carte, vUv).rgb * (0.5 + 0.62 * jour);
          c *= 0.42 + 0.58 * smoothstep(0.0, 0.55, face);
          c += vec3(0.25, 0.45, 0.9) * pow(1.0 - face, 3.0) * 0.5;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
      depthTest: false, depthWrite: false, fog: false,
    }));
    boule.rotation.z = 0.41; // l'inclinaison de la Terre
    boule.renderOrder = 901;
    const axe = new THREE.Group();
    axe.add(boule);
    groupe.add(axe);

    const panneau = new THREE.Sprite(new THREE.SpriteMaterial(Object.assign({ map: etiquette(THREE) }, toujours)));
    panneau.scale.set(3.3, 3.3 * 224 / 768, 1);
    panneau.position.set(0, -1.72, 0);
    panneau.renderOrder = 903;
    groupe.add(panneau);

    scene.add(groupe);

    const DISTANCE = 40;
    const place = new THREE.Vector3();
    const viseur = new THREE.Raycaster();
    const pointeur = new THREE.Vector2();
    let survol = false, grossi = 1;

    function animer(dt, t) {
      // Le globe suit la caméra : toujours au même endroit de l'image, côté droit, à l'écart du texte.
      camera.updateMatrixWorld();
      const haut = Math.tan((camera.fov * Math.PI) / 360) * DISTANCE, large = haut * camera.aspect;
      const etroit = isCoarse || camera.aspect < 1.15;
      const taille = haut * (etroit ? 0.17 : 0.23);
      place.set(etroit ? 0 : large * 0.5, etroit ? haut * 0.5 : haut * 0.12 + Math.sin(t * 0.9) * haut * 0.018, -DISTANCE).applyMatrix4(camera.matrixWorld);
      groupe.position.copy(place);
      groupe.quaternion.copy(camera.quaternion);
      grossi += ((survol ? 1.12 : 1) - grossi) * Math.min(1, dt * 9);
      groupe.scale.setScalar(taille * grossi);
      boule.rotation.y = t * 0.32;
    }

    // Le canevas est derrière le texte de la page : on écoute la fenêtre et on vise le globe à la main.
    function vise(e) {
      const cadre = mount.getBoundingClientRect();
      if (e.clientX < cadre.left || e.clientX > cadre.right || e.clientY < cadre.top || e.clientY > cadre.bottom) return false;
      if (e.target && e.target.closest && e.target.closest("a, button, input, nav")) return false;
      pointeur.set(((e.clientX - cadre.left) / cadre.width) * 2 - 1, 1 - ((e.clientY - cadre.top) / cadre.height) * 2);
      viseur.setFromCamera(pointeur, camera);
      return viseur.intersectObjects([boule, panneau], false).length > 0;
    }
    window.addEventListener("pointermove", (e) => {
      const dessus = vise(e);
      if (dessus !== survol) {
        survol = dessus;
        document.documentElement.style.cursor = dessus ? "pointer" : "";
      }
    }, { passive: true });
    window.addEventListener("click", (e) => { if (vise(e)) window.location.href = LIEN; });

    return { animer };
  }
})();
