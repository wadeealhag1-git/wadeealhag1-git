/**
 * Interactive math games for 6th Grade Mathematics.
 * Features:
 * 1. Billions Space Savior (لعبة منقذ المركبة الفضائية) - Large numbers and comparing
 * 2. Roots & Exponents Volcano (لعبة بركان الجذور والأسس) - Timed power and root calculations
 * 3. Al-Nahda Market Tycoon (لعبة تاجر سوق النهضة) - Profit, Loss, and Zakat calculations
 * 
 * Styled elegantly in school blue & gold themes with Eastern Arabic numbers of Al-Nahda schools.
 * 
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Rocket, Flame, Landmark, CheckCircle, XCircle, RefreshCw, 
  HelpCircle, Award, Star, Zap, ShoppingCart, DollarSign, Calendar
} from 'lucide-react';
import { toEasternArabic, sanitizeInputToEastern, toWesternNumber } from '../utils';
import Fraction, { AutoFraction } from './Fraction';

// Quick synth audio generator for delightful sounds without loading files
const playAppSound = (type: 'win' | 'lose' | 'click' | 'perfect') => {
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
    console.log("Audio not supported yet by browser focus restrictions.");
  }
};

interface GameProps {
  onScoreUpdate?: (score: number) => void;
}

export default function MathGames({ onScoreUpdate }: GameProps) {
  const [activeGame, setActiveGame] = useState<'none' | 'space' | 'volcano' | 'market'>('none');
  const [highScores, setHighScores] = useState({ space: 0, volcano: 0, market: 0 });

  // Load scores from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('alnahda_math_games_scores');
    if (saved) {
      try {
        setHighScores(JSON.parse(saved));
      } catch (e) {}
    }
  }, []);

  const saveHighScore = (game: 'space' | 'volcano' | 'market', score: number) => {
    setHighScores(prev => {
      const updated = { ...prev, [game]: Math.max(prev[game], score) };
      localStorage.setItem('alnahda_math_games_scores', JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <div className="w-full min-h-[500px]" dir="rtl">
      {activeGame === 'none' ? (
        <div className="space-y-8 animate-fade-in">
          <div className="text-center max-w-xl mx-auto space-y-3">
            <span className="px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-semibold uppercase tracking-wider">
              صالة الألعاب الرياضية التفاعلية
            </span>
            <h2 className="text-2xl font-bold text-slate-800 dark:text-white">
              اختر لعبة تعليمية والعب مع الأرقام الهندية!
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              ألعاب مصممة بذكاء لتمكين طلاب الصف السادس من تطبيق المفاهيم الرياضية للمنهج بأسلوب مشوق وتفاعلي غني بالألوان والسرعة البصرية.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {/* Game 1 Card */}
            <motion.div 
              whileHover={{ y: -5 }} 
              className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col justify-between"
            >
              <div className="p-6 space-y-4">
                <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-inner">
                  <Rocket className="w-6 h-6 animate-bounce" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-white">
                  منقذ مركبة المليارات الفضائية
                </h3>
                <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed">
                  مركبة مدارس النهضة في الفضاء الخارجي طاقة وقودها تعتمد على قراءة ومقارنة ومطابقة الأعداد الشاهقة حتى مئات المليارات! أجب بسرعة لتبقي المركبة محلقة.
                </p>
                <div className="pt-2 flex justify-between items-center text-xs text-slate-400">
                  <span>أعلى نتيجة: {toEasternArabic(highScores.space)} نقطة</span>
                  <span className="text-emerald-500 font-medium">الوحدة الأولى</span>
                </div>
              </div>
              <button 
                onClick={() => { playAppSound('click'); setActiveGame('space'); }}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 text-center transition-all text-sm rounded-b-2xl cursor-pointer"
              >
                انطلق لإنقاذ المركبة
              </button>
            </motion.div>

            {/* Game 2 Card */}
            <motion.div 
              whileHover={{ y: -5 }} 
              className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col justify-between"
            >
              <div className="p-6 space-y-4">
                <div className="w-12 h-12 rounded-xl bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-inner">
                  <Flame className="w-6 h-6 animate-pulse" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-white">
                  بركان الأسس والجذور الثائر
                </h3>
                <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed">
                  الحمم البركانية تتصاعد! الطريقة الوحيدة لتبريد فوهة البركان هي حل القوى والأسس، والجذور التربيعية والتكعيبية، وتحليل العوامل الأولية قبل نفاد الوقت الزميل!
                </p>
                <div className="pt-2 flex justify-between items-center text-xs text-slate-400">
                  <span>أعلى نتيجة: {toEasternArabic(highScores.volcano)} نقطة</span>
                  <span className="text-orange-500 font-medium">الوحدة الأولى</span>
                </div>
              </div>
              <button 
                onClick={() => { playAppSound('click'); setActiveGame('volcano'); }}
                className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 text-center transition-all text-sm rounded-b-2xl cursor-pointer"
              >
                تحدي البركان الثائر
              </button>
            </motion.div>

            {/* Game 3 Card */}
            <motion.div 
              whileHover={{ y: -5 }} 
              className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col justify-between"
            >
              <div className="p-6 space-y-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-inner">
                  <Landmark className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-white">
                  تاجر سوق النهضة الذكي
                </h3>
                <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed">
                  أنت الآن تدير سوق النهضة التجاري الفخم! احسب الأرباح، حدد الخسائر، واحسب النسبة المئوية للمبيعات والزكاة الشرعية الواجبة على رأس مالك لتوسع تجارتك بنجاح بارز.
                </p>
                <div className="pt-2 flex justify-between items-center text-xs text-slate-400">
                  <span>أعلى نتيجة: {toEasternArabic(highScores.market)} نقطة</span>
                  <span className="text-emerald-600 font-medium">الوحدة الرابعة</span>
                </div>
              </div>
              <button 
                onClick={() => { playAppSound('click'); setActiveGame('market'); }}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 text-center transition-all text-sm rounded-b-2xl cursor-pointer"
              >
                تأسيس وإدارة السوق
              </button>
            </motion.div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <button 
            onClick={() => { playAppSound('click'); setActiveGame('none'); }}
            className="px-4 py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 rounded-xl text-slate-600 dark:text-slate-300 transition-all font-semibold text-xs flex items-center gap-1.5 cursor-pointer ml-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            العودة إلى صالة الألعاب
          </button>
          
          {activeGame === 'space' && (
            <SpaceGame onGameEnd={(score) => saveHighScore('space', score)} />
          )}
          {activeGame === 'volcano' && (
            <VolcanoGame onGameEnd={(score) => saveHighScore('volcano', score)} />
          )}
          {activeGame === 'market' && (
            <MarketGame onGameEnd={(score) => saveHighScore('market', score)} />
          )}
        </div>
      )}
    </div>
  );
}

