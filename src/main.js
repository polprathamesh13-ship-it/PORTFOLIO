import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import './style.css';

gsap.registerPlugin(ScrollTrigger);

const range = document.querySelector('#process-range');
const process = document.querySelector('.process__visual');

range.addEventListener('input', (event) => {
  process.style.setProperty('--sketch-opacity', 1 - Number(event.target.value) / 100);
});

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const filmMode = new URLSearchParams(window.location.search).has('film');
const sections = [...document.querySelectorAll('.hero, #projects, #process, #journey, #contact')];
const sectionGuides = sections.slice(0, -1).map((section, index) => {
  const destination = sections[index + 1];
  const guide = document.createElement('a');
  guide.className = 'section-scroll-guide';
  guide.href = `#${destination.id}`;
  guide.setAttribute('aria-label', 'Scroll to the next section');
  guide.setAttribute('aria-hidden', 'true');
  guide.tabIndex = -1;

  const label = document.createElement('span');
  label.textContent = 'SCROLL TO EXPLORE';
  const arrow = document.createElement('span');
  arrow.className = 'section-scroll-guide__arrow';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = '↓';
  guide.append(label, arrow);
  section.append(guide);

  guide.addEventListener('click', (event) => {
    event.preventDefault();
    if (filmMode) return;
    if (scrollController) {
      scrollController.scrollTo(destination, { duration: .85 });
    } else {
      destination.scrollIntoView({ behavior: 'auto' });
    }
  });
  return guide;
});
const backToTop = document.querySelector('.contact__backtop a');
backToTop.classList.add('section-scroll-guide--top');
backToTop.setAttribute('aria-label', 'Back to top');
const backToTopLabel = document.createElement('span');
backToTopLabel.textContent = 'BACK TO TOP';
const backToTopArrow = document.createElement('span');
backToTopArrow.className = 'section-scroll-guide__arrow';
backToTopArrow.setAttribute('aria-hidden', 'true');
backToTopArrow.textContent = '↑';
backToTop.replaceChildren(backToTopLabel, backToTopArrow);
let scrollController;
let guideUpdateQueued = false;
const updateSectionGuides = () => {
  const activationLine = window.innerHeight * .5;
  let activeIndex = 0;
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top <= activationLine) activeIndex = index;
  });
  sectionGuides.forEach((guide, index) => {
    const isActive = index === activeIndex;
    guide.classList.toggle('is-active', isActive);
    guide.setAttribute('aria-hidden', String(!isActive));
    guide.tabIndex = isActive ? 0 : -1;
  });
};
if (!filmMode) {
  backToTop.addEventListener('click', (event) => {
    event.preventDefault();
    if (scrollController) {
      scrollController.scrollTo(sections[0], { duration: .85 });
    } else {
      sections[0].scrollIntoView({ behavior: 'auto' });
    }
  });
}
const scheduleGuideUpdate = () => {
  if (guideUpdateQueued) return;
  guideUpdateQueued = true;
  window.requestAnimationFrame(() => {
    guideUpdateQueued = false;
    updateSectionGuides();
  });
};
window.addEventListener('scroll', scheduleGuideUpdate, { passive: true });
window.addEventListener('resize', scheduleGuideUpdate, { passive: true });
document.body.classList.toggle('film-mode', filmMode);
updateSectionGuides();
document.fonts.ready.then(scheduleGuideUpdate);

