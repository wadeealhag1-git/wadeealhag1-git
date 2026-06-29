/**
 * Fraction visual component representing fractions beautifully with vertical alignment
 * (Numerator over Denominator, with optional right-aligned whole number/integer)
 * in accordance with standard Arabic RTL notation using Eastern Arabic numerals.
 * 
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { toEasternArabic } from '../utils';

interface FractionProps {
  integer?: string | number;
  numerator: string | number;
  denominator: string | number;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export default function Fraction({
  integer,
  numerator,
  denominator,
  className = '',
  size = 'md'
}: FractionProps) {
  // Convert parts to Eastern Arabic digits
  const arInteger = integer !== undefined && integer !== null ? toEasternArabic(integer) : '';
  const arNumerator = toEasternArabic(numerator);
  const arDenominator = toEasternArabic(denominator);

  // Size styling classes
  const fontSizes = {
    sm: {
      integer: 'text-sm font-semibold',
      numDen: 'text-xs',
      container: 'h-8'
    },
    md: {
      integer: 'text-lg font-bold',
      numDen: 'text-sm font-semibold',
      container: 'h-11'
    },
    lg: {
      integer: 'text-2xl font-extrabold',
      numDen: 'text-lg font-bold',
      container: 'h-16'
    }
  };

  const selectedSize = fontSizes[size];

  return (
    <div 
      className={`inline-flex items-center gap-1.5 align-middle select-none dir-rtl ${selectedSize.container} ${className}`}
      style={{ direction: 'rtl' }}
    >
      {/* 
        In RTL direction, the first child in HTML markup appears on the RIGHT,
        which is correct for the wholes/integer in mixed Arabic fractions!
      */}
      {arInteger && (
        <span className={`text-slate-800 dark:text-slate-200 select-none ${selectedSize.integer}`}>
          {arInteger}
        </span>
      )}

      {/* Vertical Fraction layout: Numerator above inline division bar above Denominator */}
      <div className="flex flex-col items-center justify-center min-w-[20px] leading-none">
        {/* Numerator */}
        <span className={`text-indigo-600 dark:text-indigo-400 text-center w-full pb-0.5 select-none ${selectedSize.numDen}`}>
          {arNumerator}
        </span>
        
        {/* Flat fraction bar line */}
        <span className="w-full h-[1.5px] bg-slate-600 dark:bg-slate-400 rounded" />
        
        {/* Denominator */}
        <span className={`text-emerald-600 dark:text-emerald-400 text-center w-full pt-1 select-none ${selectedSize.numDen}`}>
          {arDenominator}
        </span>
      </div>
    </div>
  );
}

/**
 * Helper component to automatically parse and render fractions and mixed numbers.
 * Receives a string format like "3 4/7" or "6/15" and turns it into a <Fraction /> component.
 */
interface AutoFractionProps {
  expression: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function AutoFraction({ expression, size = 'md', className = '' }: AutoFractionProps) {
  const trimmed = expression.trim();
  
  // Mixed number filter pattern: e.g. "3 4/7"
  const mixedMatch = trimmed.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    return (
      <Fraction 
        integer={mixedMatch[1]} 
        numerator={mixedMatch[2]} 
        denominator={mixedMatch[3]} 
        size={size}
        className={className} 
      />
    );
  }

  // Simple fraction filter pattern: e.g. "3/4"
  const simpleMatch = trimmed.match(/^(\d+)\/(\d+)$/);
  if (simpleMatch) {
    return (
      <Fraction 
        numerator={simpleMatch[1]} 
        denominator={simpleMatch[2]} 
        size={size}
        className={className} 
      />
    );
  }

  // Fallback if it is not a fraction but a regular string/number
  return (
    <span className={`font-bold text-slate-800 dark:text-slate-200 ${size === 'lg' ? 'text-2xl' : size === 'md' ? 'text-lg' : 'text-sm'} ${className}`}>
      {toEasternArabic(expression)}
    </span>
  );
}

/**
 * Automatically parses any string of text and converts all sequences of "Numerator/Denominator"
 * or "Whole Numerator/Denominator" (using both Western and Eastern Arabic digits) 
 * into beautiful stacked vertical <Fraction /> components inline.
 */
export function renderTextWithFractions(text: string, size: 'sm' | 'md' | 'lg' = 'sm'): React.ReactNode {
  if (!text) return "";

  // Matches mixed fraction like "3 4/7" or "٣ ٤/٧" and simple fraction like "3/5" or "٣/٥"
  // Supports Western and Eastern Arabic digits
  const regex = /(\b\d+|[\u0660-\u0669]+)\s+(\d+|[\u0660-\u0669]+)\/(\d+|[\u0660-\u0669]+)|(\d+|[\u0660-\u0669]+)\/(\d+|[\u0660-\u0669]+)/g;

  const toWestern = (s: string) => {
    const map: { [key: string]: string } = {
      '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
      '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9'
    };
    return s.split('').map(c => map[c] || c).join('');
  };

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  regex.lastIndex = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }

    if (match[1] !== undefined) {
      const integer = toWestern(match[1]);
      const numerator = toWestern(match[2]);
      const denominator = toWestern(match[3]);
      parts.push(
        <React.Fragment key={match.index}>
          <Fraction 
            integer={integer}
            numerator={numerator}
            denominator={denominator}
            size={size}
            className="mx-1"
          />
        </React.Fragment>
      );
    } else if (match[4] !== undefined) {
      const numerator = toWestern(match[4]);
      const denominator = toWestern(match[5]);
      parts.push(
        <React.Fragment key={match.index}>
          <Fraction 
            numerator={numerator}
            denominator={denominator}
            size={size}
            className="mx-1"
          />
        </React.Fragment>
      );
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return (
    <>
      {parts.map((part, index) => {
        if (typeof part === 'string') {
          return <span key={index}>{toEasternArabic(part)}</span>;
        }
        return part;
      })}
    </>
  );
}
