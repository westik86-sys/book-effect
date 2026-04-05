import paper from "paper";
import "./styles.css";

const paragraphs = [
  "Далеко-далеко за словесными горами в стране гласных и согласных живут рыбные тексты. Вдали от всех живут они в буквенных домах на берегу Семантика большого языкового океана. Маленький ручеёк Даль журчит по всей стране и обеспечивает её всеми необходимыми правилами.",
  "Эта парадигматическая страна, в которой жаренные члены предложения залетают прямо в рот, даже всемогущая пунктуация не имеет власти над рыбными текстами. Ведущими жизни по строго заданному маршруту, маленькие тексты бродят среди рукописных полей, будто старинные персонажи, ожидающие своего выхода на страницу.",
  "Однажды одна маленькая строчка рыбного текста по имени Lorem Ipsum решила выйти в большой мир типографики. Она открыла рукопись, вдохнула запах бумаги и увидела, как по странице движется чёрное пятно, намекая, что совсем скоро здесь появится более сложная магия обтекания, ритма и иллюстративной композиции.",
  "Пока что пятно не вмешивается в набор идеально точно по своей форме, но уже задаёт главный принцип проекта: объект и страница должны ощущаться как единая живая система. На следующих итерациях именно это движение станет причиной более тонкого пересчёта строк и выразительного поведения контента.",
];

const app = document.querySelector("#app");

app.innerHTML = `
  <div class="page">
    <canvas class="ink-canvas" aria-hidden="true"></canvas>
    <main class="manuscript">
      <article class="copy">
        <div class="layout-surface" aria-live="off"></div>
      </article>
    </main>
  </div>
`;

const copy = document.querySelector(".copy");
const layoutSurface = document.querySelector(".layout-surface");
const inkCanvas = document.querySelector(".ink-canvas");
const measurementCanvas = document.createElement("canvas");
const measurementContext = measurementCanvas.getContext("2d");

const state = {
  pointerX: window.innerWidth * 0.5,
  pointerY: window.innerHeight * 0.5,
  renderX: window.innerWidth * 0.5,
  renderY: window.innerHeight * 0.5,
  influenceRadius: 54,
};

paper.setup(inkCanvas);
paper.view.autoUpdate = false;

const blobConfig = {
  baseRadius: 58,
  wobbleAmplitude: 10,
  segmentCount: 18,
};

const blob = createInkBlob(blobConfig.baseRadius, blobConfig.segmentCount);

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function createInkBlob(baseRadius, segmentCount) {
  const outerBloom = new paper.Path({
    closed: true,
    fillColor: new paper.Color(0.1, 0.07, 0.05, 0.09),
  });

  const path = new paper.Path({
    closed: true,
    fillColor: new paper.Color(0.08, 0.05, 0.04, 0.98),
    shadowColor: new paper.Color(0.12, 0.08, 0.06, 0.18),
    shadowBlur: 34,
    shadowOffset: new paper.Point(0, 10),
  });

  const innerCore = new paper.Path({
    closed: true,
    fillColor: new paper.Color(0.14, 0.1, 0.08, 0.18),
    blendMode: "multiply",
  });

  path.data.baseRadius = baseRadius;
  path.data.segmentMeta = [];

  for (let index = 0; index < segmentCount; index += 1) {
    const angle = (Math.PI * 2 * index) / segmentCount;
    const point = pointAtRadius(baseRadius, angle);

    outerBloom.add(point);
    path.add(point);
    innerCore.add(point);
    path.data.segmentMeta.push({
      angle,
      seed: Math.random() * Math.PI * 2,
      variance: 0.75 + Math.random() * 0.55,
      drift: 0.6 + Math.random() * 0.8,
    });
  }

  path.smooth({ type: "continuous" });
  outerBloom.smooth({ type: "continuous" });
  innerCore.smooth({ type: "continuous" });

  return {
    path,
    innerCore,
    outerBloom,
    center: new paper.Point(window.innerWidth * 0.5, window.innerHeight * 0.5),
  };
}

function pointAtRadius(radius, angle) {
  return new paper.Point({
    angle: (angle * 180) / Math.PI,
    length: radius,
  });
}

function getMetrics() {
  const styles = window.getComputedStyle(copy);
  const fontSize = Number.parseFloat(styles.fontSize);
  const lineHeight =
    Number.parseFloat(styles.lineHeight) || Math.round(fontSize * 1.08);

  measurementContext.font = `${styles.fontStyle} ${styles.fontWeight} ${fontSize}px ${styles.fontFamily}`;

  return {
    lineHeight,
    paragraphGap: Math.round(lineHeight * 0.82),
    textWidth: copy.clientWidth,
    textHeight: copy.clientHeight,
    font: measurementContext.font,
  };
}

function measureText(text) {
  return measurementContext.measureText(text).width;
}

function splitSegments(lineCenterY, textWidth, circleX, circleY, radius) {
  const distanceY = Math.abs(lineCenterY - (circleY + radius));

  if (distanceY >= radius) {
    return [{ x: 0, width: textWidth }];
  }

  const chordHalf = Math.sqrt(radius * radius - distanceY * distanceY);
  const blockedStart = clamp(circleX + radius - chordHalf, 0, textWidth);
  const blockedEnd = clamp(circleX + radius + chordHalf, 0, textWidth);
  const leftWidth = blockedStart;
  const rightWidth = textWidth - blockedEnd;
  const segments = [];

  if (leftWidth > 52) {
    segments.push({ x: 0, width: leftWidth });
  }

  if (rightWidth > 52) {
    segments.push({ x: blockedEnd, width: rightWidth });
  }

  return segments.length ? segments : [{ x: 0, width: textWidth }];
}

