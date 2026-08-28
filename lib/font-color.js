// Adaptive font color helpers shared by the visual experiment and client logic.
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function rgbToHsl(r, g, b) {
  r = clamp(Number(r) / 255, 0, 1);
  g = clamp(Number(g) / 255, 0, 1);
  b = clamp(Number(b) / 255, 0, 1);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const lightness = (max + min) / 2;
  const saturation = d === 0 ? 0 : d / (1 - Math.abs(2 * lightness - 1));
  let hue = 0;
  if (d) {
    if (max === r) hue = 60 * (((g - b) / d) % 6);
    else if (max === g) hue = 60 * ((b - r) / d + 2);
    else hue = 60 * ((r - g) / d + 4);
  }
  return [(hue + 360) % 360, saturation, lightness];
}

export function hslToRgb(hue, saturation, lightness) {
  const h = ((Number(hue) % 360) + 360) % 360;
  const s = clamp(Number(saturation), 0, 1);
  const l = clamp(Number(lightness), 0, 1);
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [255 * f(0), 255 * f(8), 255 * f(4)];
}

export function relativeLuminance(r, g, b) {
  const linear = (v) => {
    v = clamp(Number(v) / 255, 0, 1);
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrastRatio(a, b) {
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// Rotate the sampled background hue to its complement, then search nearby
// complementary hues and S/L values for a readable color. The returned hue is
// in degrees; saturation/lightness are normalized 0..1.
export function chooseAdaptiveFontColor(rgb, p10, p90, minContrast = 4.5) {
  const [hue, sourceSaturation] = rgbToHsl(...rgb);
  const backgroundLum = relativeLuminance(...rgb);
  const low = Number.isFinite(p10) ? p10 : backgroundLum;
  const high = Number.isFinite(p90) ? p90 : backgroundLum;
  const preferLight = (low + high) / 2 < 0.179;
  const candidates = [];
  const hues = [hue + 180, hue + 150, hue + 210];
  const saturations = [0.68, 0.56, 0.46, 0.36, 0.28, Math.min(0.72, Math.max(0.28, sourceSaturation))];
  for (const candidateHue of hues) {
    for (const saturation of saturations) {
      for (let i = 0; i <= 96; i++) {
        const lightness = preferLight ? 0.62 + i * 0.009 : 0.38 - i * 0.009;
        const clampedLightness = clamp(lightness, 0.12, 0.88);
        const color = hslToRgb(candidateHue, saturation, clampedLightness);
        const contrast = Math.min(
          contrastRatio(relativeLuminance(...color), low),
          contrastRatio(relativeLuminance(...color), high),
        );
        candidates.push({
          rgb: color,
          hue: ((candidateHue % 360) + 360) % 360,
          saturation,
          lightness: clampedLightness,
          contrast,
        });
      }
    }
  }
  const passing = candidates.filter((candidate) => candidate.contrast >= minContrast);
  const pool = passing.length ? passing : candidates;
  pool.sort((a, b) => {
    const targetLightness = preferLight ? 0.72 : 0.28;
    const contrastWeight = passing.length ? 0.08 : 0.35;
    const styleWeight = 1 - contrastWeight;
    const scoreA = a.contrast * contrastWeight + (1 - Math.abs(a.saturation - 0.5)) * styleWeight * 0.6
      + (1 - Math.abs(a.lightness - targetLightness)) * styleWeight * 0.4;
    const scoreB = b.contrast * contrastWeight + (1 - Math.abs(b.saturation - 0.5)) * styleWeight * 0.6
      + (1 - Math.abs(b.lightness - targetLightness)) * styleWeight * 0.4;
    return scoreB - scoreA;
  });
  return pool[0];
}

export function rgbToHex(rgb) {
  return '#' + rgb.map((value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0')).join('');
}
