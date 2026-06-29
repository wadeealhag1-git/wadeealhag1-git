/**
 * Utility functions for Arabic locale and math formatting.
 * Handles Eastern Arabic numerals (أرقام هندية), custom math format, and RTL transformations.
 * 
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Eastern Arabic digits mapping: 0-9 to ٠-٩
export const EASTERN_ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/**
 * Converts Western digits (0-9) to Eastern Arabic digits (٠-٩).
 * Maps decimal points to the tiny Arabic comma (٫) and thousands separator to (٬).
 */
export function toEasternArabic(val: string | number | undefined | null): string {
  if (val === undefined || val === null) return '';
  const text = val.toString();
  
  return text.split('').map(char => {
    if (char >= '0' && char <= '9') {
      return EASTERN_ARABIC_DIGITS[parseInt(char, 10)];
    }
    if (char === '.') {
      return '٫'; // Arabic decimal separator
    }
    if (char === ',') {
      return '٬'; // Arabic thousands separator
    }
    return char;
  }).join('');
}

/**
 * Parses numeric keyboard input string and converts any typed Western digits to Eastern Arabic digits,
 * allowing standard decimal separator '.' or ',' as Arabic decimal separator '٫'.
 */
export function sanitizeInputToEastern(input: string): string {
  return input.split('').map(char => {
    if (char >= '0' && char <= '9') {
      return EASTERN_ARABIC_DIGITS[parseInt(char, 10)];
    }
    if (char === '.' || char === ',') {
      return '٫';
    }
    // Accept Eastern digits and Arabic letters/commas
    return char;
  }).join('');
}

/**
 * Converts Eastern Arabic numerals back to Western Javascript numbers for mathematical check operations.
 */
export function toWesternNumber(easternStr: string | number): number {
  if (typeof easternStr === 'number') return easternStr;
  
  const map: { [key: string]: string } = {
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
    '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
    '٫': '.', '٬': ''
  };
  
  const westernStr = easternStr.split('').map(char => map[char] || char).join('');
  const parsed = parseFloat(westernStr);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Normalizes Eastern Arabic digits into Western digits and prepares spacing for math comparison.
 */
export function normalizeSpacingAndDigits(str: string): string {
  if (!str) return '';
  const map: { [key: string]: string } = {
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
    '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
    '٫': '.', '٬': ''
  };
  let converted = str.split('').map(char => map[char] || char).join('');
  converted = converted.replace(/\s+/g, ' ').trim();
  return converted;
}

/**
 * Parses a standard or mixed fraction into a mathematical double value.
 */
export function parseComplexFractionToDouble(str: string): number {
  const norm = normalizeSpacingAndDigits(str);
  
  // Mixed Fraction e.g. "4 1/2"
  const mixedMatch = norm.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const whole = parseInt(mixedMatch[1], 10);
    const num = parseInt(mixedMatch[2], 10);
    const den = parseInt(mixedMatch[3], 10);
    return den !== 0 ? whole + (num / den) : NaN;
  }
  
  // Simple Fraction e.g. "1/2" or "9/2"
  const simpleMatch = norm.match(/^(\d+)\/(\d+)$/);
  if (simpleMatch) {
    const num = parseInt(simpleMatch[1], 10);
    const den = parseInt(simpleMatch[2], 10);
    return den !== 0 ? num / den : NaN;
  }
  
  const parsed = parseFloat(norm);
  return isNaN(parsed) ? NaN : parsed;
}

/**
 * Checks if two numeric answers or fraction formats are mathematically/structurally equal.
 */
export function areAnswersEqual(ans1: string, ans2: string): boolean {
  if (!ans1 || !ans2) return false;
  
  const norm1 = normalizeSpacingAndDigits(ans1);
  const norm2 = normalizeSpacingAndDigits(ans2);
  
  if (norm1 === norm2) return true;
  
  const val1 = parseComplexFractionToDouble(ans1);
  const val2 = parseComplexFractionToDouble(ans2);
  
  if (!isNaN(val1) && !isNaN(val2)) {
    return Math.abs(val1 - val2) < 0.001;
  }
  
  return norm1.replace(/[\s\/]/g, '') === norm2.replace(/[\s\/]/g, '');
}

/**
 * Helper to split a standard representation of a fraction string e.g. "3 1/2" or "-1/4" or "3/4"
 * into a structured object representing { integer, numerator, denominator } for rendering.
 */
export interface FractionParts {
  integer?: string;
  numerator: string;
  denominator: string;
}

export function parseFraction(fracStr: string): FractionParts | null {
  const trimmed = fracStr.trim();
  // Match standard mixed number "Integer Numerator/Denominator" (e.g., "3 4/7")
  const mixedRegex = /^(\d+)\s+(\d+)\/(\d+)$/;
  // Match simple fraction "Numerator/Denominator" (e.g., "3/4")
  const simpleRegex = /^(\d+)\/(\d+)$/;
  
  const mixedMatch = trimmed.match(mixedRegex);
  if (mixedMatch) {
    return {
      integer: mixedMatch[1],
      numerator: mixedMatch[2],
      denominator: mixedMatch[3]
    };
  }
  
  const simpleMatch = trimmed.match(simpleRegex);
  if (simpleMatch) {
    return {
      numerator: simpleMatch[1],
      denominator: simpleMatch[2]
    };
  }
  
  return null;
}

/**
 * Universal synthesised sound generator for beautiful success/failure effects.
 */
export function playAppSound(type: 'win' | 'lose' | 'click' | 'perfect') {
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    if (type === 'click') {
      osc.frequency.setValueAtTime(440, audioCtx.currentTime); // A4
      gainNode.gain.setValueAtTime(0.05, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'win') {
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
      osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1); // E5
      osc.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2); // G5
      gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);
    } else if (type === 'lose') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, audioCtx.currentTime); 
      osc.frequency.setValueAtTime(165, audioCtx.currentTime + 0.15); 
      gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.35);
    } else if (type === 'perfect') {
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); 
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime + 0.08); 
      osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.16); 
      osc.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.24); 
      osc.frequency.setValueAtTime(1046.5, audioCtx.currentTime + 0.32); 
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    }
  } catch (e) {
    console.log("Audio session restricted by browser focus action.");
  }
}