function fitWordsIntoWidth(words, startIndex, maxWidth) {
  let bestIndex = startIndex;
  let bestText = "";
  let current = "";

  for (let index = startIndex; index < words.length; index += 1) {
    const candidate = current ? `${current} ${words[index]}` : words[index];

    if (measureText(candidate) <= maxWidth) {
      current = candidate;
      bestText = candidate;
      bestIndex = index + 1;
      continue;
    }

    break;
  }

  if (!bestText) {
    return {
      nextIndex: startIndex + 1,
      text: words[startIndex],
    };
  }

  return {
    nextIndex: bestIndex,
    text: bestText,
  };
}

function createLineNode(fragment, metrics) {
  const lineNode = document.createElement("div");
  lineNode.className = "layout-line";
  lineNode.style.top = `${fragment.y}px`;
  lineNode.style.left = `${fragment.x}px`;
  lineNode.style.width = `${fragment.width}px`;
  lineNode.style.font = metrics.font;
  lineNode.style.lineHeight = `${metrics.lineHeight}px`;

  if (fragment.justify) {
    lineNode.classList.add("is-justified");
    fragment.text.split(" ").forEach((word) => {
      const wordNode = document.createElement("span");
      wordNode.textContent = word;
      lineNode.appendChild(wordNode);
    });
  } else {
    lineNode.textContent = fragment.text;
  }

  return lineNode;
}

function layoutParagraph(words, initialY, metrics, circleX, circleY, radius) {
  const fragments = [];
  let y = initialY;
  let wordIndex = 0;

  while (wordIndex < words.length && y + metrics.lineHeight <= metrics.textHeight) {
    const lineCenterY = y + metrics.lineHeight * 0.5;
    const segments = splitSegments(
      lineCenterY,
      metrics.textWidth,
      circleX,
      circleY,
      radius,
    );
    let usedAnySegment = false;

    for (const segment of segments) {
      if (wordIndex >= words.length) {
        break;
      }

      const fitted = fitWordsIntoWidth(words, wordIndex, segment.width);
      const remaining = fitted.nextIndex < words.length;
      const shouldJustify =
        remaining &&
        fitted.text.includes(" ") &&
        segment.width > measureText(fitted.text) + 24;

      fragments.push({
        text: fitted.text,
        x: segment.x,
        y,
        width: segment.width,
        justify: shouldJustify,
      });

      wordIndex = fitted.nextIndex;
      usedAnySegment = true;
    }

    if (!usedAnySegment) {
      break;
    }

    y += metrics.lineHeight;
  }

  return {
    fragments,
    nextY: y + metrics.paragraphGap,
  };
}

function renderLayout() {
  const metrics = getMetrics();
  const rect = copy.getBoundingClientRect();
  const circleX = state.renderX - rect.left - state.influenceRadius;
  const circleY = state.renderY - rect.top - state.influenceRadius;
  let y = 0;
  const allFragments = [];

  paragraphs.forEach((paragraph) => {
    const result = layoutParagraph(
      paragraph.split(" "),
      y,
      metrics,
      circleX,
      circleY,
      state.influenceRadius,
    );

    allFragments.push(...result.fragments);
    y = result.nextY;
  });

  layoutSurface.replaceChildren(
    ...allFragments.map((fragment) => createLineNode(fragment, metrics)),
  );
}

function resizeCanvas() {
  inkCanvas.width = window.innerWidth;
  inkCanvas.height = window.innerHeight;
  inkCanvas.style.width = `${window.innerWidth}px`;
  inkCanvas.style.height = `${window.innerHeight}px`;
  paper.view.viewSize = new paper.Size(window.innerWidth, window.innerHeight);
}

function updateBlobShape(time) {
  const path = blob.path;
  const outerBloom = blob.outerBloom;
  const innerCore = blob.innerCore;

  state.renderX += (state.pointerX - state.renderX) * 0.16;
  state.renderY += (state.pointerY - state.renderY) * 0.16;

  blob.center = new paper.Point(state.renderX, state.renderY);

  path.segments.forEach((segment, index) => {
    const meta = path.data.segmentMeta[index];
    const wobble =
      Math.sin(time * meta.drift + meta.seed) * blobConfig.wobbleAmplitude * meta.variance;
    const ripple =
      Math.cos(time * 0.8 + meta.seed * 0.7) * blobConfig.wobbleAmplitude * 0.22;
    const radius = path.data.baseRadius + wobble + ripple;
    const point = new paper.Point({
      angle: (meta.angle * 180) / Math.PI,
      length: radius,
    });

    segment.point = blob.center.add(point);
    outerBloom.segments[index].point = blob.center.add(
      pointAtRadius(radius * 1.34, meta.angle),
    );
    innerCore.segments[index].point = blob.center.add(
      pointAtRadius(radius * 0.82, meta.angle + 0.04),
    );
  });

  path.smooth({ type: "continuous" });
  outerBloom.smooth({ type: "continuous" });
  innerCore.smooth({ type: "continuous" });

  const bounds = path.bounds;
  state.influenceRadius = Math.max(bounds.width, bounds.height) * 0.5;
}

function animate() {
  updateBlobShape(performance.now() * 0.001);
  renderLayout();
  paper.view.draw();
  window.requestAnimationFrame(animate);
}

window.addEventListener("pointermove", (event) => {
  state.pointerX = event.clientX;
  state.pointerY = event.clientY;
});

window.addEventListener("resize", () => {
  resizeCanvas();
  state.pointerX = window.innerWidth * 0.5;
  state.pointerY = window.innerHeight * 0.5;
  state.renderX = state.pointerX;
  state.renderY = state.pointerY;
  renderLayout();
});

resizeCanvas();
renderLayout();
animate();
