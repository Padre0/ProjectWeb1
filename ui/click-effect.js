if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const canvas = document.createElement("canvas");
  canvas.id = "spider-web-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let strands = [];
  let particles = [];
  let lastTime = performance.now();
  let pointer = { x: -1000, y: -1000, px: -1000, py: -1000, active: false };
  let audioContext = null;

  function playShooterSound() {
    try {
      audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === "suspended") audioContext.resume();

      const now = audioContext.currentTime;
      const gain = audioContext.createGain();
      const filter = audioContext.createBiquadFilter();
      const noiseBuffer = audioContext.createBuffer(1, audioContext.sampleRate * 0.22, audioContext.sampleRate);
      const noiseData = noiseBuffer.getChannelData(0);

      for (let i = 0; i < noiseData.length; i += 1) {
        const t = i / noiseData.length;
        const pressure = Math.sin(t * Math.PI);
        const texture = Math.sin(i * 0.17) * 0.45 + Math.sin(i * 0.73) * 0.18;
        noiseData[i] = (Math.random() * 2 - 1) * pressure * (0.42 + texture);
      }

      const noise = audioContext.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = false;

      filter.type = "highpass";
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(2600, now + 0.055);
      filter.frequency.exponentialRampToValueAtTime(650, now + 0.21);
      filter.Q.setValueAtTime(5.5, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.09, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(audioContext.destination);

      noise.start(now);
      noise.stop(now + 0.22);
    } catch (_) {
      // Audio is optional and can be blocked by browser autoplay policies.
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function nearestEdge(x, y) {
    return { x: x + (Math.random() - 0.5) * 26, y: height, distance: height - y };
  }

  function shootWeb(targetX, targetY) {
    const origin = nearestEdge(targetX, targetY);
    const dx = targetX - origin.x;
    const dy = targetY - origin.y;
    const length = Math.hypot(dx, dy) || 1;
    const normalX = -dy / length;
    const normalY = dx / length;
    const count = 12;
    const points = [];

    for (let i = 0; i <= count; i += 1) {
      const t = i / count;
      points.push({
        x: origin.x + dx * t,
        y: origin.y + dy * t,
        baseX: origin.x + dx * t,
        baseY: origin.y + dy * t,
        vx: 0,
        vy: 0,
        t,
      });
    }

    strands.push({
      points,
      normalX,
      normalY,
      targetX,
      targetY,
      origin,
      born: performance.now(),
      life: 2800,
      phase: Math.random() * Math.PI * 2,
      alpha: 1,
      tension: 0,
    });

    const newStrand = strands[strands.length - 1];
    newStrand.points.forEach((point, i) => {
      if (i > 0 && i < count) {
        point.vx = normalX * (3 + Math.random() * 5) + (Math.random() - 0.5) * 3;
        point.vy = normalY * (3 + Math.random() * 5) + 4 + Math.random() * 5;
      }
    });

    strands[strands.length - 1].points.forEach((point, i) => {
      point.tension = i === 0 || i === count ? 0 : Math.sin((i / count) * Math.PI);
    });

    for (let i = 0; i < 7; i += 1) {
      particles.push({
        x: targetX,
        y: targetY,
        vx: (Math.random() - 0.5) * 38,
        vy: 14 + Math.random() * 28,
        size: 1 + Math.random() * 1.4,
        life: 0.55 + Math.random() * 0.45,
      });
    }
  }

  function update(now, dt) {
    strands = strands.filter((strand) => {
      const age = now - strand.born;
      strand.alpha = Math.max(0, 1 - age / strand.life);
      if (strand.alpha <= 0) return false;

      strand.points.forEach((point, i) => {
        if (i === 0 || i === strand.points.length - 1) {
          point.x = point.baseX;
          point.y = point.baseY;
          point.vx = 0;
          point.vy = 0;
          return;
        }

        const wave = Math.sin(now * 0.0046 + strand.phase + point.t * 7);
        const fineWave = Math.sin(now * 0.009 + strand.phase * 1.7 + i * 0.65);
        const gravity = 1.2 + point.t * 7.5;
        const elasticity = 0.032 + point.t * 0.010;
        const tensionWave = Math.sin(now * 0.007 + i * 1.05 + strand.phase);
        const stretch = point.tension * 13;

        point.vx += (strand.normalX * (wave * 7.5 + fineWave * 3.2 + tensionWave * stretch * 0.12)
          + Math.sin(now * 0.0018) * 0.8) * dt;
        point.vy += (gravity + strand.normalY * wave * 4.8) * dt;
        point.vx += (point.baseX - point.x) * elasticity;
        point.vy += (point.baseY - point.y) * elasticity;
        point.vx *= 0.91;
        point.vy *= 0.91;
        point.x += point.vx;
        point.y += point.vy;

        if (pointer.active) {
          const dx = pointer.x - point.x;
          const dy = pointer.y - point.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 58) {
            const force = (58 - distance) / 58;
            const mouseDx = pointer.x - pointer.px;
            const mouseDy = pointer.y - pointer.py;
            point.vx += dx * force * 0.065 - mouseDx * force * 0.38;
            point.vy += dy * force * 0.065 - mouseDy * force * 0.38;
            point.vx += strand.normalX * Math.sin(now * 0.02 + i) * force * 2.2;
            point.vy += strand.normalY * Math.sin(now * 0.02 + i) * force * 2.2;
          }
        }
      });

      for (let pass = 0; pass < 3; pass += 1) {
        for (let i = 1; i < strand.points.length - 1; i += 1) {
          const prev = strand.points[i - 1];
          const point = strand.points[i];
          const next = strand.points[i + 1];

          const leftDx = point.x - prev.x;
          const leftDy = point.y - prev.y;
          const leftDistance = Math.hypot(leftDx, leftDy) || 1;
          const leftScale = (leftDistance - 36) / leftDistance * 0.28;
          point.vx -= leftDx * leftScale;
          point.vy -= leftDy * leftScale;

          const rightDx = point.x - next.x;
          const rightDy = point.y - next.y;
          const rightDistance = Math.hypot(rightDx, rightDy) || 1;
          const rightScale = (rightDistance - 36) / rightDistance * 0.28;
          point.vx -= rightDx * rightScale;
          point.vy -= rightDy * rightScale;
        }
      }
      return true;
    });

    particles = particles.filter((particle) => {
      particle.life -= dt / 60;
      particle.vy += 22 * dt / 60;
      particle.x += particle.vx * dt / 60;
      particle.y += particle.vy * dt / 60;
      return particle.life > 0;
    });
  }

  function drawStrand(strand) {
    const points = strand.points;
    ctx.save();
    ctx.globalAlpha = strand.alpha * 0.95;
    ctx.strokeStyle = "#70d84f";
    ctx.fillStyle = "rgba(112,216,79,.12)";
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = "rgba(112,216,79,.55)";
    ctx.shadowBlur = 5;

    const pathFromPoints = () => {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length - 1; i += 1) {
        const midpointX = (points[i].x + points[i + 1].x) * 0.5;
        const midpointY = (points[i].y + points[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(points[i].x, points[i].y, midpointX, midpointY);
      }
      ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    };

    pathFromPoints();
    ctx.stroke();

    ctx.globalAlpha = strand.alpha * 0.72;
    ctx.strokeStyle = "#b7ff9d";
    ctx.lineWidth = 0.45;
    ctx.shadowBlur = 2;
    ctx.setLineDash([2.5, 5.5]);
    ctx.lineDashOffset = -(performance.now() * 0.018 + strand.phase * 10);
    pathFromPoints();
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = strand.alpha * 0.38;
    ctx.strokeStyle = "#3f982f";
    ctx.lineWidth = 2.4;
    ctx.shadowBlur = 0;
    for (let i = 2; i < points.length - 2; i += 3) {
      const point = points[i];
      const next = points[i + 1];
      const dx = next.x - point.x;
      const dy = next.y - point.y;
      const length = Math.hypot(dx, dy) || 1;
      const normalX = -dy / length;
      const normalY = dx / length;
      const fiber = 1.2 + Math.sin(strand.phase + i * 1.7) * 0.7;
      ctx.beginPath();
      ctx.moveTo(point.x - normalX * fiber, point.y - normalY * fiber);
      ctx.quadraticCurveTo(
        point.x + normalX * fiber * 1.4,
        point.y + normalY * fiber * 1.4,
        next.x + normalX * fiber * 0.6,
        next.y + normalY * fiber * 0.6
      );
      ctx.stroke();
    }

    ctx.globalAlpha = strand.alpha * 0.48;
    ctx.fillStyle = "#70d84f";
    ctx.shadowBlur = 0;
    for (let i = 3; i < points.length - 2; i += 4) {
      const point = points[i];
      ctx.beginPath();
      ctx.ellipse(
        point.x,
        point.y,
        0.7,
        1.8,
        Math.sin(strand.phase + i) * 0.8,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i += 1) {
      const midpointX = (points[i].x + points[i + 1].x) * 0.5;
      const midpointY = (points[i].y + points[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(points[i].x, points[i].y, midpointX, midpointY);
    }
    ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    ctx.stroke();

    const target = points[points.length - 1];
    ctx.save();
    ctx.translate(target.x, target.y);
    ctx.globalAlpha = strand.alpha * 0.72;
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 8; i += 1) {
      const angle = i * Math.PI / 4 + strand.phase * 0.08;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(
        Math.cos(angle) * 5,
        Math.sin(angle) * 5,
        Math.cos(angle) * 16,
        Math.sin(angle) * 16
      );
      ctx.stroke();
    }
    [6, 11, 16].forEach((radius, ringIndex) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const angle = i * Math.PI / 4;
        const wobble = radius * (0.9 + Math.sin(strand.phase + i + ringIndex) * 0.08);
        const x = Math.cos(angle) * wobble;
        const y = Math.sin(angle) * wobble;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    });
    ctx.restore();

    ctx.beginPath();
    ctx.arc(target.x, target.y, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    particles.forEach((particle) => {
      ctx.globalAlpha = Math.min(1, particle.life);
      ctx.fillStyle = "#86ef67";
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function animate(now) {
    const dt = Math.min((now - lastTime) / 16.67, 2);
    lastTime = now;
    ctx.clearRect(0, 0, width, height);
    update(now, dt);
    strands.forEach(drawStrand);
    drawParticles();
    pointer.px = pointer.x;
    pointer.py = pointer.y;
    requestAnimationFrame(animate);
  }

  document.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    playShooterSound();
    pointer.active = true;
    pointer.px = pointer.x = event.clientX;
    pointer.py = pointer.y = event.clientY;
    shootWeb(event.clientX, event.clientY);
  });

  document.addEventListener("pointermove", (event) => {
    pointer.active = true;
    pointer.px = pointer.x;
    pointer.py = pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });

  document.addEventListener("pointerup", () => {
    pointer.active = false;
  });

  document.addEventListener("pointerleave", () => {
    pointer.active = false;
  });

  window.addEventListener("resize", resize);
  resize();
  requestAnimationFrame(animate);
}
