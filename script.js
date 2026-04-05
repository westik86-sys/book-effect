const manuscript = document.querySelector(".manuscript");
const copy = document.querySelector(".copy");
const layoutSurface = document.querySelector(".layout-surface");
const shapeCircle = document.querySelector(".shape-circle");
const measurementCanvas = document.createElement("canvas");
const measurementContext = measurementCanvas.getContext("2d");

const paragraphs = [
  "Далеко-далеко за словесными горами в стране гласных и согласных живут рыбные тексты. Вдали от всех живут они в буквенных домах на берегу Семантика большого языкового океана. Маленький ручеёк Даль журчит по всей стране и обеспечивает её всеми необходимыми правилами.",
  "Эта парадигматическая страна, в которой жаренные члены предложения залетают прямо в рот, даже всемогущая пунктуация не имеет власти над рыбными текстами. Ведущими жизни по строго заданному маршруту, маленькие тексты бродят среди рукописных полей, будто старинные персонажи, ожидающие своего выхода на страницу.",
  "Однажды одна маленькая строчка рыбного текста по имени Lorem Ipsum решила выйти в большой мир типографики. Она открыла рукопись, вдохнула запах бумаги и увидела, как по странице движется чёрный круг, намекая, что совсем скоро здесь появится более сложная магия обтекания, ритма и иллюстративной композиции.",
  "Пока что круг не вмешивается в набор и не меняет структуру текста, но уже задаёт главный принцип проекта: объект и страница должны ощущаться как единая живая система. На следующих итерациях именно это движение станет причиной пересчёта строк, смещений и более выразительного поведения контента.",
];

const state = {
  pointerX: window.innerWidth * 0.5,
  pointerY: window.innerHeight * 0.5,
};

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function getMetrics() {
  const styles = window.getComputedStyle(copy);
  const fontSize = Number.parseFloat(styles.fontSize);
  const lineHeight =
    Number.parseFloat(styles.lineHeight) || Math.round(fontSize * 1.06);

  measurementContext.font = `${styles.fontStyle} ${styles.fontWeight} ${fontSize}px ${styles.fontFamily}`;

  return {
    fontSize,
    lineHeight,
    paragraphGap: Math.round(lineHeight * 0.78),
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

  if (leftWidth > 48) {
    segments.push({ x: 0, width: leftWidth });
  }

  if (rightWidth > 48) {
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
        remaining && fitted.text.includes(" ") && segment.width > measureText(fitted.text) + 24;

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
  if (!copy || !layoutSurface || !shapeCircle || !measurementContext) {
    return;
  }

  const metrics = getMetrics();
  const radius = shapeCircle.offsetWidth * 0.5;
  const rect = copy.getBoundingClientRect();
  const circleX = state.pointerX - rect.left - radius;
  const circleY = state.pointerY - rect.top - radius;
  let y = 0;
  const allFragments = [];

  paragraphs.forEach((paragraph) => {
    const result = layoutParagraph(
      paragraph.split(" "),
      y,
      metrics,
      circleX,
      circleY,
      radius,
    );

    allFragments.push(...result.fragments);
    y = result.nextY;
  });

  layoutSurface.replaceChildren(
    ...allFragments.map((fragment) => createLineNode(fragment, metrics)),
  );
}

function updateScene() {
  if (!shapeCircle) {
    return;
  }

  const shapeSize = shapeCircle.offsetWidth;
  const left = Math.round(state.pointerX - shapeSize * 0.5);
  const top = Math.round(state.pointerY - shapeSize * 0.5);

  shapeCircle.style.setProperty("--shape-left", `${left}px`);
  shapeCircle.style.setProperty("--shape-top", `${top}px`);

  renderLayout();
}

function handlePointerMove(event) {
  state.pointerX = event.clientX;
  state.pointerY = event.clientY;
  updateScene();
}

window.addEventListener("pointermove", handlePointerMove);
window.addEventListener("resize", updateScene);
window.addEventListener("pointerleave", updateScene);

updateScene();
