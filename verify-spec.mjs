import { readFileSync } from 'node:fs'

const target = process.argv[2] || 'index.html'
const raw = readFileSync(target, 'utf8')
const norm = raw.replace(/\s+/g, ' ')

const checks = [
  // shell
  ['<!DOCTYPE html>', raw.includes('<!DOCTYPE html>')],
  ['lang="en"', raw.includes('<html lang="en">')],
  ['charset', raw.includes('<meta charset="UTF-8">')],
  ['viewport', raw.includes('name="viewport" content="width=device-width, initial-scale=1.0"')],
  ['title', raw.includes('<title>The Statue of Laocoön</title>')],
  ['fonts import', norm.includes("@import url('https://fonts.googleapis.com/css2?family=Italiana&family=Outfit:wght@300;400;600&family=Playfair+Display:ital,wght@1,500&display=swap');")],
  ['importmap three', norm.includes('"three": "https://unpkg.com/three@0.160.0/build/three.module.js"')],
  ['importmap gltf', norm.includes('"three/examples/jsm/loaders/GLTFLoader.js": "https://unpkg.com/three@0.160.0/examples/jsm/loaders/GLTFLoader.js"')],
  ['asset base', norm.includes('const ASSET_BASE_URL = "https://api.getlayers.ai/storage/v1/object/public/public/assets/laocoon-59f84455c6";')],

  // global css
  ['reset', raw.includes('* { margin: 0; padding: 0; box-sizing: border-box; user-select: none; }')],
  ['900vh', raw.includes('min-height: 900vh;')],
  ['bg black', raw.includes('background-color: #000000;')],
  ['scrollbar ff', raw.includes('scrollbar-width: none;')],
  ['scrollbar webkit', raw.includes('::-webkit-scrollbar { display: none; width: 0; }')],
  ['cursor none body', raw.includes('cursor: none;')],
  ['cursor none all', raw.includes('* { cursor: none !important; }')],
  ['webgl fixed', norm.includes('#webgl { position: fixed; top: 0; left: 0; width: 100%; height: 100%; z-index: 1; outline: none; }')],

  // cursor
  ['inner cursor 6px', norm.includes('width: 6px; height: 6px;')],
  ['outer cursor 40px', norm.includes('width: 40px; height: 40px;')],
  ['outer transition', norm.includes('transition: width 0.3s, height 0.3s, background 0.3s;')],
  ['inner z 9999', norm.includes('z-index: 9999;')],
  ['outer z 9998', norm.includes('z-index: 9998;')],

  // container + header
  ['container padding', norm.includes('padding: 0 60px 40px 60px;')],
  ['container z10', norm.includes('z-index: 10;')],
  ['brand type', norm.includes('font-size: 14px; font-weight: 600; letter-spacing: 5px; text-transform: uppercase;')],
  ['nav link type', norm.includes('font-size: 10px; text-transform: uppercase; letter-spacing: 2px;')],
  ['nav dot', norm.includes('width: 3px; height: 3px; background: rgba(255, 255, 255, 0.2); border-radius: 50%;')],
  ['contact btn', norm.includes('padding: 10px 24px; background: #ffffff; color: #000000;')],
  ['contact radius', norm.includes('border-radius: 20px;')],
  ['nav links x4', (raw.match(/class="nav-link"/g) || []).length === 4],
  ['nav dots x3', (raw.match(/class="nav-dot"/g) || []).length === 3],

  // slides css
  ['slide bottom 12%', norm.includes('.slide { position: absolute; bottom: 12%; pointer-events: none; }')],
  ['col1', norm.includes('#slide-1 .col-1 { margin-left: 60px; width: calc(25vw - 60px); max-width: calc(25vw - 60px); }')],
  ['col2 left', norm.includes('left: calc(25vw + 40px);')],
  ['img mask', norm.includes('width: calc(25vw - 60px); aspect-ratio: 1 / 1;')],
  ['img top left', norm.includes('top: 90px; left: 60px;')],
  ['img clip', norm.includes('clip-path: inset(0 0 100% 0);')],
  ['img clip active', norm.includes('#slide-2-img.active { clip-path: inset(0 0 0 0); opacity: 1; }')],
  ['img zoom', norm.includes('transform: scale(1.15);')],
  ['slide2 title margin', norm.includes('#slide-2 .slide-title { margin-left: calc(25vw + 40px); }')],
  ['slide2 desc margin', norm.includes('margin-left: calc(50vw + 20px);')],
  ['slide3', norm.includes('left: calc(50vw + 20px);')],
  ['slide4', norm.includes('#slide-4 { left: calc(25% + 40px); max-width: 600px; }')],
  ['title 116', norm.includes('font-size: 116px;')],
  ['title color', norm.includes('color: #fff6ed;')],
  ['desc type', norm.includes('font-size: 16px; line-height: 1.7; font-weight: 300;')],
  ['desc color', norm.includes('color: #d1d5db; letter-spacing: 0.5px;')],
  ['desc rise', norm.includes('transform: translateY(30px);')],
  ['desc delay', norm.includes('transition-delay: 0.4s;')],
  ['char blur', norm.includes('filter: blur(12px);')],
  ['char rise', norm.includes('transform: translateY(50px);')],

  // grid
  ['grid-line count', (raw.match(/class="grid-line"/g) || []).length === 4 && (raw.match(/class="grid-line /g) || []).length === 1],
  ['grid-dot count', (raw.match(/class="grid-dot/g) || []).length === 10],
  ['story dash count', (raw.match(/class="story-dash"/g) || []).length === 4],
  ['progress container', raw.includes('class="grid-line story-progress-container"')],
  ['hline', norm.includes('position: fixed; top: 70px;')],
  ['grid lines inset', norm.includes('left: 40px; right: 40px;')],
  ['grid width', norm.includes('width: calc(100% - 80px); height: 100vh;')],
  ['third line', norm.includes('.grid-line:nth-child(3) { margin-top: 70px; height: calc(100vh - 70px); }')],
  ['dot 6px', norm.includes('width: 6px; height: 6px; border-radius: 50%;')],
  ['dash fill', norm.includes('.story-dash-fill { width: 100%; height: 0%; background: #ffffff; border-radius: 2px; }')],

  // canvas last
  ['canvas id', raw.includes('<canvas id="webgl"></canvas>')],

  // copy verbatim
  ['copy s1 title', raw.includes('<h2 class="slide-title">Bronze <br>and Time</h2>')],
  ['copy s1 c1', raw.includes('A timeless material holding centuries of human history. Fluid in hot flames, eternal in its form. Each curve captures a tense, dramatic moment.')],
  ['copy s1 c2', raw.includes('Born of molten fire and creative will, it stands to bridge our ancient memory and modern vision. A fluid energy frozen in still, heavy bronze.')],
  ['copy s2 title', raw.includes('<h2 class="slide-title">Marble <br>Emotion</h2>')],
  ['copy s2 desc', raw.includes('A sculpture frozen at the peak of human suffering and heroic struggle. Laocoön and his sons, bound by ruthless fate.')],
  ['copy s3 title', raw.includes('<h2 class="slide-title">Liquid Metal</h2>')],
  ['copy s3 desc', raw.includes('Art that breathes. Mesmerizing waves of liquid bronze flow through space, reflecting every contour and tensed muscle of the ancient masterpiece.')],
  ['copy s4 title', raw.includes('<h2 class="slide-title">Eternal <br>Moment</h2>')],
  ['copy s4 desc', raw.includes('Contemplating antique form through the lens of new dimensions. A classic masterpiece reborn in the currents of radiant digital matter.')],
  ['img src', raw.includes('src="https://api.getlayers.ai/storage/v1/object/public/public/assets/laocoon-59f84455c6/1.png"')],

  // scene
  ['scene', raw.includes('scene = new THREE.Scene();')],
  ['scene bg', raw.includes("scene.background = new THREE.Color('#000000');")],
  ['fog', raw.includes("scene.fog = new THREE.FogExp2('#000000', 0.01);")],
  ['camera', norm.includes('camera = new THREE.PerspectiveCamera(50, sizes.width / sizes.height, 0.1, 100);')],
  ['camera pos', norm.includes('camera.position.set(0, 0.2, 3.0);')],
  ['camera added', raw.includes('scene.add(camera);')],
  ['renderer opts', norm.includes('canvas: canvas, antialias: true, alpha: false, powerPreference: "high-performance"')],
  ['pixel ratio', raw.includes('renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));')],
  ['shadow type', raw.includes('renderer.shadowMap.type = THREE.PCFSoftShadowMap;')],
  ['tone mapping', raw.includes('renderer.toneMapping = THREE.ACESFilmicToneMapping;')],
  ['exposure', raw.includes('renderer.toneMappingExposure = 2.2;')],

  // lights
  ['ambient', raw.includes("new THREE.AmbientLight('#ffffff', 0.1)")],
  ['key', raw.includes("new THREE.SpotLight('#ffffff', 18.0)")],
  ['key pos', raw.includes('keyLight.position.set(4, 6, 3);')],
  ['key angle', raw.includes('keyLight.angle = Math.PI / 4;')],
  ['key penumbra', raw.includes('keyLight.penumbra = 0.9;')],
  ['shadow map', raw.includes('keyLight.shadow.mapSize.width = 2048;') && raw.includes('keyLight.shadow.mapSize.height = 2048;')],
  ['shadow range', raw.includes('keyLight.shadow.camera.near = 1.0;') && raw.includes('keyLight.shadow.camera.far = 15;')],
  ['shadow bias', raw.includes('keyLight.shadow.bias = -0.001;')],
  ['rim', raw.includes("new THREE.DirectionalLight('#e3f2ff', 10.0)")],
  ['rim pos', raw.includes('rimLight.position.set(-5, 3, -4);')],
  ['fill', raw.includes("new THREE.DirectionalLight('#fff3e6', 0.8)")],
  ['fill pos', raw.includes('fillLight.position.set(-2, -4, 2);')],

  // sparks
  ['spark count', raw.includes('const sparkCount = 450;')],
  ['spark box', norm.includes('const x = (Math.random() - 0.5) * 6.5;') && norm.includes('const y = (Math.random() - 0.5) * 5.0 - 0.5;')],
  ['spark orange', raw.includes('colors[i * 3] = 1.0;')],
  ['spark blue', raw.includes('colors[i * 3] = 0.55 + Math.random() * 0.15;')],
  ['spark 60/40', raw.includes('if (Math.random() < 0.6) {')],
  ['spark size', raw.includes('size: 0.025,')],
  ['spark opacity', raw.includes('opacity: 0.85,')],
  ['spark blending', raw.includes('blending: THREE.AdditiveBlending,')],
  ['spark recycle', raw.includes('positions[idx + 1] > 3.0 || Math.abs(positions[idx]) > 3.5 || Math.abs(positions[idx + 2]) > 3.5')],
  ['spark respawn', raw.includes('positions[idx + 1] = -2.5;')],

  // model
  ['bronze url', raw.includes("ASSET_BASE_URL + '/bronze_horse.glb'")],
  ['roughness', raw.includes('child.material.roughness = 0.42;')],
  ['metalness', raw.includes('child.material.metalness = 0.92;')],
  ['flat shading', raw.includes('child.material.flatShading = false;')],
  ['anisotropy', raw.includes('child.material.map.anisotropy = 16;')],
  ['scale 3.5', raw.includes('const targetScale = 3.5 / (maxDim > 0.0001 ? maxDim : 1);')],
  ['recenter', raw.includes('gltfModel.position.sub(centerScaled);')],
  ['pivot', raw.includes('modelPivot.position.y = -0.4;')],
  ['animations', raw.includes('mixer.clipAction(clip).play();')],

  // shader
  ['shader byname', raw.includes('function createBackgroundShader()')],
  ['time scale', raw.includes('float time = uTime * 0.08;')],
  ['freqs', raw.includes('float freq1 = 2.4;') && raw.includes('float freq2 = 3.2;') && raw.includes('float freq3 = 4.0;')],
  ['angles', raw.includes('float angle1 = 0.6;') && raw.includes('float angle2 = -0.7;') && raw.includes('float angle3 = 1.2;')],
  ['weights', raw.includes('float waveField = w1 * 0.50 + w2 * 0.35 + w3 * 0.15;')],
  ['deform', raw.includes('float scrollDeform = scroll * 5.0;')],
  ['bronze palette', raw.includes('vec3 c0_crest  = vec3(0.45, 0.30, 0.18);')],
  ['blue palette', raw.includes('vec3 c1_crest  = vec3(0.18, 0.35, 0.55);')],
  ['crest mult', raw.includes('color += colCrest * crest * 1.4;')],
  ['vignette', raw.includes('float vignette = 1.0 - dot(uv, uv) * 0.12;')],
  ['shader noise', raw.includes('float hash(float n) { return fract(sin(n) * 43758.5453123); }') && raw.includes('float noise(in vec3 x) {')],
  ['shader warp x', raw.includes('warpedUv.x += sin(uv.y * 2.5 + time * 0.2 + scrollDeform) * 0.35;')],
  ['shader warp y', raw.includes('warpedUv.y += cos(uv.x * 2.5 - time * 0.15 - scrollDeform * 0.8) * 0.35;')],
  ['shader warp2', raw.includes('warpedUv.x += sin(uv.y * 1.2 - time * 0.1 - scrollDeform * 1.5) * 0.25;') && raw.includes('warpedUv.y += cos(uv.x * 1.2 + time * 0.18 + scrollDeform * 1.2) * 0.25;')],
  ['shader drift', raw.includes('vec2 scrollDrift = vec2(scroll * 0.04, -scroll * 0.02);') && raw.includes('vec2 mouseShift = vec2(uMouse.x * aspect * 0.05, uMouse.y * 0.05);')],
  ['shader waves', raw.includes('float w1 = sin(dot(warpedUv, dir1) * freq1 + time * 1.0);') && raw.includes('float w2 = cos(dot(warpedUv, dir2) * freq2 - time * 1.4 + w1 * 0.4);') && raw.includes('float w3 = sin(dot(warpedUv, dir3) * freq3 + time * 1.8 + w2 * 0.5);')],
  ['shader sheen', raw.includes('float wideSheen = pow(max(0.0, 1.0 - abs(waveField - 0.1)), 2.5);') && raw.includes('float crispSpecular = pow(max(0.0, 1.0 - abs(waveField - 0.15)), 8.0);')],
  ['shader crest', raw.includes('float crest = wideSheen * 0.5 + crispSpecular * 0.9;')],
  ['shader mix', raw.includes('color = mix(color, colWave2, smoothstep(-0.6, 0.2, waveField));') && raw.includes('color = mix(color, colWave1, smoothstep(0.0, 0.8, waveField));')],
  ['plane', raw.includes('const bgGeometry = new THREE.PlaneGeometry(30, 30);')],
  ['plane pos', raw.includes('bgMesh.position.set(0.0, 0.0, -8.0);')],
  ['render order', raw.includes('bgMesh.renderOrder = -10;')],
  ['attached to camera', raw.includes('camera.add(bgMesh);')],
  ['depth flags', raw.includes('depthWrite: false,') && raw.includes('depthTest: false')],

  // loop
  ['scroll lerp', raw.includes('currentScroll += (targetScroll - currentScroll) * 0.025;')],
  ['mouse lerp', raw.includes('mouseX += (targetMouseX - mouseX) * 0.05;')],
  ['cursor lerp', raw.includes('outerCursorX += (cursorX - outerCursorX) * 0.2;')],
  ['tilt y', raw.includes('modelPivot.rotation.y = mouseX * 0.25;')],
  ['tilt x', raw.includes('modelPivot.rotation.x = mouseY * 0.15;')],
  ['speed mult', raw.includes('const speedMultiplier = 1.0 + scrollVelocity * 9.0;')],
  ['turbulence', raw.includes('const turbulence = scrollVelocity * 0.8;')],
  ['currentSway', raw.includes('const currentSway = data.swayRadius * (1.0 + turbulence * 4.0);')],
  ['phi', raw.includes('const phi = currentScroll * Math.PI * 2.0;')],
  ['cam y', raw.includes('const y = 0.35 + Math.sin(currentScroll * Math.PI) * 0.8;')],
  ['radius', raw.includes('const radius = 4.2 - Math.sin(currentScroll * Math.PI) * 0.6;')],
  ['ease', raw.includes('let transitionProgress = Math.min(1.0, currentScroll / 0.28);')],
  ['ease factor', raw.includes('let easeFactor = (Math.cos(transitionProgress * Math.PI) + 1.0) * 0.5;')],
  ['lookat offset', raw.includes('const lookAtXOffset = -0.9 * easeFactor;')],
  ['lookat', raw.includes('const targetLookAt = new THREE.Vector3(lookAtXOffset, -0.15, 0);')],
  ['cam lerp', raw.includes('camera.position.lerp(targetPos, 0.025);')],
  ['uniforms', raw.includes('shaderUniforms.uScroll.value = currentScroll;')],

  // slides + nav + dots
  ['title split delay', raw.includes('transition-delay: ${delayCounter * 0.035}s')],
  ['split br', raw.includes("text.split(/(<br\\s*\\/?>)/i)")],
  ['slide1 range', raw.includes("isActive(scroll, -0.10, 0.12)")],
  ['slide2 range', raw.includes("isActive(scroll, 0.28, 0.40)")],
  ['slide3 range', raw.includes("isActive(scroll, 0.56, 0.68)")],
  ['slide4 range', raw.includes("isActive(scroll, 0.84, 1.05)")],
  ['dash ranges', raw.includes('const start = (i - 1) * 0.25;') && raw.includes('const end = i * 0.25;')],
  ['nav targets', raw.includes('const targetScrolls = [0.0, 0.34, 0.62, 0.94];')],
  ['dot start', raw.includes('const startY = (i * 17) % 80 + 10;')],
  ['dot speed', raw.includes('let speed = 90 + (i * 55) % 180;')],
  ['dot wrap', raw.includes('y = ((y % 100) + 100) % 100;')],

  // bootstrap
  ['dom content', raw.includes("window.addEventListener('DOMContentLoaded', () => {")],
  ['boot order', norm.includes('splitTitlesIntoChars(); initScene(); createLights(); createSparks(); loadModel(); onWindowResize(); animate(); setupNavigation();')],
  ['no media query', !raw.includes('@media')],
]

const failed = checks.filter(([, ok]) => !ok)
for (const [name, ok] of checks) if (!ok) console.log('FAIL:', name)
console.log(`\n${target}: ${checks.length - failed.length}/${checks.length} checks passed`)
process.exit(failed.length ? 1 : 0)