/* ==========================================
   GAME 1: SPACE BILLIONS SAVIOR
========================================== */
function SpaceGame({ onGameEnd }: { onGameEnd: (score: number) => void }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [numDigits, setNumDigits] = useState<number>(9);
  const [currentQuestion, setCurrentQuestion] = useState<{
    text: string;
    num: string;
    options: string[];
    correct: string;
  } | null>(null);

  const generateQuestion = () => {
    // Determine level based on current score
    const digitsCount = score < 30 ? 9 : score < 60 ? 11 : 12;
    setNumDigits(digitsCount);

    const type = Math.random() > 0.5 ? 'place_value' : 'compare';
    
    if (type === 'place_value') {
      // e.g. What is the value of 7 in 27,532,000
      let baseVal = 0;
      if (digitsCount === 9) {
        // Hundreds of Millions
        baseVal = Math.floor(100000000 + Math.random() * 899999999);
      } else {
        // Billions
        baseVal = Math.floor(1000000000 + Math.random() * 98999999999);
      }
      const numStr = baseVal.toString();
      // pick a digit at random position
      const digitsListArr = numStr.substring(0, numStr.length - 2).split('');
      const randIdx = Math.floor(Math.random() * digitsListArr.length);
      const chosenDigit = digitsListArr[randIdx];
      const placeValueMultiplier = Math.pow(10, numStr.length - 1 - randIdx);
      const valAmount = parseInt(chosenDigit) * placeValueMultiplier;
      
      const formattedNum = Number(numStr).toLocaleString();
      const formattedValAmount = valAmount.toLocaleString();
      
      // options
      const badOption1 = (parseInt(chosenDigit) * Math.pow(10, Math.max(3, numStr.length - 1 - randIdx + (Math.random() > 0.5 ? 1 : -1)))).toLocaleString();
      const badOption2 = (Math.max(1, parseInt(chosenDigit) - 1) * placeValueMultiplier).toLocaleString();
      const badOption3 = (placeValueMultiplier).toLocaleString();
      
      // Shuffle options
      const optSet = new Set([formattedValAmount, badOption1, badOption2, badOption3]);
      while (optSet.size < 4) {
        optSet.add(Math.floor(Math.random() * 1000000).toLocaleString());
      }
      const options = Array.from(optSet).sort(() => Math.random() - 0.5);

      setCurrentQuestion({
        text: `ما هي القيمة المنزلية والعددية للرقم الملون بالأحمر (${chosenDigit}) في القيمة المعروضة؟`,
        num: formattedNum.replace(chosenDigit, `<span class="text-rose-500 font-extrabold px-1 animate-pulse underline">${chosenDigit}</span>`),
        options: options.map(o => toEasternArabic(o)),
        correct: toEasternArabic(formattedValAmount)
      });
    } else {
      // Comparison: e.g. Is A > B or < B?
      let numA = 0;
      let numB = 0;
      if (digitsCount === 9) {
        numA = Math.floor(10000000 + Math.random() * 89900000);
        numB = numA + (Math.random() > 0.5 ? 100 : -100);
      } else {
        numA = Math.floor(1000000000 + Math.random() * 8990000000);
        numB = numA + (Math.random() > 0.5 ? 1000 : -1000);
      }
      
      const formattedA = numA.toLocaleString();
      const formattedB = numB.toLocaleString();
      const operator = numA > numB ? 'أكبر من (>)' : numA < numB ? 'أصغر من (<)' : '=';
      
      // We will present options: >, <, =
      setCurrentQuestion({
        text: `قارن بين العددين وحدد الإشارة الصحيحة للحفاظ على الاتجاه الفضائي:`,
        num: `${formattedA}  _______  ${formattedB}`,
        options: ['>', '<', '='],
        correct: numA > numB ? '>' : numA < numB ? '<' : '='
      });
    }
  };

  const handleAnswer = (choice: string) => {
    if (!currentQuestion) return;
    if (choice === currentQuestion.correct) {
      playAppSound('win');
      setScore(s => s + 10);
      generateQuestion();
    } else {
      playAppSound('lose');
      setLives(l => {
        const remaining = l - 1;
        if (remaining <= 0) {
          setIsPlaying(false);
          onGameEnd(score + 10);
        }
        return remaining;
      });
      generateQuestion();
    }
  };

  const startGame = () => {
    playAppSound('click');
    setScore(0);
    setLives(3);
    setIsPlaying(true);
    generateQuestion();
  };

  return (
    <div className="bg-slate-900 border border-indigo-950/70 p-6 rounded-2xl shadow-xl space-y-6 text-white min-h-[450px] relative overflow-hidden flex flex-col justify-between">
      {/* Background space elements */}
      <div className="absolute inset-0 opacity-15 pointer-events-none">
        <div className="absolute top-10 left-1/4 w-1.5 h-1.5 bg-white rounded-full animate-ping" />
        <div className="absolute top-1/2 left-2/3 w-1 h-1 bg-white rounded-full animate-pulse" />
        <div className="absolute top-1/4 left-3/4 w-2 h-2 bg-yellow-200 rounded-full" />
      </div>

      <div className="flex justify-between items-center pb-4 border-b border-indigo-950 z-10">
        <div className="flex items-center gap-2">
          <Rocket className="w-5 h-5 text-indigo-400" />
          <span className="font-bold text-sm">منقذ مركبة المليارات الفضائية</span>
        </div>
        <div className="flex gap-4 text-xs font-semibold">
          <span className="bg-indigo-950/80 px-3 py-1.5 rounded-lg border border-indigo-900">
            النتيجة: {toEasternArabic(score)}
          </span>
          <span className="bg-rose-950/60 px-3 py-1.5 rounded-lg border border-rose-900 flex gap-1">
            الأرواح: {Array.from({ length: 3 }).map((_, i) => (
              <span key={i} className={i < lives ? "text-rose-500 font-bold" : "text-slate-600"}>
                ♥
              </span>
            ))}
          </span>
        </div>
      </div>

      {!isPlaying ? (
        <div className="py-12 flex flex-col items-center justify-center text-center space-y-6 z-10">
          <Rocket className="w-16 h-16 text-indigo-400 animate-bounce" />
          <h2 className="text-xl font-bold text-white">المركبة جاهزة للانطلاق!</h2>
          <p className="text-slate-400 text-xs max-w-sm">
            أجب بصورة صحيحة عن القيمة المنزلية للأرقام والمقارنات حتى مئات المليارات لحماية درع الغلاف الجوي للمركبة من التحطم.
          </p>
          {score > 0 && (
            <div className="bg-indigo-950/60 px-6 py-3 rounded-xl border border-indigo-900 space-y-1">
              <span className="block text-slate-400 text-xs">لقد جمعت في رحلتك الأخيرة</span>
              <span className="text-lg font-bold text-amber-400">{toEasternArabic(score)} نقطة !</span>
            </div>
          )}
          <button 
            onClick={startGame}
            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all cursor-pointer shadow-lg shadow-indigo-600/30 text-sm"
          >
            {score === 0 ? "ابدأ الرحلة الفضائية" : "حلق مجدداً"}
          </button>
        </div>
      ) : (
        <div className="space-y-6 flex-1 flex flex-col justify-between z-10 pt-4">
          <div className="space-y-4 text-center">
            <h3 className="text-sm font-semibold text-slate-300">
              {currentQuestion?.text}
            </h3>
            
            <div className="bg-indigo-950/40 p-6 rounded-2xl border border-indigo-900/60 inline-block min-w-[280px]">
              {currentQuestion?.num && currentQuestion.num.includes('span') ? (
                <div 
                  className="font-mono text-2xl font-bold tracking-wider" 
                  dangerouslySetInnerHTML={{ __html: toEasternArabic(currentQuestion.num.replace(/[^<>\/\w\s=\"\-\.,]/g, (char) => toEasternArabic(char))) }}
                />
              ) : (
                <p className="font-mono text-2xl font-bold tracking-wider">
                  {currentQuestion?.num ? toEasternArabic(currentQuestion.num) : ''}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4">
            {currentQuestion?.options.map((option, idx) => (
              <motion.button
                whileTap={{ scale: 0.98 }}
                key={idx}
                onClick={() => handleAnswer(option)}
                className="bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 hover:border-indigo-500 p-4 rounded-xl font-bold text-center text-sm transition-all focus:outline-none cursor-pointer"
              >
                {option}
              </motion.button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ==========================================
   GAME 2: ROOT & EXPONENT VOLCANO
========================================== */
function VolcanoGame({ onGameEnd }: { onGameEnd: (score: number) => void }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [lavaLevel, setLavaLevel] = useState(0); // 0 to 100 %
  const [currentQuestion, setCurrentQuestion] = useState<{
    text: string;
    correct: string;
    options: string[];
  } | null>(null);

  const loopRef = useRef<NodeJS.Timeout | null>(null);

  // Lava rising mechanism
  useEffect(() => {
    if (isPlaying) {
      loopRef.current = setInterval(() => {
        setLavaLevel(level => {
          const increment = 1 + score / 50; 
          const nextLevel = level + increment;
          if (nextLevel >= 100) {
            setIsPlaying(false);
            onGameEnd(score);
            playAppSound('lose');
          }
          return nextLevel;
        });
      }, 250);
    } else {
      if (loopRef.current) clearInterval(loopRef.current);
    }
    return () => {
      if (loopRef.current) clearInterval(loopRef.current);
    };
  }, [isPlaying, score]);

  const generateQuestion = () => {
    const isExponent = Math.random() > 0.5;
    
    if (isExponent) {
      // Exponents representing standard textbook values
      const bases = [2, 3, 4, 5, 10];
      const exponents = [2, 3, 4];
      const base = bases[Math.floor(Math.random() * bases.length)];
      const exponent = base === 5 ? (Math.random() > 0.5 ? 2 : 3) : base === 10 ? (Math.random() > 0.5 ? 2 : 3) : exponents[Math.floor(Math.random() * exponents.length)];
      
      const val = Math.pow(base, exponent);
      const correctAnswer = toEasternArabic(val);
      
      // decoy answers
      const decoy1 = toEasternArabic(base * exponent);
      const decoy2 = toEasternArabic(Math.pow(base, exponent + 1));
      const decoy3 = toEasternArabic(Math.pow(base, exponent) - (Math.random() > 0.5 ? 2 : -2));
      
      const optSet = new Set([correctAnswer, decoy1, decoy2, decoy3]);
      const options = Array.from(optSet).sort(() => Math.random() - 0.5);

      setCurrentQuestion({
        text: `ما حاصل قوة المقدار المكتوب:  (${toEasternArabic(base)}) أس (${toEasternArabic(exponent)})  أو  ${toEasternArabic(base)}^${toEasternArabic(exponent)} ؟`,
        correct: correctAnswer,
        options
      });
    } else {
      // Roots
      const isCube = Math.random() > 0.5;
      if (isCube) {
        const cubs = [1, 2, 3, 4, 5, 10];
        const chosen = cubs[Math.floor(Math.random() * cubs.length)];
        const cubeNum = Math.pow(chosen, 3);
        const correctAnswer = toEasternArabic(chosen);
        
        const decoy1 = toEasternArabic(chosen + 1);
        const decoy2 = toEasternArabic(Math.max(1, chosen - 1));
        const decoy3 = toEasternArabic(Math.pow(chosen, 2));

        const optSet = new Set([correctAnswer, decoy1, decoy2, decoy3]);
        const options = Array.from(optSet).sort(() => Math.random() - 0.5);

        setCurrentQuestion({
          text: `أوجد قيمة الجذر التكعيبي التالي: ∛${toEasternArabic(cubeNum)} ؟`,
          correct: correctAnswer,
          options
        });
      } else {
        const squares = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
        const chosen = squares[Math.floor(Math.random() * squares.length)];
        const sqNum = Math.pow(chosen, 2);
        const correctAnswer = toEasternArabic(chosen);
        
        const decoy1 = toEasternArabic(chosen + 2);
        const decoy2 = toEasternArabic(Math.max(1, chosen - 2));
        const decoy3 = toEasternArabic(chosen * 2);

        const optSet = new Set([correctAnswer, decoy1, decoy2, decoy3]);
        const options = Array.from(optSet).sort(() => Math.random() - 0.5);

        setCurrentQuestion({
          text: `أوجد قيمة الجذر التربيعي التالي: √${toEasternArabic(sqNum)} ؟`,
          correct: correctAnswer,
          options
        });
      }
    }
  };

  const handleAnswer = (choice: string) => {
    if (!currentQuestion) return;
    if (choice === currentQuestion.correct) {
      playAppSound('win');
      setScore(s => s + 15);
      // Suppress lava back 25%
      setLavaLevel(l => Math.max(0, l - 25));
      generateQuestion();
    } else {
      playAppSound('lose');
      // Lava rises 10% more
      setLavaLevel(l => Math.min(100, l + 15));
      generateQuestion();
    }
  };

  const startGame = () => {
    playAppSound('click');
    setScore(0);
    setLavaLevel(0);
    setIsPlaying(true);
    generateQuestion();
  };

  return (
    <div className="bg-slate-900 border border-rose-950/70 p-6 rounded-2xl shadow-xl space-y-6 text-white min-h-[450px] relative overflow-hidden flex flex-col justify-between">
      {/* Lava fill indicator at the bottom/left */}
      <div 
        className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-rose-800 via-rose-600 to-amber-500 transition-all duration-300"
        style={{ height: `${lavaLevel}%`, opacity: 0.25 }}
      />

      <div className="flex justify-between items-center pb-4 border-b border-rose-950/60 z-10">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-rose-500 animate-pulse" />
          <span className="font-bold text-sm">بركان الأسس والجذور الثائر</span>
        </div>
        <div className="flex gap-4 text-xs font-semibold">
          <span className="bg-rose-950 px-3 py-1.5 rounded-lg border border-rose-900">
            الحصاد: {toEasternArabic(score)} نقطة
          </span>
          <span className="bg-amber-950/60 px-3 py-1.5 rounded-lg border border-amber-900">
            حرارة البركان: {toEasternArabic(Math.round(lavaLevel))}%
          </span>
        </div>
      </div>

      {!isPlaying ? (
        <div className="py-12 flex flex-col items-center justify-center text-center space-y-6 z-10">
          <Flame className="w-16 h-16 text-rose-500 animate-bounce" />
          <h2 className="text-xl font-bold text-white">البركان ثائر ويحتاج لتبريد!</h2>
          <p className="text-slate-400 text-xs max-w-sm">
            كل إجابة صحيحة تطلق تبريداً سرياً فائقاً يهبط بالبركان للأفل. فهل تستطيع حل الأسس والجذور قبل أن تمتلئ الفوهة بالكامل وتثور الحمم؟!
          </p>
          {score > 0 && (
            <div className="bg-rose-950/60 px-6 py-3 rounded-xl border border-rose-900 space-y-1">
              <span className="text-slate-350 text-xs">مستواك الأخير المحقق</span>
              <span className="text-lg font-bold text-rose-400 block">{toEasternArabic(score)} نقطة !</span>
            </div>
          )}
          <button 
            onClick={startGame}
            className="px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition-all cursor-pointer shadow-lg shadow-rose-600/30 text-sm"
          >
            تحدي وحل البركان الآن
          </button>
        </div>
      ) : (
        <div className="space-y-6 flex-1 flex flex-col justify-between z-10 pt-4">
          <div className="space-y-4 text-center">
            <h3 className="text-sm font-semibold text-slate-350">
              {currentQuestion?.text}
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4">
            {currentQuestion?.options.map((option, idx) => (
              <motion.button
                whileTap={{ scale: 0.98 }}
                key={idx}
                onClick={() => handleAnswer(option)}
                className="bg-amber-950/20 hover:bg-slate-800/80 border border-slate-700 hover:border-rose-500 p-4 rounded-xl font-extrabold text-center text-lg transition-all focus:outline-none cursor-pointer"
              >
                {option}
              </motion.button>
            ))}
          </div>

          {/* Visual warnings if lava level is critical */}
          {lavaLevel > 70 && (
            <div className="text-rose-400 text-xs font-bold text-center animate-pulse pt-2">
              تحذير! الحمم البركانية على وشك الغليان الفائق! أجب بسرعة!
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ==========================================
   GAME 3: AL-NAHDA MARKET TYCOON
========================================== */
interface MarketTask {
  text: string;
  type: 'profit' | 'loss' | 'zakat';
  originalAmt: number;
  param: number; // percent or division
  questionText: string;
  answer: string;
}

function MarketGame({ onGameEnd }: { onGameEnd: (score: number) => void }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [customerOrder, setCustomerOrder] = useState<number>(1);
  const [capital, setCapital] = useState<number>(300000); // 300,000 Ryials
  const [inputValue, setInputValue] = useState('');
  const [currentTask, setCurrentTask] = useState<MarketTask | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const generateTask = () => {
    setStatusMessage(null);
    setInputValue('');
    const types: ('profit' | 'loss' | 'zakat')[] = ['profit', 'loss', 'zakat'];
    const chosenType = types[Math.floor(Math.random() * types.length)];

    let originalAmt = 0;
    let param = 0;
    let questionText = '';
    let answer = '';

    if (chosenType === 'profit') {
      originalAmt = Math.floor(10 + Math.random() * 90) * 1000; // e.g. 50,000
      param = Math.random() > 0.5 ? 10 : 20; // 10% or 20%
      const profit = (originalAmt * param) / 100;
      questionText = `اشترى سوق النهضة سلعاً بقيمة (${toEasternArabic(originalAmt)}) ريال، وباعها بربح مئوي نسبته (${toEasternArabic(param)}%). فما هو مقدار المكسب الصافي بالريال؟`;
      answer = toEasternArabic(profit);
    } else if (chosenType === 'loss') {
      originalAmt = Math.floor(20 + Math.random() * 80) * 1000;
      param = 5; // 5% loss
      const loss = (originalAmt * param) / 100;
      questionText = `اشترت صالة السوق مواداً بملغ تكلّف (${toEasternArabic(originalAmt)}) ريال، وبسبب ظروف الشحن بيعت بخسارة مسجلة قدرها (${toEasternArabic(param)}%). فما هو حجم الخسارة بالريال؟`;
      answer = toEasternArabic(loss);
    } else {
      // Zakat of wealth
      // e.g. Zakat on 400,000 is 10,000
      originalAmt = Math.floor(2 + Math.random() * 38) * 100000; // 200,000 - 4,000,000
      const zakat = originalAmt / 40;
      questionText = `رأس مال سوق النهضة المدخر بعد حول كامل بلغ (${toEasternArabic(originalAmt)}) ريال. احسب فريضة زكاة المال بـ (ربع العشر أو القسمة على ٤٠) لتطير البركة في أرجاء السوق:`;
      answer = toEasternArabic(zakat);
    }

    setCurrentTask({
      text: `المهمة الحالية للتاجر رقم ${toEasternArabic(customerOrder)}`,
      type: chosenType,
      originalAmt,
      param,
      questionText,
      answer
    });
  };

  const checkAnswer = () => {
    if (!currentTask) return;
    const cleanInput = sanitizeInputToEastern(inputValue).trim();
    if (cleanInput === currentTask.answer) {
      playAppSound('win');
      setScore(s => s + 20);
      const isZakat = currentTask.type === 'zakat';
      const change = currentTask.type === 'profit' ? 10000 : currentTask.type === 'loss' ? -15000 : -2000;
      setCapital(c => Math.max(10000, c + change));
      setStatusMessage({
        type: 'ok',
        text: 'أحسنتم! العملية التجارية تمت بنجاح باهر واكتمل الحساب بدقة فائقة.'
      });
      setCustomerOrder(o => o + 1);
      setTimeout(() => {
        generateTask();
      }, 2000);
    } else {
      playAppSound('lose');
      setCapital(c => Math.max(5000, c - 8000));
      setStatusMessage({
        type: 'err',
        text: `خطأ تجاري! الحساب المطلوب الصحيح هو: (${currentTask.answer}) ريال. أعد التدقيق!`
      });
    }
  };

  const startGame = () => {
    playAppSound('click');
    setScore(0);
    setCapital(300000);
    setCustomerOrder(1);
    setIsPlaying(true);
    setStatusMessage(null);
    setInputValue('');
    // setTimeout to trigger generator
    setTimeout(() => {
      // Create manually the first one to avoid empty state
      const task: MarketTask = {
        text: "مهمة البداية لتأسيس السوق",
        type: 'zakat',
        originalAmt: 400000,
        param: 40,
        questionText: `رأس مالي مخزن بنهاية الحول بلغ (٤٠٠,٠٠٠) ريال. احسب مقدار زكاة ماله الواجب شرعاً؟ (اقسم على ٤٠)`,
        answer: toEasternArabic(10000)
      };
      setCurrentTask(task);
    }, 100);
  };

  const handleNumpad = (digit: string) => {
    playAppSound('click');
    setInputValue(v => v + digit);
  };

  return (
    <div className="bg-slate-900 border border-emerald-950/70 p-6 rounded-2xl shadow-xl space-y-6 text-white min-h-[450px] relative overflow-hidden flex flex-col justify-between">
      <div className="flex justify-between items-center pb-4 border-b border-emerald-950 z-10">
        <div className="flex items-center gap-2">
          <ShoppingCart className="w-5 h-5 text-emerald-400" />
          <span className="font-bold text-sm">تاجر سوق النهضة الذكي</span>
        </div>
        <div className="flex gap-4 text-xs font-semibold">
          <span className="bg-emerald-950 px-3 py-1.5 rounded-lg border border-emerald-900">
            رأس المال: {toEasternArabic(capital)} ريال
          </span>
          <span className="bg-indigo-950 px-3 py-1.5 rounded-lg border border-indigo-900">
            أجر العمليات: {toEasternArabic(score)} نقطة
          </span>
        </div>
      </div>

      {!isPlaying ? (
        <div className="py-12 flex flex-col items-center justify-center text-center space-y-6 z-10 animate-fade-in">
          <ShoppingCart className="w-16 h-16 text-emerald-400 animate-bounce" />
          <h2 className="text-xl font-bold text-white">تأسيس وإدارة سوق النهضة</h2>
          <p className="text-slate-400 text-xs max-w-sm">
            احسب قيمة المكسب والربح المئوي ومقادير الخصومات لزبائن السوق ومقدار الزكاة المستحقة بدقة لزيادة رأس مالك وتنمية مبيعات سوق مدرسة النهضة الرائد.
          </p>
          <button 
            onClick={startGame}
            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-all cursor-pointer shadow-lg shadow-emerald-600/30 text-sm"
          >
            اسس المتجر وابدأ التداول
          </button>
        </div>
      ) : (
        <div className="space-y-6 flex-1 flex flex-col justify-between z-10 pt-4">
          <div className="text-center space-y-3">
            <span className="px-3 py-1 bg-emerald-950/80 border border-emerald-900 text-emerald-300 rounded-full text-xs font-semibold">
              {currentTask?.text}
            </span>
            <div className="text-sm border border-slate-800 bg-slate-950/60 p-4 rounded-xl leading-relaxed text-slate-300">
              {currentTask?.questionText}
            </div>
          </div>

          {statusMessage && (
            <div className={`p-3 rounded-xl border text-center text-xs font-bold leading-relaxed ${
              statusMessage.type === 'ok' 
                ? 'bg-emerald-950/60 border-emerald-900/60 text-emerald-400' 
                : 'bg-rose-950/60 border-rose-900/60 text-rose-400'
            }`}>
              {statusMessage.text}
            </div>
          )}

          <div className="space-y-4">
            <div className="flex gap-2">
              <input 
                type="text"
                placeholder="أدخل ناتج الحساب من لوحة الأرقام أدناه..."
                value={inputValue}
                onChange={(e) => setInputValue(sanitizeInputToEastern(e.target.value))}
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-center font-bold text-lg focus:outline-none focus:border-emerald-500"
              />
              <button 
                onClick={checkAnswer}
                className="px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-all cursor-pointer text-sm"
              >
                تأكيد الصفقة التجاري
              </button>
            </div>

            {/* Custom school touch-pad for easy Eastern numbers entry on any device */}
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2">
              <div className="grid grid-cols-5 gap-2">
                {['١', '٢', '٣', '٤', '٥'].map((digit) => (
                  <button
                    key={digit}
                    onClick={() => handleNumpad(digit)}
                    className="bg-slate-800 hover:bg-slate-700 p-2.5 rounded-lg text-sm font-bold text-center transition-all focus:outline-none cursor-pointer"
                  >
                    {digit}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-5 gap-2">
                {['٦', '٧', '٨', '٩', '٠'].map((digit) => (
                  <button
                    key={digit}
                    onClick={() => handleNumpad(digit)}
                    className="bg-slate-800 hover:bg-slate-700 p-2.5 rounded-lg text-sm font-bold text-center transition-all focus:outline-none cursor-pointer"
                  >
                    {digit}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => { playAppSound('click'); setInputValue(''); }}
                  className="bg-rose-950/60 hover:bg-rose-900 border border-rose-900 p-2 rounded-lg text-xs font-bold text-center text-rose-400 cursor-pointer"
                >
                  مسح المكتوب كله
                </button>
                <button
                  onClick={() => { playAppSound('click'); setInputValue(v => v.slice(0, -1)); }}
                  className="bg-slate-800 hover:bg-slate-700 p-2 rounded-lg text-xs font-bold text-center text-slate-300 cursor-pointer"
                >
                  حذف رقم واحد
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