if (!reducedMotion) {
  const brushColors = ['#790b13', '#bd777d', '#bd9167', '#2b1416', '#790b13'];
  const strokeFontRequest = fetch('/data/bebas-neue-strokes.json').then((response) => {
    if (!response.ok) {
      throw new Error(`Could not load Bebas Neue stroke data (${response.status}).`);
    }
    return response.json();
  });
  const brushWidth = 104;
  const brushHeight = 23;
  const paintLayers = [...document.querySelectorAll(
    '[data-paint-background], [data-paint-band], [data-paint-frame], [data-paint-image]',
  )];
  const status = document.createElement('div');
  status.className = 'paint-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.innerHTML = `
    <span class="paint-status__activity"><i class="paint-status__dot"></i><span data-active-brushes>0 brushes painting</span></span>
    <span data-layer-count>0 / ${paintLayers.length} layers</span>
    <span class="paint-status__progress"><span></span></span>
  `;
  document.body.append(status);

  const activeLabel = status.querySelector('[data-active-brushes]');
  const layerLabel = status.querySelector('[data-layer-count]');
  const progressBar = status.querySelector('.paint-status__progress span');
  const brushes = brushColors.map((color, index) => {
    const brush = document.createElement('div');
    brush.className = 'paint-brush';
    brush.style.setProperty('--paint-color', color);
    brush.setAttribute('aria-hidden', 'true');
    brush.innerHTML = `
      <svg viewBox="0 0 152 34" role="presentation">
        <defs>
          <linearGradient id="ferrule-${index}" x1="0" x2="1">
            <stop offset="0" stop-color="#807b72" />
            <stop offset=".32" stop-color="#eee6d4" />
            <stop offset=".68" stop-color="#a9a194" />
            <stop offset="1" stop-color="#615b55" />
          </linearGradient>
        </defs>
        <path d="M46 11 143 15q8 1 7 6t-8 6L45 24q-4-6 1-13Z" fill="#a96e43" stroke="#633b29" stroke-width="1.5" />
        <path d="m59 14 70 2m-72 4 78 1" fill="none" stroke="#d8a77c" stroke-linecap="round" stroke-width="1.4" />
        <path d="m35 7 15 2 1 18-16 2-4-5 2-6-2-4 4-7Z" fill="url(#ferrule-${index})" stroke="#625d55" stroke-width="1.4" />
        <path d="m35 10-24-1-5 4 3 3-5 4 5 3-3 4 8 4 23-4q-5-8 1-17Z" fill="var(--paint-color)" stroke="#382528" stroke-width="1.5" stroke-linejoin="round" />
        <path d="M8 14 31 15M7 21l24 1M11 27l20-2" fill="none" stroke="rgba(255,240,220,.48)" stroke-width="1" />
      </svg>
    `;
    document.body.append(brush);
    return brush;
  });

  const lenis = new Lenis({
    duration: .85,
    smoothWheel: true,
    wheelMultiplier: 0.9,
  });
  scrollController = lenis;
  let cameraFollowingPaint = false;
  let cameraScrollTarget = null;
  let cameraScrollResolve = null;
  const finishCameraScroll = () => {
    const resolve = cameraScrollResolve;
    cameraScrollResolve = null;
    cameraScrollTarget = null;
    resolve?.();
  };
  const scrollCameraTo = (target, duration = .45) => new Promise((resolve) => {
    if (Math.abs(target - lenis.animatedScroll) < 40) {
      resolve();
      return;
    }
    cameraScrollTarget = target;
    cameraScrollResolve = resolve;
    lenis.scrollTo(target, {
      duration,
      easing: (progress) => 1 - (1 - progress) ** 3,
      force: true,
      userData: { initiator: 'paint-follow' },
      onComplete: finishCameraScroll,
    });
  });
  const getBrushGroupScrollDelta = (brushRects) => {
    if (!brushRects.length) return 0;
    const viewportHeight = window.innerHeight;
    const safeMargin = Math.max(36, viewportHeight * .08);
    const groupTop = Math.min(...brushRects.map((rect) => rect.top));
    const groupBottom = Math.max(...brushRects.map((rect) => rect.bottom));
    if (groupBottom - groupTop <= viewportHeight - safeMargin * 2) {
      if (groupTop < safeMargin) return groupTop - safeMargin;
      if (groupBottom > viewportHeight - safeMargin) {
        return groupBottom - (viewportHeight - safeMargin);
      }
      return 0;
    }
    const centers = brushRects
      .map((rect) => rect.top + rect.height / 2)
      .sort((a, b) => a - b);
    const medianY = centers[Math.floor(centers.length / 2)];
    return medianY < safeMargin || medianY > viewportHeight - safeMargin
      ? medianY - viewportHeight * .52
      : 0;
  };
  const pendingFocusBrushes = new Set();
  let focusQueueRunning = false;
  let focusQueue = Promise.resolve();
  const focusBrushesBeforePaint = (laneBrushes) => {
    laneBrushes.forEach((brush) => pendingFocusBrushes.add(brush));
    if (!focusQueueRunning) {
      focusQueueRunning = true;
      focusQueue = Promise.resolve().then(async () => {
        while (pendingFocusBrushes.size) {
          const pendingBrushes = [...pendingFocusBrushes];
          pendingFocusBrushes.clear();
          const scrollDelta = getBrushGroupScrollDelta(
            pendingBrushes.map((brush) => brush.getBoundingClientRect()),
          );
          if (Math.abs(scrollDelta) < 40) continue;
          const target = Math.max(0, Math.min(lenis.limit, lenis.animatedScroll + scrollDelta));
          await scrollCameraTo(target);
        }
      }).finally(() => {
        focusQueueRunning = false;
      });
    }
    return focusQueue;
  };
  const updatePaintCamera = () => {
    if (!cameraFollowingPaint || cameraScrollTarget !== null) return;
    const brushRects = brushes.flatMap((brush) => {
      const style = getComputedStyle(brush);
      if (style.visibility === 'hidden' || Number.parseFloat(style.opacity) < .05) return [];
      return [brush.getBoundingClientRect()];
    });
    const scrollDelta = getBrushGroupScrollDelta(brushRects);
    if (Math.abs(scrollDelta) < 40) return;
    const target = Math.max(0, Math.min(lenis.limit, lenis.animatedScroll + scrollDelta));
    void scrollCameraTo(target);
  };
  if (filmMode) {
    window.history.scrollRestoration = 'manual';
    lenis.scrollTo(0, { immediate: true });
    lenis.stop();
  }
  lenis.on('scroll', (instance) => {
    ScrollTrigger.update();
    if (cameraScrollTarget !== null && instance.userData?.initiator !== 'paint-follow') {
      finishCameraScroll();
    }
  });
  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
    updatePaintCamera();
  });
  gsap.ticker.lagSmoothing(0);

  let activeBrushes = 0;
  let paintedLayers = 0;
  let allPainted = false;
  let backToTopReached = false;
  let merging = false;

  const updateStatus = () => {
    activeLabel.textContent = `${activeBrushes} brushes painting`;
    layerLabel.textContent = `${paintedLayers} / ${paintLayers.length} layers`;
    progressBar.style.transform = `scaleX(${paintedLayers / paintLayers.length})`;
  };

  const jitter = (seed, point) => Math.sin(seed * 47 + point * 13.7) * 1.45;
  const lineClip = (progresses, lines, seed) => {
    if (progresses.every((progress) => progress <= 0)) {
      return 'polygon(0 0, 0 0, 0 100%, 0 100%)';
    }
    const points = [[0, 0]];
    for (let point = 0; point <= lines; point += 1) {
      const y = point / lines * 100;
      const progress = progresses[Math.min(point, lines - 1)];
      const x = progress <= 0
        ? 0
        : progress >= 1
          ? 100
          : Math.max(0, Math.min(100, progress * 100 + jitter(seed, point) * .45));
      points.push([x, y]);
    }
    points.push([0, 100]);
    return `polygon(${points.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(',')})`;
  };

  const laneSpeedMultipliers = [1, .94, 1.06, .98, 1.02];
  const positionPaintLanes = (target, progress, laneBrushes, lines, seed) => {
    const rect = target.getBoundingClientRect();
    const values = progress.map((lane) => lane.value);
    target.style.clipPath = lineClip(values, lines, seed);
    laneBrushes.forEach((brush, index) => gsap.set(brush, {
      left: rect.left + rect.width * values[index] - 2,
      top: rect.top + rect.height * (index + .5) / lines - brushHeight / 2,
      rotation: 180,
    }));
  };
  const startPaintLanes = async (target, laneBrushes, lines) => {
    let rect = target.getBoundingClientRect();
    laneBrushes.forEach((brush, index) => {
      gsap.set(brush, {
        autoAlpha: 0,
        left: rect.left - 60 - index * 10,
        top: rect.top + rect.height * (index + .5) / lines - brushHeight / 2,
        rotation: 180,
      });
    });
    await focusBrushesBeforePaint(laneBrushes);
    rect = target.getBoundingClientRect();
    laneBrushes.forEach((brush, index) => {
      gsap.set(brush, {
        autoAlpha: 1,
        left: rect.left - 60 - index * 10,
        top: rect.top + rect.height * (index + .5) / lines - brushHeight / 2,
        rotation: 180,
      });
    });
  };
  const animatePaintLanes = (timeline, target, progress, laneBrushes, lines, seed, duration, onUpdate) => {
    progress.forEach((lane, index) => {
      timeline.to(lane, {
        value: 1,
        duration: duration * laneSpeedMultipliers[index],
        ease: 'none',
        onUpdate: () => {
          positionPaintLanes(target, progress, laneBrushes, lines, seed);
          onUpdate?.();
        },
      }, index === 0 ? '>' : '<');
    });
  };

  const wrapHeadingCharacters = (heading) => {
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);

    for (const textNode of textNodes) {
      const fragment = document.createDocumentFragment();
      for (const character of textNode.nodeValue) {
        if (/\s/u.test(character)) {
          fragment.append(document.createTextNode(character));
          continue;
        }
        const span = document.createElement('span');
        span.className = 'stroke-source-char';
        span.textContent = character;
        fragment.append(span);
      }
      textNode.replaceWith(fragment);
    }
    return [...heading.querySelectorAll('.stroke-source-char')];
  };

  const paintLetterHeading = async (heading, brushPool) => {
    const computed = getComputedStyle(heading);
    const fontSize = parseFloat(computed.fontSize);
    await document.fonts.load(`400 ${fontSize}px "Bebas Neue"`);
    const strokeFont = await strokeFontRequest;
    const isHeroWord = heading.matches('.hero__wordmark, #hero-title');
    let scale = fontSize / strokeFont.unitsPerEm;
    let lineHeight = parseFloat(computed.lineHeight) || fontSize * 1.2;
    let baselineOffset;
    const letters = wrapHeadingCharacters(heading);
    let headingRect = heading.getBoundingClientRect();
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const svgId = `letter-overlay-${Math.random().toString(36).slice(2)}`;
    svg.setAttribute('class', 'letter-overlay');
    svg.setAttribute('viewBox', `0 0 ${headingRect.width} ${headingRect.height}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');

    const defs = document.createElementNS(svg.namespaceURI, 'defs');
    const filter = document.createElementNS(svg.namespaceURI, 'filter');
    filter.setAttribute('id', svgId);
    filter.setAttribute('x', '-12%');
    filter.setAttribute('y', '-12%');
    filter.setAttribute('width', '124%');
    filter.setAttribute('height', '124%');
    const turbulence = document.createElementNS(svg.namespaceURI, 'feTurbulence');
    turbulence.setAttribute('type', 'fractalNoise');
    turbulence.setAttribute('baseFrequency', '.055');
    turbulence.setAttribute('numOctaves', '2');
    turbulence.setAttribute('seed', String(Math.floor(Math.random() * 1000)));
    turbulence.setAttribute('result', 'wet-edge');
    const displacement = document.createElementNS(svg.namespaceURI, 'feDisplacementMap');
    displacement.setAttribute('in', 'SourceGraphic');
    displacement.setAttribute('in2', 'wet-edge');
    displacement.setAttribute('scale', '5');
    displacement.setAttribute('xChannelSelector', 'R');
    displacement.setAttribute('yChannelSelector', 'G');
    filter.append(turbulence, displacement);
    defs.append(filter);
    svg.append(defs);

    const glyphEntries = letters.map((source) => {
      const character = source.textContent;
      const glyph = strokeFont.glyphs[character];
      if (!glyph) {
        throw new Error(`Missing Bebas Neue stroke data for ${JSON.stringify(character)}.`);
      }
      const ink = document.createElementNS(svg.namespaceURI, 'g');
      ink.setAttribute('filter', `url(#${svgId})`);
      let strokes = glyph.strokes;
      if (character === 'P' && glyph.strokes.length === 2) {
        const [bowl, lowerStem] = glyph.strokes;
        const junctionIndex = bowl.points.findIndex(([x, y]) => (
          x === lowerStem.points[0][0] && y === lowerStem.points[0][1]
        ));
        if (junctionIndex >= 0 && junctionIndex + 1 < bowl.points.length) {
          strokes = [
            { ...lowerStem, points: [bowl.points[junctionIndex + 1], ...lowerStem.points.slice(1)] },
            { ...bowl, points: bowl.points.slice(0, junctionIndex + 1) },
          ];
        }
      }
      const paths = strokes.map((stroke) => {
        const path = document.createElementNS(svg.namespaceURI, 'path');
        const points = stroke.points;
        const pathData = points.length === 1
          ? `M ${points[0][0]} ${points[0][1]} L ${points[0][0] + 2} ${points[0][1]}`
          : `M ${points.map(([x, y]) => `${x} ${y}`).join(' L ')}`;
        path.setAttribute('d', pathData);
        path.setAttribute('stroke', getComputedStyle(source).color);
        path.setAttribute('stroke-width', String(strokeFont.unitsPerEm * .062));
        path.setAttribute('stroke-dasharray', '1 1');
        path.setAttribute('stroke-dashoffset', '1');
        ink.append(path);
        return { path };
      });
      svg.append(ink);
      return { source, glyph, ink, paths };
    });

    gsap.set(heading, { clipPath: 'polygon(0 0, 0 0, 0 0)' });
    heading.append(svg);
    const syncHeadingGeometry = () => {
      const currentStyle = getComputedStyle(heading);
      const currentFontSize = parseFloat(currentStyle.fontSize);
      headingRect = heading.getBoundingClientRect();
      lineHeight = parseFloat(currentStyle.lineHeight) || currentFontSize * 1.2;
      scale = currentFontSize / strokeFont.unitsPerEm;
      const fontBox = strokeFont.metrics.ascent - strokeFont.metrics.descent;
      baselineOffset = (lineHeight - fontBox * scale) / 2 + strokeFont.metrics.ascent * scale;
      svg.setAttribute('viewBox', `0 0 ${headingRect.width} ${headingRect.height}`);
      glyphEntries.forEach(({ source, glyph, ink }) => {
        const sourceRect = source.getBoundingClientRect();
        const sourceLineTop = sourceRect.top + (sourceRect.height - lineHeight) / 2;
        const originX = sourceRect.left - headingRect.left + glyph.origin[0] * scale;
        const originY = sourceLineTop - headingRect.top + baselineOffset + glyph.origin[1] * scale;
        ink.setAttribute('transform', `translate(${originX} ${originY}) scale(${scale})`);
      });
    };
    syncHeadingGeometry();
    glyphEntries.forEach(({ paths }) => {
      paths.forEach(({ path }) => {
        const length = path.getTotalLength();
        path.setAttribute('stroke-dasharray', `${length} ${length}`);
        path.setAttribute('stroke-dashoffset', String(length));
      });
    });
    gsap.set(heading, { visibility: 'visible', clipPath: 'none' });
    const resizeObserver = new ResizeObserver(syncHeadingGeometry);
    resizeObserver.observe(heading);

    const moveBrushToPath = (brush, path, distance) => {
      const length = path.getTotalLength();
      const point = path.getPointAtLength(distance);
      const tangentDistance = Math.min(8, length);
      const tangentPoint = path.getPointAtLength(
        distance < length ? Math.min(length, distance + tangentDistance) : Math.max(0, distance - tangentDistance),
      );
      const matrix = path.getScreenCTM();
      const x = matrix.a * point.x + matrix.c * point.y + matrix.e;
      const y = matrix.b * point.x + matrix.d * point.y + matrix.f;
      const tangentX = matrix.a * tangentPoint.x + matrix.c * tangentPoint.y + matrix.e;
      const tangentY = matrix.b * tangentPoint.x + matrix.d * tangentPoint.y + matrix.f;
      const angle = Math.atan2(tangentY - y, tangentX - x) * 180 / Math.PI + 180;
      gsap.set(brush, {
        left: x - brushWidth * .04,
        top: y - brushHeight / 2,
        rotation: angle,
      });
    };

    const paintGlyphEntries = async () => {
      for (const entry of glyphEntries) {
        for (let index = 0; index < entry.paths.length; index += brushPool.length) {
          const strokeBatch = entry.paths.slice(index, index + brushPool.length);
          const strokeBrushes = brushPool.slice(0, strokeBatch.length);
          strokeBatch.forEach(({ path }, brushIndex) => {
            moveBrushToPath(strokeBrushes[brushIndex], path, 0);
          });
          await focusBrushesBeforePaint(strokeBrushes);
          activeBrushes += strokeBatch.length;
          updateStatus();
          await Promise.all(strokeBatch.map(({ path }, brushIndex) => {
            const brush = brushPool[brushIndex];
            const length = path.getTotalLength();
            moveBrushToPath(brush, path, 0);
            const startLeft = parseFloat(gsap.getProperty(brush, 'left'));
            const startTop = parseFloat(gsap.getProperty(brush, 'top'));
            const progress = { value: 0 };
            const cssLength = length * scale;
            const speed = isHeroWord ? 3600 : 5600;
            const duration = Math.min(
              isHeroWord ? .045 : .035,
              Math.max(isHeroWord ? .0175 : .0125, cssLength / speed),
            );

            gsap.set(brush, { autoAlpha: 1, left: startLeft - 60, top: startTop - 24 });
            return new Promise((resolve) => {
              gsap.timeline({
                onComplete: () => {
                  path.setAttribute('stroke-dashoffset', '0');
                  gsap.set(brush, { autoAlpha: 0 });
                  activeBrushes -= 1;
                  updateStatus();
                  resolve();
                },
              })
                .to(brush, {
                  left: startLeft,
                  top: startTop,
                  duration: isHeroWord ? .0175 : .01,
                  ease: 'power2.out',
                })
                .to(progress, {
                  value: 1,
                  duration,
                  ease: 'none',
                  onUpdate: () => {
                    path.setAttribute('stroke-dashoffset', String(length * (1 - progress.value)));
                    moveBrushToPath(brush, path, length * progress.value);
                  },
                });
            });
          }));
        }

        gsap.to(entry.source, { opacity: 1, duration: .035, ease: 'none' });
        await gsap.to(entry.ink, { opacity: 0, duration: .03, ease: 'none' });
      }
    };
    try {
      await paintGlyphEntries();
    } finally {
      resizeObserver.disconnect();
    }

    gsap.set(heading, { clipPath: 'none', visibility: 'visible' });
    paintedLayers += 1;
    updateStatus();
  };

  const paintBackground = async (target, laneBrushes) => {
    const seed = Math.random();
    const duration = Math.min(.3, Math.max(.16, window.innerWidth / 4800));
    const lines = laneBrushes.length;
    const progress = laneBrushes.map(() => ({ value: 0 }));
    gsap.set(target, { clipPath: lineClip(progress.map((lane) => lane.value), lines, seed) });
    await startPaintLanes(target, laneBrushes, lines);
    const rect = target.getBoundingClientRect();
    activeBrushes += laneBrushes.length;
    updateStatus();

    return new Promise((resolve) => {
      const timeline = gsap.timeline({
        onComplete: () => {
          gsap.set(target, { clipPath: 'none' });
          gsap.set(laneBrushes, { autoAlpha: 0 });
          activeBrushes -= laneBrushes.length;
          paintedLayers += 1;
          updateStatus();
          resolve();
        },
      });
      timeline.to(laneBrushes, {
        left: rect.left - 2,
        duration: .035,
        ease: 'power2.out',
      });
      animatePaintLanes(timeline, target, progress, laneBrushes, lines, seed, duration);
    });
  };

  const paintBand = async (target, laneBrushes) => {
    const seed = Math.random();
    const drop = target.hasAttribute('data-paint-drop');
    const lines = laneBrushes.length;
    const strokeDuration = Math.min(.22, Math.max(.1, target.getBoundingClientRect().width / 8750));
    const counter = target.querySelector('[data-count]');
    const counterTarget = counter ? Number(counter.dataset.count) : 0;
    const counterDigits = counter?.textContent.trim().length ?? 0;
    const progress = laneBrushes.map(() => ({ value: 0 }));

    gsap.set(target, { clipPath: lineClip(progress.map((lane) => lane.value), lines, seed) });
    gsap.set(target, {
      visibility: 'visible',
      ...(drop ? { y: -48, rotation: 11, opacity: 1 } : {}),
    });
    if (counter) counter.textContent = '0'.repeat(counterDigits);
    await startPaintLanes(target, laneBrushes, lines);
    const rect = target.getBoundingClientRect();
    activeBrushes += laneBrushes.length;
    updateStatus();

    return new Promise((resolve) => {
      const timeline = gsap.timeline({
        onComplete: () => {
          gsap.set(target, { clipPath: 'none', visibility: 'visible' });
          gsap.set(laneBrushes, { autoAlpha: 0 });
          activeBrushes -= laneBrushes.length;
          paintedLayers += 1;
          updateStatus();
          resolve();
        },
      });
      timeline.to(laneBrushes, {
        left: rect.left - 2,
        duration: .035,
        ease: 'power2.out',
      });

      if (drop) {
        timeline.to(target, { y: 0, rotation: 4, duration: .12, ease: 'bounce.out' }, '<');
      }

      const updateCounter = () => {
        if (counter) {
          const averageProgress = progress.reduce((sum, lane) => sum + lane.value, 0) / lines;
          const count = Math.floor(averageProgress * counterTarget);
          counter.textContent = String(count).padStart(counterDigits, '0');
        }
      };
      animatePaintLanes(timeline, target, progress, laneBrushes, lines, seed, strokeDuration, updateCounter);
    });
  };

  const paintTarget = (target, laneBrushes) => {
    if (target.hasAttribute('data-stroke-heading')) {
      return paintLetterHeading(target, laneBrushes);
    }
    return target.hasAttribute('data-paint-background')
      ? paintBackground(target, laneBrushes)
      : paintBand(target, laneBrushes);
  };

  const countTextLines = (target) => {
    const range = document.createRange();
    range.selectNodeContents(target);
    return new Set([...range.getClientRects()]
      .filter((rect) => rect.width > 0 && rect.height > 0)
      .map((rect) => Math.round(rect.top))).size;
  };

  const paintSection = async (section) => {
    const layers = [...section.querySelectorAll(
      '[data-paint-background], [data-paint-band], [data-paint-frame], [data-paint-image]',
    )];
    let index = 0;
    while (index < layers.length) {
      const current = layers[index];
      const group = current.dataset.paintGroup;
      if (!group) {
        const isHeroHeading = current.matches('.hero__wordmark, #hero-title');
        const laneCount = current.hasAttribute('data-paint-background') || isHeroHeading
          ? brushes.length
          : current.hasAttribute('data-stroke-heading')
            ? Math.min(4, brushes.length)
            : Math.max(1, Math.min(
              brushes.length,
              countTextLines(current) || Math.floor(current.getBoundingClientRect().height / brushHeight),
            ));
        await paintTarget(current, brushes.slice(0, laneCount));
        index += 1;
        continue;
      }

      const groupTargets = [];
      while (index < layers.length && layers[index].dataset.paintGroup === group) {
        groupTargets.push(layers[index]);
        index += 1;
      }
      const groupBrushes = groupTargets.map(() => []);
      brushes.forEach((brush, brushIndex) => {
        groupBrushes[brushIndex % groupTargets.length].push(brush);
      });
      await Promise.all(groupTargets.map((target, groupIndex) => (
        paintTarget(target, groupBrushes[groupIndex])
      )));
    }
    if (paintedLayers === paintLayers.length) {
      allPainted = true;
      updateStatus();
      mergeBrushes();
    }
  };

  const scrollToNextPaint = async (section) => {
    const triggerOffset = window.innerHeight * .8 - 24;
    const sectionTop = section.getBoundingClientRect().top + lenis.animatedScroll;
    const target = Math.max(0, sectionTop - triggerOffset);
    const distance = target - lenis.animatedScroll;
    if (distance <= 24) {
      ScrollTrigger.update();
      return;
    }
    await scrollCameraTo(target, Math.min(1.1, Math.max(.45, distance / 900)));
  };

  const paintSectionWithCamera = async (section) => {
    cameraFollowingPaint = true;
    try {
      await paintSection(section);
    } finally {
      cameraFollowingPaint = false;
      if (cameraScrollTarget !== null && lenis.userData?.initiator === 'paint-follow') {
        lenis.reset();
      }
      finishCameraScroll();
    }
    const nextSection = sections[sections.indexOf(section) + 1];
    if (!filmMode && nextSection) await scrollToNextPaint(nextSection);
  };

  const backToTop = document.querySelector('.contact__backtop a');
  const mergeBrushes = () => {
    if (!allPainted || !backToTopReached || merging) return;
    merging = true;
    const target = backToTop.getBoundingClientRect();
    const left = target.left + target.width / 2 - brushWidth / 2;
    const top = target.top - brushHeight + 4;
    activeBrushes = brushes.length;
    brushes.forEach((brush) => gsap.set(brush, { autoAlpha: 1 }));
    updateStatus();
    gsap.to(brushes, {
      left,
      top,
      rotation: -5,
      scale: 1,
      duration: .8,
      stagger: .07,
      ease: 'power3.inOut',
      onComplete: () => {
        activeBrushes = 0;
        brushes.slice(1).forEach((brush) => brush.remove());
        const restingBrush = brushes[0];
        restingBrush.classList.add('paint-brush--resting');
        backToTop.parentElement.append(restingBrush);
        gsap.set(restingBrush, {
          clearProps: 'left,top,x,y,rotation,scale,transform,opacity,visibility',
        });
        updateStatus();
      },
    });
  };

  const sectionPaints = new Map();
  let sectionPaintQueue = Promise.resolve();
  const startSectionPaint = (section) => {
    if (!sectionPaints.has(section)) {
      const painting = sectionPaintQueue.then(() => paintSectionWithCamera(section));
      sectionPaints.set(section, painting);
      sectionPaintQueue = painting;
    }
    return sectionPaints.get(section);
  };

  sections.slice(1).forEach((section) => {
    ScrollTrigger.create({
      trigger: section,
      start: 'top 80%',
      once: true,
      onEnter: () => {
        if (!filmMode) startSectionPaint(section);
      },
    });
  });

  ScrollTrigger.create({
    trigger: backToTop,
    start: 'top 90%',
    once: true,
    onEnter: () => {
      backToTopReached = true;
      mergeBrushes();
    },
  });

  startSectionPaint(sections[0]);
  document.fonts.ready.then(async () => {
    ScrollTrigger.refresh();
    if (!filmMode) return;

    await startSectionPaint(sections[0]);
    lenis.start();

    const scrollLenisTo = (position) => new Promise((resolve) => {
      const distance = Math.abs(position - lenis.animatedScroll);
      lenis.scrollTo(position, {
        duration: Math.max(.6, distance / 600),
        easing: (progress) => progress,
        lock: true,
        onComplete: () => {
          lenis.stop();
          resolve();
        },
      });
    });

    for (const [index, section] of sections.slice(1).entries()) {
      const sectionTop = section.getBoundingClientRect().top + lenis.animatedScroll;
      const isFinalSection = index === sections.length - 2;
      await scrollLenisTo(sectionTop - (isFinalSection ? 24 : window.innerHeight * .8 - 24));
      ScrollTrigger.update();
      await startSectionPaint(section);
      if (!isFinalSection) lenis.start();
    }
  });

  document.querySelector('.replay-card').addEventListener('click', (event) => {
    event.preventDefault();
    lenis.scrollTo(0, {
      duration: 2,
      onComplete: () => {
        window.location.hash = '';
        window.location.reload();
      },
    });
  });
} else {
  document.body.classList.remove('paint-enabled');
}
