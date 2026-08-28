import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseAdaptiveFontColor } from '../lib/font-color.js';

test('chooses a complementary hue and corrects S/L until contrast passes', () => {
  const result = chooseAdaptiveFontColor([104, 125, 151], 0.05, 0.12);
  assert.ok(result.hue < 90 || result.hue > 330);
  assert.ok(result.contrast >= 4.5);
  assert.ok(result.saturation >= 0 && result.saturation <= 1);
  assert.ok(result.saturation <= 0.8, 'adaptive text should avoid neon saturation');
  assert.ok(result.lightness >= 0.12 && result.lightness <= 0.88, 'adaptive text should avoid crushed black/white');
  assert.ok(result.lightness >= 0 && result.lightness <= 1);
});
