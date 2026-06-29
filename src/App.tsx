/**
 * Main application dashboard for Riyadh & Al-Nahda Modern Schools.
 * Provides custom RTL layout, lessons explorer, practice quizzes,
 * worksheets printing wizard, and math games dashboard.
 * 
 * Prepared by Teacher Wadeea Al-Haj.
 * 
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  BookOpen, Trophy, PlayCircle, Printer, CheckCircle2, 
  AlertCircle, ChevronLeft, Calendar, FileText, Sparkles, User, Award, CheckCircle, HelpCircle, Info,
  Settings, Sliders, Volume2, VolumeX, Star, Check, Share2, Copy, LogOut, Lock, Mail, Eye, EyeOff,
  Users, Search, Trash2, Plus, Minus, RefreshCw, ShieldAlert
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { mathUnits, MathLesson, MathUnit } from './data';
import { toEasternArabic, sanitizeInputToEastern, areAnswersEqual, playAppSound } from './utils';
import Fraction, { AutoFraction, renderTextWithFractions } from './components/Fraction';
import MathGames from './components/MathGames';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { 
  auth, 
  db,
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  getDocs, 
  updateDoc, 
  deleteDoc 
} from './firebase';


interface FloatingSticker {
  id: string;
  emoji: string;
  text: string;
  x: number;
  y: number;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  
  const isAdmin = currentUser?.email === 'wadeealhag1@gmail.com' && currentUser?.role === 'admin';
  const isTeacher = currentUser?.role === 'teacher';
  const isSupervisor = currentUser?.role === 'supervisor';
  const isParent = currentUser?.role === 'parent';
  const isStaffOrAdmin = isAdmin || isTeacher || isSupervisor || isParent;

  // Admin Dashboard States
  const [adminStudents, setAdminStudents] = useState<any[]>([]);
  const [adminLoading, setAdminLoading] = useState<boolean>(false);
  const [adminSearchQuery, setAdminSearchQuery] = useState<string>('');
  const [adminEditingStudent, setAdminEditingStudent] = useState<any | null>(null);
  const [adminEditingScore, setAdminEditingScore] = useState<string>('');
  const [adminError, setAdminError] = useState<string>('');

  // Auth Form State Variables
  const [loginMode, setLoginMode] = useState<'student' | 'staff' | 'admin'>('student');
  const [selectedStaffRole, setSelectedStaffRole] = useState<'teacher' | 'supervisor' | 'parent'>('teacher');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Global Config for Student Entrance Password
  const [studentEntrancePassword, setStudentEntrancePassword] = useState<string>('1234');
  const [adminStudentPasscodeEdit, setAdminStudentPasscodeEdit] = useState<string>('1234');
  const [typedStudentPassword, setTypedStudentPassword] = useState<string>('');
  const [isSavingSchoolPassword, setIsSavingSchoolPassword] = useState<boolean>(false);

  // Dynamic Credentials for Staff Members
  const [teacherEmail, setTeacherEmail] = useState<string>('teacher@nahda.com');
  const [teacherPassword, setTeacherPassword] = useState<string>('teacher2026');
  const [supervisorEmail, setSupervisorEmail] = useState<string>('supervisor@nahda.com');
  const [supervisorPassword, setSupervisorPassword] = useState<string>('supervisor2026');
  const [parentEmail, setParentEmail] = useState<string>('parent@nahda.com');
  const [parentPassword, setParentPassword] = useState<string>('parent2026');

  // Input states in Admin Settings Panel for changing these
  const [adminTeacherEmailEdit, setAdminTeacherEmailEdit] = useState<string>('teacher@nahda.com');
  const [adminTeacherPasswordEdit, setAdminTeacherPasswordEdit] = useState<string>('teacher2026');
  const [adminSupervisorEmailEdit, setAdminSupervisorEmailEdit] = useState<string>('supervisor@nahda.com');
  const [adminSupervisorPasswordEdit, setAdminSupervisorPasswordEdit] = useState<string>('supervisor2026');
  const [adminParentEmailEdit, setAdminParentEmailEdit] = useState<string>('parent@nahda.com');
  const [adminParentPasswordEdit, setAdminParentPasswordEdit] = useState<string>('parent2026');

  // Visitors history list
  const [adminVisitors, setAdminVisitors] = useState<any[]>([]);
  const [adminVisitorsLoading, setAdminVisitorsLoading] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<'lessons' | 'quizzes' | 'games' | 'printables' | 'admin'>('lessons');

  const [selectedUnit, setSelectedUnit] = useState<MathUnit>(mathUnits[0]);
  const [selectedLesson, setSelectedLesson] = useState<MathLesson>(mathUnits[0].lessons[0]);
  
  // Custom Settings for personalization and gamification
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('alnahda_sound_enabled');
    return saved !== 'false';
  });
  const [graphicsEnabled, setGraphicsEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('alnahda_graphics_enabled');
    return saved !== 'false';
  });
  const [difficultyLevel, setDifficultyLevel] = useState<'easy' | 'medium' | 'hard'>(() => {
    const saved = localStorage.getItem('alnahda_difficulty_level');
    return (saved as any) || 'medium';
  });
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [mobileFrameMode, setMobileFrameMode] = useState<boolean>(false);

  // Floating reward stickers/emojis reacting on success
  const [stickers, setStickers] = useState<FloatingSticker[]>([]);

  // Student local state tracker
  const [score, setScore] = useState<number>(() => {
    const saved = localStorage.getItem('alnahda_student_score');
    return saved ? parseInt(saved, 10) : 0;
  });

  // Track progress of lesson exercises answered correctly
  const [solvedExercises, setSolvedExercises] = useState<Set<string>>(() => {
    const saved = localStorage.getItem('alnahda_solved_exercises');
    return saved ? new Set(JSON.parse(saved)) : new Set();
  });

  // Individual excercise keyboard input values
  const [exerciseInputs, setExerciseInputs] = useState<{ [key: string]: string }>({});
  const [exerciseFeedbacks, setExerciseFeedbacks] = useState<{ [key: string]: { correct: boolean; show: boolean } }>({});

  // Quiz Mode local states
  const [quizUnit, setQuizUnit] = useState<MathUnit>(mathUnits[0]);
  const [quizStarted, setQuizStarted] = useState(false);
  const [currentQuizQuestions, setCurrentQuizQuestions] = useState<MathLesson['exercises']>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<string[]>([]);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);
  const [quizInputAnswer, setQuizInputAnswer] = useState('');
  const [copiedQuizScore, setCopiedQuizScore] = useState(false);

  // printable assignment worksheet local state
  const [printableLesson, setPrintableLesson] = useState<MathLesson>(mathUnits[0].lessons[0]);

  // States for fractional visual inputs and user entry modes
  const [fractionParts, setFractionParts] = useState<{ [key: string]: { whole: string; num: string; den: string } }>({});
  const [inputMode, setInputMode] = useState<{ [key: string]: 'fraction' | 'normal' }>({});

  // 1. Sync score and solved exercises to Firestore & LocalStorage
  const syncProgressToDb = async (newScore: number, solvedSet: Set<string>) => {
    const activeUser = auth.currentUser || currentUser;
    if (activeUser) {
      try {
        const userDocRef = doc(db, 'users', activeUser.uid);
        await setDoc(userDocRef, {
          uid: activeUser.uid,
          email: activeUser.email || '',
          score: newScore,
          solvedExercises: Array.from(solvedSet)
        }, { merge: true });
      } catch (err) {
        console.error("Error syncing progress to Firestore:", err);
      }
    }
  };

  // 2. Firebase Auth Listener & Local Student Restore
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        // Sync his Firestore profile
        try {
          const userDocRef = doc(db, 'users', user.uid);
          const docSnap = await getDoc(userDocRef);
          if (docSnap.exists()) {
            const userData = docSnap.data();
            setScore(userData.score || 0);
            setSolvedExercises(new Set(userData.solvedExercises || []));
            localStorage.setItem('alnahda_student_score', (userData.score || 0).toString());
            localStorage.setItem('alnahda_solved_exercises', JSON.stringify(userData.solvedExercises || []));
          } else {
            const newUserData = {
              uid: user.uid,
              email: user.email || '',
              score: 0,
              solvedExercises: []
            };
            await setDoc(userDocRef, newUserData);
            setScore(0);
            setSolvedExercises(new Set());
          }
        } catch (err) {
          console.error("Error fetching user document from Firestore:", err);
        }
      } else {
        // Restore locally cached student sessions
        const cachedId = localStorage.getItem('alnahda_cached_student_id');
        const cachedName = localStorage.getItem('alnahda_cached_student_name');
        const cachedRole = localStorage.getItem('alnahda_cached_student_role') || 'student';
        if (cachedId && cachedName) {
          const isStudentRole = cachedRole === 'student';
          const isStaffRole = cachedRole === 'teacher' || cachedRole === 'supervisor' || cachedRole === 'parent';
          setCurrentUser({
            uid: cachedId,
            email: cachedName,
            role: cachedRole,
            isStudent: isStudentRole,
            isStaff: isStaffRole
          });
          if (isStudentRole) {
            const savedScore = localStorage.getItem('alnahda_student_score');
            if (savedScore) setScore(parseInt(savedScore, 10));
            const savedSolved = localStorage.getItem('alnahda_solved_exercises');
            if (savedSolved) setSolvedExercises(new Set(JSON.parse(savedSolved)));
          }
        } else {
          setCurrentUser(null);
        }
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 2b. Load school custom entrance configurations inside sandboxed Firestore
  useEffect(() => {
    const fetchGlobalEntranceConfig = async () => {
      try {
        const configDocRef = doc(db, 'config', 'settings');
        const docSnap = await getDoc(configDocRef);
        if (docSnap.exists()) {
          const cfgData = docSnap.data();
          if (cfgData) {
            if (cfgData.studentEntrancePassword) {
              setStudentEntrancePassword(cfgData.studentEntrancePassword);
              setAdminStudentPasscodeEdit(cfgData.studentEntrancePassword);
            }
            if (cfgData.teacherEmail) {
              setTeacherEmail(cfgData.teacherEmail);
              setAdminTeacherEmailEdit(cfgData.teacherEmail);
            }
            if (cfgData.teacherPassword) {
              setTeacherPassword(cfgData.teacherPassword);
              setAdminTeacherPasswordEdit(cfgData.teacherPassword);
            }
            if (cfgData.supervisorEmail) {
              setSupervisorEmail(cfgData.supervisorEmail);
              setAdminSupervisorEmailEdit(cfgData.supervisorEmail);
            }
            if (cfgData.supervisorPassword) {
              setSupervisorPassword(cfgData.supervisorPassword);
              setAdminSupervisorPasswordEdit(cfgData.supervisorPassword);
            }
            if (cfgData.parentEmail) {
              setParentEmail(cfgData.parentEmail);
              setAdminParentEmailEdit(cfgData.parentEmail);
            }
            if (cfgData.parentPassword) {
              setParentPassword(cfgData.parentPassword);
              setAdminParentPasswordEdit(cfgData.parentPassword);
            }
          }
        } else {
          // Attempt initializing standard entrance password and staff logins
          const defaultCfg = {
            studentEntrancePassword: '1234',
            teacherEmail: 'teacher@nahda.com',
            teacherPassword: 'teacher2026',
            supervisorEmail: 'supervisor@nahda.com',
            supervisorPassword: 'supervisor2026',
            parentEmail: 'parent@nahda.com',
            parentPassword: 'parent2026'
          };
          await setDoc(configDocRef, defaultCfg, { merge: true });
        }
      } catch (e) {
        console.warn("Notice: could not load global entrance config:", e);
      }
    };
    fetchGlobalEntranceConfig();
  }, []);

  // 3. Web Locks for Copy, Right-Click, Edit Prevention
  useEffect(() => {
    // Disable right-click context menu
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    document.addEventListener('contextmenu', handleContextMenu);

    // Disable copy/cut/devtools keybinds
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrl = e.ctrlKey || e.metaKey;
      const key = (e.key || '').toLowerCase();
      
      if (
        (isCtrl && (key === 'c' || key === 'x' || key === 'u' || key === 's')) ||
        e.key === 'F12' ||
        (isCtrl && e.shiftKey && (key === 'i' || key === 'j' || key === 'c'))
      ) {
        e.preventDefault();
        return false;
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // 4. Admin Supervision Panel Logic - record access tracks and manage staff logs
  const recordVisitor = async (name: string, role: string) => {
    try {
      const vId = 'vst_' + Math.random().toString(36).substring(2, 11);
      await setDoc(doc(db, 'visitors', vId), {
        id: vId,
        name: name,
        role: role,
        timestamp: new Date().toISOString()
      });
    } catch (e) {
      console.warn("Could not save visitor trace:", e);
    }
  };

  const fetchStudents = async () => {
    if (!isStaffOrAdmin) return;
    setAdminLoading(true);
    setAdminError('');
    try {
      const querySnapshot = await getDocs(collection(db, 'users'));
      const list: any[] = [];
      querySnapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() });
      });
      setAdminStudents(list);
    } catch (err: any) {
      console.error(err);
      setAdminError('فشل تحميل قائمة الطلاب: ' + err.message);
    } finally {
      setAdminLoading(false);
    }
  };

  const fetchVisitors = async () => {
    if (!isAdmin) return;
    setAdminVisitorsLoading(true);
    try {
      const querySnapshot = await getDocs(collection(db, 'visitors'));
      const list: any[] = [];
      querySnapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() });
      });
      // Sort visitors by login timestamp descending (newest first)
      list.sort((a, b) => {
        const tA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const tB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return tB - tA;
      });
      setAdminVisitors(list);
    } catch (err) {
      console.error("Error loading visitors list:", err);
    } finally {
      setAdminVisitorsLoading(false);
    }
  };

  useEffect(() => {
    if (isStaffOrAdmin && activeTab === 'admin') {
      fetchStudents();
      if (isAdmin) {
         fetchVisitors();
      }
    }
  }, [isStaffOrAdmin, activeTab]);

  const handleSaveStaffCredentials = async (role: 'teacher' | 'supervisor' | 'parent', newEmail: string, newPass: string) => {
    const trimmedEmail = newEmail.trim().toLowerCase();
    const trimmedPass = newPass.trim();
    if (!trimmedEmail || !trimmedPass) {
      alert('الرجاء إدخال بيانات صحيحة وغير فارغة');
      return;
    }
    
    try {
      const configDocRef = doc(db, 'config', 'settings');
      let payload: any = {};
      if (role === 'teacher') {
        payload.teacherEmail = trimmedEmail;
        payload.teacherPassword = trimmedPass;
      } else if (role === 'supervisor') {
        payload.supervisorEmail = trimmedEmail;
        payload.supervisorPassword = trimmedPass;
      } else if (role === 'parent') {
        payload.parentEmail = trimmedEmail;
        payload.parentPassword = trimmedPass;
      }
      
      await setDoc(configDocRef, payload, { merge: true });
      
      if (role === 'teacher') {
        setTeacherEmail(trimmedEmail);
        setTeacherPassword(trimmedPass);
      } else if (role === 'supervisor') {
        setSupervisorEmail(trimmedEmail);
        setSupervisorPassword(trimmedPass);
      } else if (role === 'parent') {
        setParentEmail(trimmedEmail);
        setParentPassword(trimmedPass);
      }
      
      playPerfectSound();
      alert('تم تعديل وحفظ وتعميم بيانات الدخول للجهة المعنية بنجاح في المنصة الرقمية! 💾');
    } catch (err: any) {
      console.error("Error updating credentials:", err);
      alert('فشل في حفظ وتعميم البيانات في خوادم الفايربيس: ' + err.message);
    }
  };

  const handleUpdateStudentScore = async (studentId: string, newScoreNum: number) => {
    try {
      const userDocRef = doc(db, 'users', studentId);
      await updateDoc(userDocRef, { score: newScoreNum });
      setAdminStudents(prev => prev.map(student => student.id === studentId ? { ...student, score: newScoreNum } : student));
      setAdminEditingStudent(null);
      playPerfectSound();
    } catch (err: any) {
      alert('حدث خطأ أثناء تعديل الدرجة: ' + err.message);
    }
  };

  const handleResetStudentProgress = async (studentId: string) => {
    if (window.confirm('هل أنت متأكد من تصفير وإعادة تهيئة تقدم هذا الطالب بالكامل؟')) {
      try {
        const userDocRef = doc(db, 'users', studentId);
        await updateDoc(userDocRef, { score: 0, solvedExercises: [] });
        setAdminStudents(prev => prev.map(student => student.id === studentId ? { ...student, score: 0, solvedExercises: [] } : student));
        playPerfectSound();
      } catch (err: any) {
        alert('حدث خطأ أثناء تصفير التقدم: ' + err.message);
      }
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (window.confirm('🚨 تحذير: هل أنت متأكد تماماً من حذف ملف هذا الطالب نهائياً من قاعدة البيانات؟ لا يمكن التراجع عن هذا الإجراء.')) {
      try {
        await deleteDoc(doc(db, 'users', studentId));
        setAdminStudents(prev => prev.filter(student => student.id !== studentId));
        playPerfectSound();
      } catch (err: any) {
        alert('حدث خطأ أثناء حذف الطالب: ' + err.message);
      }
    }
  };

  const handleSaveStudentEntrancePassword = async (newPassword: string) => {
    const trimmed = newPassword.trim();
    if (!trimmed) {
      alert('الرجاء إدخال رمز مرور صحيح وغير فارغ للطلاب');
      return;
    }
    setIsSavingSchoolPassword(true);
    try {
      const configDocRef = doc(db, 'config', 'settings');
      await setDoc(configDocRef, { studentEntrancePassword: trimmed }, { merge: true });
      setStudentEntrancePassword(trimmed);
      playPerfectSound();
      alert('تم تحديث رمز مرور الطلاب بنجاح وتعميمه فوريّاً! الرمز الجديد هو: ' + trimmed);
    } catch (err: any) {
      console.error("Error saving student entrance password:", err);
      alert('فشل حفظ رمز المرور الجديد في السيرفر: ' + err.message);
    } finally {
      setIsSavingSchoolPassword(false);
    }
  };

  const handleFractionPartChange = (exId: string, field: 'whole' | 'num' | 'den', val: string) => {
    const sanitized = sanitizeInputToEastern(val);
    setFractionParts(prev => {
      const current = prev[exId] || { whole: '', num: '', den: '' };
      const updatedParts = { ...current, [field]: sanitized };
      
      const { whole, num, den } = updatedParts;
      let combined = '';
      if (whole && num && den) {
        combined = `${whole} ${num}/${den}`;
      } else if (num && den) {
        combined = `${num}/${den}`;
      } else if (whole) {
        combined = whole;
      } else if (num) {
        combined = num;
      }
      
      setExerciseInputs(prevInputs => ({
        ...prevInputs,
        [exId]: combined
      }));
      
      return {
        ...prev,
        [exId]: updatedParts
      };
    });
  };

  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const downloadWorksheetAsPdf = async () => {
    setIsGeneratingPdf(true);
    playAppSound('perfect');
    try {
      const element = document.getElementById('nahda-school-worksheet');
      if (!element) {
        throw new Error('Element containing worksheet not found');
      }

      // Preserve original styles
      const originalStyle = element.style.cssText;

      // Force high-fidelity desktop proportions during capture (unfolds compressed mobile elements)
      element.style.width = '1024px';
      element.style.maxWidth = '1024px';
      element.style.minWidth = '1024px';
      element.style.position = 'relative';
      element.style.transform = 'none';

      // Render high scaling canvas
      const canvas = await html2canvas(element, {
        scale: 2.2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        width: 1024
      });

      // Restore original styled classes immediately
      element.style.cssText = originalStyle;

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4',
      });

      const imgWidth = 210; 
      const pageHeight = 297; 
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      // First page
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      // Handle multi-pages if layout is very long
      while (heightLeft > 5) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      const lessonCleanTitle = printableLesson.title.replace(/\s+/g, '_');
      pdf.save(`ورقة_عمل_مدارس_النهضة_${lessonCleanTitle}.pdf`);
      
      triggerSuccessFeedback();
    } catch (error) {
      console.error('Error generating PDF:', error);
      // fallback to native print
      window.print();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Utility local scoring update
  const addScore = (pts: number) => {
    const newScore = score + pts;
    setScore(newScore);
    localStorage.setItem('alnahda_student_score', newScore.toString());
    syncProgressToDb(newScore, solvedExercises);
  };

  // Beautiful synthetic sounds
  const playCheerSound = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const playTone = (freq: number, startTime: number, duration: number) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(0.12, startTime + 0.05);
        gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration);
      };
      const now = audioCtx.currentTime;
      playTone(523.25, now, 0.3); // C5
      playTone(659.25, now + 0.08, 0.3); // E5
      playTone(783.99, now + 0.16, 0.4); // G5
      playTone(1046.50, now + 0.24, 0.5); // C6
    } catch (e) {}
  };

  const playMistakeSound = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(293.66, now); // D4
      osc.frequency.linearRampToValueAtTime(196.00, now + 0.25); // Slur down to G3
      gainNode.gain.setValueAtTime(0.08, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } catch (e) {}
  };

  const playPerfectSound = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const now = audioCtx.currentTime;
      const notes = [523.25, 587.33, 659.25, 783.99, 1046.50, 1318.51];
      notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.07);
        gainNode.gain.setValueAtTime(0, now + i * 0.07);
        gainNode.gain.linearRampToValueAtTime(0.12, now + i * 0.07 + 0.04);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.4);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.4);
      });
    } catch (e) {}
  };

  // Spark expressive success sticker
  const triggerSuccessFeedback = () => {
    if (!graphicsEnabled) return;
    const compliments = [
      { emoji: "🌟", text: "رائع جداً!" },
      { emoji: "🏆", text: "بطل الرياضيات!" },
      { emoji: "🧠", text: "ممتاز يا عبقري!" },
      { emoji: "⚡", text: "إجابة عبقرية!" },
      { emoji: "✨", text: "نجم النهضة!" },
      { emoji: "👏", text: "أحسنت!" },
      { emoji: "🎖️", text: "تميز باهر!" },
      { emoji: "🔥", text: "مبدع ومتألق!" },
      { emoji: "🎯", text: "إصابة دقيقة!" }
    ];
    const item = compliments[Math.floor(Math.random() * compliments.length)];
    const id = Math.random().toString();
    const x = Math.floor(Math.random() * 50) + 25; // 25-75% screen horizontal
    const y = Math.floor(Math.random() * 40) + 30; // 30-70% screen vertical
    
    setStickers(prev => [...prev, { id, emoji: item.emoji, text: item.text, x, y }]);
    setTimeout(() => {
      setStickers(prev => prev.filter(s => s.id !== id));
    }, 2800);
  };

  const handleExerciseCheck = (exerciseId: string, correctAnswer: string) => {
    const studentAns = (exerciseInputs[exerciseId] || '').trim();
    if (!studentAns) return;

    const isCorrect = areAnswersEqual(studentAns, correctAnswer) || studentAns === correctAnswer;
    
    setExerciseFeedbacks(prev => ({
      ...prev,
      [exerciseId]: { correct: isCorrect, show: true }
    }));

    if (isCorrect) {
      triggerSuccessFeedback();
      playCheerSound();
      if (!solvedExercises.has(exerciseId)) {
        const updated = new Set<string>(solvedExercises);
        updated.add(exerciseId);
        setSolvedExercises(updated);
        localStorage.setItem('alnahda_solved_exercises', JSON.stringify(Array.from(updated)));
        
        const newScore = score + 10;
        setScore(newScore);
        localStorage.setItem('alnahda_student_score', newScore.toString());
        syncProgressToDb(newScore, updated);
      }
    } else {
      playMistakeSound();
    }
  };

  // Generate 5 random questions for selected unit
  const startQuiz = (unit: MathUnit) => {
    const allUnitExercises: MathLesson['exercises'] = [];
    unit.lessons.forEach(lesson => {
      lesson.exercises.forEach(ex => {
        allUnitExercises.push(ex);
      });
    });

    // Shuffle and pick 5
    const shuffled = [...allUnitExercises].sort(() => Math.random() - 0.5).slice(0, 5);
    setCurrentQuizQuestions(shuffled);
    setQuizUnit(unit);
    setQuizIndex(0);
    setQuizAnswers([]);
    setQuizScore(0);
    setQuizInputAnswer('');
    setQuizFinished(false);
    setQuizStarted(true);
    setCopiedQuizScore(false);
  };

  const submitQuizAnswer = (providedAnswer: string) => {
    const currentQ = currentQuizQuestions[quizIndex];
    const isCorrect = areAnswersEqual(providedAnswer, currentQ.correctAnswer) || providedAnswer.trim() === currentQ.correctAnswer;
    
    const newAnswers = [...quizAnswers, providedAnswer];
    setQuizAnswers(newAnswers);

    let idxScore = 0;
    if (isCorrect) {
      setQuizScore(s => s + 1);
      triggerSuccessFeedback();
      playCheerSound();
      idxScore = 20; // 20 pts per correct quiz item
      addScore(20);
    } else {
      playMistakeSound();
    }

    if (quizIndex < currentQuizQuestions.length - 1) {
      setQuizIndex(quizIndex + 1);
      setQuizInputAnswer('');
    } else {
      setQuizFinished(true);
      // Perfect overall score effect
      if (quizScore + (isCorrect ? 1 : 0) === 5) {
        setTimeout(() => playPerfectSound(), 600);
      }
    }
  };

  const currentGregorianDate = "٣١ مايو ٢٠٢٦ م";
  const currentHijriDate = "١٤ ذو الحجة ١٤٤٧ هـ";

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 font-sans" dir="rtl">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600 mb-4" />
        <p className="text-sm font-extrabold text-slate-650 dark:text-slate-300 animate-pulse font-sans">جاري تحميل منصة النهضة للرياضيات...</p>
      </div>
    );
  }

  if (!currentUser) {
    const handleStudentLoginSubmit = async (studentName: string, studentPass: string) => {
      const trimmedName = studentName.trim();
      if (!trimmedName || trimmedName.length < 3) {
        setAuthError('الرجاء كتابة الاسم الكامل (ثلاثي أو رباعي على الأقل) للمرور.');
        return;
      }
      const trimmedPass = studentPass.trim();
      if (!trimmedPass) {
        setAuthError('الرجاء كتابة رمز العبور الخاص بالطلاب للمرور.');
        return;
      }
      if (trimmedPass !== studentEntrancePassword) {
        setAuthError('رمز مرور الطلاب المدخل غير صحيح. يرجى الحصول على رمز المرور الصحيح من معلم المادة الأستاذ وديع الحاج.');
        return;
      }
      setAuthSubmitting(true);
      setAuthError('');
      try {
        let existingDoc: any = null;
        let existingUid: string = '';
        
        const qSnap = await getDocs(collection(db, 'users'));
        qSnap.forEach(d => {
          const data = d.data();
          if (data.email?.toLowerCase().trim() === trimmedName.toLowerCase().trim()) {
            existingDoc = data;
            existingUid = d.id;
          }
        });

        let uid = existingUid;
        let finalScore = 0;
        let finalSolved = new Set<string>();

        if (existingDoc) {
          finalScore = existingDoc.score || 0;
          finalSolved = new Set<string>(existingDoc.solvedExercises || []);
        } else {
          uid = 'std_' + Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10);
        }

        localStorage.setItem('alnahda_cached_student_id', uid);
        localStorage.setItem('alnahda_cached_student_name', trimmedName);
        localStorage.setItem('alnahda_cached_student_role', 'student');
        localStorage.setItem('alnahda_student_score', finalScore.toString());
        localStorage.setItem('alnahda_solved_exercises', JSON.stringify(Array.from(finalSolved)));

        // Try syncing to Firestore
        try {
          const userDocRef = doc(db, 'users', uid);
          await setDoc(userDocRef, {
            uid: uid,
            email: trimmedName,
            score: finalScore,
            solvedExercises: Array.from(finalSolved)
          }, { merge: true });
        } catch (dbErr) {
          console.warn("Could not save to remote db, will play locally:", dbErr);
        }

        setScore(finalScore);
        setSolvedExercises(finalSolved);
        setCurrentUser({
          uid: uid,
          email: trimmedName,
          isStudent: true,
          role: 'student'
        });

        await recordVisitor(trimmedName, 'طالب/ولي أمر 🎒');
        playPerfectSound();
      } catch (err: any) {
        console.error("Authentication fallback to local:", err);
        const uid = 'std_' + Math.random().toString(36).substring(2, 10);
        localStorage.setItem('alnahda_cached_student_id', uid);
        localStorage.setItem('alnahda_cached_student_name', trimmedName);
        localStorage.setItem('alnahda_cached_student_role', 'student');
        setCurrentUser({
          uid: uid,
          email: trimmedName,
          isStudent: true,
          role: 'student'
        });
        await recordVisitor(trimmedName, 'طالب/ولي أمر 🎒');
        playCheerSound();
      } finally {
        setAuthSubmitting(false);
      }
    };

    const handleStaffLoginSubmit = async (passwordInput: string, selectedRole: 'teacher' | 'supervisor' | 'parent') => {
      const trimmedPassword = passwordInput.trim();

      if (!trimmedPassword) {
        setAuthError('الرجاء كتابة كلمة المرور للدخول.');
        return;
      }

      setAuthSubmitting(true);
      setAuthError('');

      // Validate against credentials in Firestore settings config
      let expectedPassword = '';
      let logRoleName = '';

      if (selectedRole === 'teacher') {
        expectedPassword = teacherPassword.trim();
        logRoleName = 'معلم مادة الرياضيات 🎓';
      } else if (selectedRole === 'supervisor') {
        expectedPassword = supervisorPassword.trim();
        logRoleName = 'المشرف التربوي والمنسق الفني 🔍';
      } else if (selectedRole === 'parent') {
        expectedPassword = parentPassword.trim();
        logRoleName = 'ولي أمر تلميذ بالصف 🏡';
      }

      if (trimmedPassword === expectedPassword) {
        const uid = `staff_${selectedRole}_` + Math.random().toString(36).substring(2, 8);
        
        localStorage.setItem('alnahda_cached_student_id', uid);
        localStorage.setItem('alnahda_cached_student_name', logRoleName);
        localStorage.setItem('alnahda_cached_student_role', selectedRole);

        setCurrentUser({
          uid: uid,
          email: logRoleName,
          role: selectedRole,
          isStaff: true
        });

        await recordVisitor(logRoleName, logRoleName);
        playPerfectSound();
        setAuthSubmitting(false);
      } else {
        setAuthError('رمز المرور غير صحيح لهذه الصفة. يرجى الحصول على الرمز الصحيح من المدير العام.');
        setAuthSubmitting(false);
      }
    };

    const handleAdminLoginSubmit = async () => {
      const emailInput = authEmail.trim();
      const passwordInput = authPassword.trim();

      if (emailInput !== 'wadeealhag1@gmail.com' || passwordInput !== '7730') {
        setAuthError('البريد أو رمز المرور غير صحيح.');
        return;
      }

      setAuthSubmitting(true);
      setAuthError('');

      const adminUser = {
        uid: 'admin_bypass',
        email: emailInput,
        displayName: 'الأستاذ وديع الحاج',
        role: 'admin'
      };
      
      setCurrentUser(adminUser);
      localStorage.setItem('alnahda_cached_student_id', 'admin_bypass');
      localStorage.setItem('alnahda_cached_student_name', 'الأستاذ وديع الحاج (مشرف)');
      localStorage.setItem('alnahda_cached_student_role', 'admin');
      
      await recordVisitor('الأستاذ وديع الحاج', 'المدير العام للمنصة 👑');
      playPerfectSound();
      setAuthSubmitting(false);
    };

    return (
      <div className="min-h-screen bg-gradient-to-tr from-slate-50 via-indigo-50/30 to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex flex-col justify-center items-center p-4 relative overflow-hidden" dir="rtl">
        {/* Header - Prepared by Teacher Wadeea Al-Haj */}
        <div className="bg-indigo-650 text-white py-2 text-center text-xs font-black shadow-md sticky top-0 z-50">
          إعداد الأستاذ وديع الحاج. للتواصل ٧٧٦٠٦٣٢٨٣
        </div>
        
      
        {/* Dynamic ambient background blobs */}
        <div className="absolute top-24 right-12 w-[350px] h-[350px] rounded-full bg-indigo-300/10 dark:bg-indigo-900/15 blur-3xl pointer-events-none -z-10" />
        <div className="absolute bottom-12 left-8 w-[300px] h-[300px] rounded-full bg-amber-200/10 dark:bg-amber-900/5 blur-3xl pointer-events-none -z-10" />

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800/80 shadow-2xl p-8 space-y-6 relative check-login-card"
        >
          {/* Logo Brand Emblem */}
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-950/40 rounded-full flex items-center justify-center border border-indigo-100 dark:border-indigo-900 shadow-inner">
              <svg className="w-12 h-12 text-indigo-700 dark:text-indigo-400" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="50" cy="50" r="45" stroke="currentColor" strokeWidth="2.5" />
                <path d="M50 25 L72 37 L50 49 L28 37 Z" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="2" />
                <path d="M50 49 L50 80" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                <path d="M28 37 L28 65 C28 72 50 78 50 78 C50 78 72 72 72 65 L72 37" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                <circle cx="50" cy="37" r="4" fill="currentColor" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-black text-indigo-950 dark:text-white tracking-tight">
                رياض ومدارس النهضة الحديثة
              </h1>
              <p className="text-xs font-bold text-amber-600 dark:text-amber-500 tracking-wide mt-1">
                منصة الرياضيات الرقمية المتطورة للصف السادس
              </p>
              <p className="text-[10px] text-slate-500 mt-2 leading-relaxed text-center px-4">
                منصة تعليمية رقمية متكاملة لمدارس النهضة الحديثة، تقدم دروساً تفاعلية واختبارات مقيِّمة تهدف لتطوير مهارات الطلاب في رياضيات الصف السادس بأسلوب ممتع.
              </p>
            </div>
          </div>

          {/* Simple Tab Selector for Student / Staff / Admin Login */}
          <div className="bg-slate-100 p-1 rounded-xl flex gap-1">
            <button
              onClick={() => { playAppSound('click'); setLoginMode('student'); setAuthError(''); }}
              type="button"
              className={`flex-1 py-2 text-xs font-black rounded-lg transition-all ${loginMode === 'student' ? 'bg-white text-black shadow-sm' : 'text-slate-500'}`}
            >
              طالب
            </button>
            <button
              onClick={() => { playAppSound('click'); setLoginMode('staff'); setAuthError(''); }}
              type="button"
              className={`flex-1 py-2 text-xs font-black rounded-lg transition-all ${loginMode === 'staff' ? 'bg-white text-black shadow-sm' : 'text-slate-500'}`}
            >
              معلم/مشرف
            </button>
            <button
              onClick={() => { playAppSound('click'); setLoginMode('admin'); setAuthError(''); }}
              type="button"
              className={`flex-1 py-2 text-xs font-black rounded-lg transition-all ${loginMode === 'admin' ? 'bg-white text-black shadow-sm' : 'text-slate-500'}`}
            >
              الآدمن
            </button>
          </div>

          {authError && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-3.5 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900 rounded-xl flex items-start gap-2.5 text-rose-700 dark:text-rose-400 text-[11px] font-black leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </motion.div>
          )}

          {loginMode === 'student' ? (
            <form 
              onSubmit={async (e) => { e.preventDefault(); await handleStudentLoginSubmit(authEmail, typedStudentPassword); }}
              className="space-y-5 text-right font-sans"
            >
              <div className="space-y-3 text-right">
                <label className="text-sm font-black text-black block pr-1">
                  اسم الطالب
                </label>
                <input
                  type="text"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="أدخل اسمك..."
                  className="w-full pl-4 pr-11 py-3.5 border-2 border-slate-400 rounded-2xl bg-white text-base font-black text-black placeholder:text-slate-600 outline-none focus:border-indigo-700 transition-all text-right"
                  required
                />
              </div>

              {/* Student Password field */}
              <div className="space-y-3 text-right">
                <label className="text-sm font-black text-black block pr-1">
                  رمز مرور دخول الطلاب (الموحد)
                </label>
                <input
                  type="password"
                  value={typedStudentPassword}
                  onChange={(e) => setTypedStudentPassword(e.target.value)}
                  placeholder="أدخل رمز المرور..."
                  className="w-full pl-4 pr-12 py-4 border-2 border-slate-400 rounded-2xl bg-white text-base font-black text-black placeholder:text-slate-600 outline-none focus:border-indigo-700 transition-all text-right"
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full py-4 bg-indigo-200 hover:bg-indigo-300 text-black rounded-2xl text-base font-black cursor-pointer shadow-lg transition-all text-center"
              >
                {authSubmitting ? 'جاري الدخول...' : 'دخول'}
              </button>
            </form>
          ) : loginMode === 'staff' ? (
            <form 
              onSubmit={async (e) => { e.preventDefault(); await handleStaffLoginSubmit(authPassword, selectedStaffRole); }}
              className="space-y-4 text-right"
            >
              {/* Role Selector */}
              <div className="space-y-2 text-right" dir="rtl">
                <label className="text-sm font-black text-black block pr-1 leading-none">
                  اختر صفتك
                </label>
                <select 
                  value={selectedStaffRole}
                  onChange={(e) => setSelectedStaffRole(e.target.value as 'teacher' | 'supervisor' | 'parent')}
                  className="w-full py-4 px-4 border-2 border-slate-500 rounded-xl bg-white text-base font-black text-black outline-none focus:border-indigo-800 transition-all"
                >
                  <option value="teacher">معلم</option>
                  <option value="supervisor">مشرف</option>
                  <option value="parent">ولي أمر</option>
                </select>
              </div>

              {/* Password Field */}
              <div className="space-y-2 text-right" dir="rtl">
                <label className="text-sm font-black text-black block pr-1 leading-none">
                  كلمة المرور
                </label>
                <div className="relative">
                  <Lock className="absolute right-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-indigo-800" />
                  <input
                    type="password"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="أدخل كلمة المرور"
                    className="w-full pl-4 pr-12 py-4 border-2 border-slate-500 rounded-xl bg-white text-base font-black text-black outline-none focus:border-indigo-800 transition-all text-right"
                    required
                  />
                </div>
              </div>

              {/* Submit Action Button */}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-4 px-5 bg-indigo-200 hover:bg-indigo-300 text-black rounded-xl text-base font-black cursor-pointer shadow-lg transition-all text-center"
              >
                {authSubmitting ? 'جاري الدخول...' : 'دخول'}
              </button>
            </form>
          ) : (
            <form 
              onSubmit={async (e) => { e.preventDefault(); await handleAdminLoginSubmit(); }}
              className="space-y-4 text-right"
            >
              {/* Admin Email Field */}
              <div className="space-y-2 text-right" dir="rtl">
                <label className="text-sm font-black text-black block pr-1 leading-none">
                  البريد الإلكتروني للآدمن
                </label>
                <div className="relative">
                  <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-600" />
                  <input
                    type="email"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="أدخل البريد الإلكتروني"
                    className="w-full pl-4 pr-12 py-4 border-2 border-slate-500 rounded-xl bg-white text-base font-black text-black outline-none focus:border-indigo-800 transition-all text-left"
                    dir="ltr"
                    required
                  />
                </div>
              </div>

              {/* Password Field */}
              <div className="space-y-2 text-right" dir="rtl">
                <label className="text-sm font-black text-black block pr-1 leading-none">
                  رمز مرور المشرف
                </label>
                <div className="relative">
                  <Lock className="absolute right-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-600" />
                  <input
                    type="password"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder=""
                    className="w-full pl-4 pr-12 py-4 border-2 border-slate-500 rounded-xl bg-white text-base font-black text-black outline-none focus:border-indigo-800 transition-all text-left"
                    dir="ltr"
                    required
                  />
                </div>
              </div>

              {/* Submit Action Button */}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-4 px-5 bg-amber-200 hover:bg-amber-300 text-black rounded-xl text-base font-black cursor-pointer shadow-lg transition-all text-center"
              >
                {authSubmitting ? 'جاري التوثيق...' : 'دخول'}
              </button>
            </form>
          )}

          {/* Supervisor Information and copyrights */}
          <div className="border-t border-slate-100 dark:border-slate-800 pt-4 flex flex-col items-center gap-1 text-[10px] text-slate-450 text-center font-bold">
            <span className="text-amber-600 dark:text-amber-500">تحت إشراف الأستاذ: وديع الحاج</span>
          </div>
        </motion.div>
      </div>
    );
  }

  // Wrapper component for beautifully rendering simulated mobile smartphone layout on desktop screens
  const AppWrapper = ({ children }: { children: React.ReactNode }) => {
    if (!mobileFrameMode) {
      return (
        <div className="min-h-screen bg-gradient-to-tr from-slate-50 via-indigo-50/20 to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 pb-16 flex flex-col justify-between relative overflow-hidden transition-all animate-fade-in" dir="rtl">
          {children}
        </div>
      );
    }

    return (
      <div className="fixed inset-0 bg-slate-900 text-slate-100 flex flex-col items-center justify-center p-2 md:p-4 font-sans overflow-y-auto z-50 select-text" dir="rtl">
        {/* Modern dark tech ambient back grids */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-25 pointer-events-none" />
        
        {/* Floating background glowing ambient colors */}
        <div className="absolute top-10 right-10 w-72 h-72 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 left-10 w-72 h-72 rounded-full bg-amber-500/5 blur-3xl pointer-events-none" />

        {/* Upper presentation control panel */}
        <div className="w-full max-w-[350px] flex items-center justify-between gap-3 mb-3 z-10 px-2 shrink-0">
          <div className="text-right">
            <h1 className="text-xs font-black text-white flex items-center gap-1.5 leading-none">
              <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping" />
              <span>محاكي نسخة الهاتف المحمول 📱</span>
            </h1>
            <p className="text-[10px] text-slate-400 font-extrabold mt-1">
              أرقام وقوائم ومصمم كسور مصممين بدقة لمقاس الجوال!
            </p>
          </div>
          
          <button
            onClick={() => { setMobileFrameMode(false); playCheerSound(); }}
            className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-750 text-white text-[10px] font-black rounded-xl shadow-lg transition-all cursor-pointer border-none flex items-center gap-1"
          >
            <span>مظهر الكمبيوتر 🖥️</span>
          </button>
        </div>

        {/* High fidelity Physical Device Frame Mockup */}
        <div className="relative z-10 shadow-2xl rounded-[48px] border-[10px] border-slate-800 bg-slate-950 flex flex-col items-center justify-center shrink-0">
          {/* Audio Speaker slot & front-camera notch */}
          <div className="absolute top-3.5 left-1/2 -translate-x-1/2 w-24 h-5 bg-slate-900 rounded-full z-50 flex items-center justify-between px-3">
            <div className="w-1.5 h-1.5 rounded-full bg-slate-850" />
            <div className="w-10 h-0.5 bg-slate-855 rounded-full" />
            <div className="w-2 h-2 rounded-full bg-indigo-950" />
          </div>

          {/* Standard Responsive Smartphone Screen Canvas */}
          <div className="w-[350px] h-[670px] bg-slate-50 dark:bg-slate-950 rounded-[38px] overflow-hidden relative flex flex-col justify-between text-slate-900 shadow-inner">
            {/* Native status bar emulation */}
            <div className="h-9 bg-indigo-750 text-white flex items-center justify-between px-7 text-[10px] font-black z-40 select-none pointer-events-none">
              <span>١٢:٠٠ م</span>
              <div className="flex items-center gap-1.5">
                <span>📶</span>
                <span>🛜</span>
                <span>🔋 ٩٩٪</span>
              </div>
            </div>

            {/* Content holder with pure native vertical scrolling */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-none bg-slate-50 dark:bg-slate-950 select-text text-slate-900">
              {children}
            </div>

            {/* Gesture home bar indicator */}
            <div className="h-4.5 bg-white dark:bg-slate-900 flex items-center justify-center z-40 select-none pointer-events-none rounded-b-[34px] border-t border-slate-105/10">
              <div className="w-24 h-1 bg-slate-300 dark:bg-slate-700 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <AppWrapper>
        {/* Header - Prepared by Teacher Wadeea Al-Haj */}
        <div className="bg-indigo-700 text-white py-2.5 text-center text-sm font-black shadow-md sticky top-0 z-50 w-full">
          إعداد الأستاذ وديع الحاج. للتواصل ٧٧٦٠٦٣٢٨٣
        </div>

      {/* Dynamic ambient glowing accent bubbles for excellent top-tier visuals */}
      <div className="absolute top-24 right-12 w-[450px] h-[450px] rounded-full bg-indigo-300/10 dark:bg-indigo-900/15 blur-3xl pointer-events-none -z-10" />
      <div className="absolute top-1/2 left-8 w-[380px] h-[380px] rounded-full bg-amber-200/10 dark:bg-amber-900/5 blur-3xl pointer-events-none -z-10" />
      {/* 
        TOP HEADER: Riyadh & Al-Nahda Modern Schools Branding 
        Featuring the Al-Nahdah modern schools aesthetic with vertical math details 
      */}
      <header className="no-print bg-white dark:bg-slate-850 border-b border-slate-100 dark:border-slate-800 shadow-sm sticky top-0 z-30 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-right">
            <div>
              <h1 className="text-lg md:text-xl font-black text-indigo-950 dark:text-white tracking-tight leading-snug">
                رياض ومدارس النهضة الحديثة
              </h1>
              <p className="text-xs font-semibold text-amber-600 dark:text-amber-500 tracking-wide flex items-center gap-1.5 mt-0.5">
                <span>تطبيق مادة الرياضيات التفاعلي الرقمي</span>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span>الصف السادس الابتدائي</span>
              </p>
            </div>
          </div>

          {/* Gregorian / Hijri Calendar Context & Scoreboard */}
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col text-left gap-0.5 text-xs text-slate-400 font-semibold pl-4 border-l border-slate-150 dark:border-slate-800">
              <div className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>التاريخ: {currentGregorianDate}</span>
              </div>
              <span className="text-amber-600/80 dark:text-amber-500/80">{currentHijriDate}</span>
            </div>

            <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-slate-800 dark:to-slate-800 border border-amber-100 dark:border-slate-700 rounded-2xl px-5 py-2 flex items-center gap-3 shadow-sm">
              <div className="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center font-black shadow-md text-sm">
                🏆
              </div>
              <div>
                <span className="block text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase">الرصيد الإنجازي</span>
                <span className="font-extrabold text-sm text-amber-700 dark:text-amber-400">
                  {toEasternArabic(score)} <span className="text-xs font-semibold text-slate-400">نقطة</span>
                </span>
              </div>
            </div>

            {/* Interactive Mobile Device Simulator Toggle - Desktop Only */}
            <button
              onClick={() => { playCheerSound(); setMobileFrameMode(true); }}
              className="hidden md:flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-amber-500/90 to-amber-600 text-slate-950 rounded-2xl border border-amber-400 shadow-md transition-all hover:scale-105 font-black text-xs shrink-0 select-none cursor-pointer"
              title="عرض محاكاة الهاتف المحمول"
            >
              <span>نسخة الهاتف المحمول 📱</span>
            </button>

            {/* Application Help & Walkthrough Modal Toggle */}
            <button
              onClick={() => { playCheerSound(); setShowHelpModal(true); }}
              className="p-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-teal-650 dark:text-teal-400 rounded-2xl border border-slate-200/60 dark:border-slate-700 shadow-sm transition-all cursor-pointer flex items-center justify-center hover:scale-105"
              title="دليل مساعدة استخدام المنصة"
            >
              <HelpCircle className="w-5 h-5" />
            </button>

            {/* Application Settings and Customization Icon Toggle */}
            <button
              onClick={() => { playCheerSound(); setShowSettingsModal(true); }}
              className="p-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-indigo-650 dark:text-indigo-400 rounded-2xl border border-slate-200/60 dark:border-slate-700 shadow-sm transition-all cursor-pointer flex items-center justify-center hover:scale-105"
              title="إعدادات الضبط الذكي"
            >
              <Settings className="w-5 h-5" />
            </button>

            {/* Application About Info Button */}
            <button
              onClick={() => alert('هذه المنصة مخصصة لطلاب الصف السادس بمدارس النهضة الحديثة، بإشراف الأستاذ وديع الحاج. تهدف لتسهيل التعلم وتحسين الأداء الأكاديمي.')}
              className="p-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-sky-650 dark:text-sky-400 rounded-2xl border border-slate-200/60 dark:border-slate-700 shadow-sm transition-all cursor-pointer flex items-center justify-center hover:scale-105"
              title="حول المنصة"
            >
              <Info className="w-5 h-5" />
            </button>

            {/* Logout Trigger button */}
            <button
              onClick={async () => {
                playAppSound('click');
                if (window.confirm('هل تود بالتأكيد تسجيل الخروج وتأمين المنصة الحسابية؟')) {
                  localStorage.removeItem('alnahda_cached_student_id');
                  localStorage.removeItem('alnahda_cached_student_name');
                  localStorage.removeItem('alnahda_cached_student_role');
                  localStorage.removeItem('alnahda_student_score');
                  localStorage.removeItem('alnahda_solved_exercises');
                  setScore(0);
                  setSolvedExercises(new Set());
                  await signOut(auth);
                  setCurrentUser(null);
                }
              }}
              className="p-2.5 bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/20 text-slate-500 hover:text-rose-600 dark:text-slate-350 dark:hover:text-rose-450 rounded-2xl border border-slate-200/60 dark:border-slate-700 shadow-sm transition-all cursor-pointer flex items-center justify-center hover:scale-105"
              title="تسجيل الخروج الآمن"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Smart Hint Dynamic Banner */}
        <div className="no-print max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-3">
          <div className="bg-gradient-to-r from-indigo-500/10 via-purple-500/5 to-transparent dark:from-indigo-950/20 dark:to-transparent border border-indigo-100/40 dark:border-indigo-900/40 rounded-2xl p-2.5 flex items-center justify-between gap-3 text-[11px] font-black text-slate-700 dark:text-slate-350 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-teal-500"></span>
              </span>
              <Sparkles className="w-4 h-4 text-amber-500 animate-pulse shrink-0" />
              <span>
                {activeTab === 'lessons' ? '💡 جرب الانتقال إلى "الاختبارات الشاملة المقيّمة" أو الصالة لتحدي مهاراتك بطريقة تفاعلية مذهلة!' : 
                 activeTab === 'quizzes' ? '💡 هل تود طباعة ورقة العمل المعتمدة لحلها بالقلم؟ انقر على "صانع أوراق العمل المطبوعة" الآن!' :
                 activeTab === 'games' ? '💡 العب لعبة سرعة الملاحظة والكسور لزيادة رصيدك الإنجازي، ثم عد إلى "الدراسة الشاملة" للاستزادة!' :
                 activeTab === 'admin' ? '👑 لوحة الإشراف الحصرية للتحكم بملفات وتصفيات ودرجات طلاب مدارس النهضة الحديثة.' :
                 '💡 حدد أي درس تريد صياغته لتوليد ورقة عمل رسمية بمرتبة مدارس النهضة مع فراغات وتوقيع ذكي للتحميل والطباعة!'}
              </span>
            </div>
            <div className="text-[9px] bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5 rounded-lg shrink-0 font-extrabold shadow-sm animate-bounce">
              توجيه ذكي ⇆
            </div>
          </div>
        </div>

        {/* Flat navigation tabs matching exact requirements */}
        <div className="bg-slate-50/50 dark:bg-slate-900/30 border-t border-slate-100 dark:border-slate-800/80 mt-4">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-start space-x-reverse space-x-2 overflow-x-auto whitespace-nowrap scrollbar-thin">
            {[
              { id: 'lessons', name: 'الدراسة الذكية والشروحات', icon: BookOpen, hint: 'تصفّح الشروحات التفاعلية والتمارين الفورية مع الأستاذ وديع الحاج' },
              { id: 'quizzes', name: 'الاختبارات الشاملة المقيّمة', icon: Trophy, hint: 'ابدأ اختباراً مقيماً حقيقياً من ٥ أسئلة واحصل على بطاقة علامات وباركود!' },
              { id: 'games', name: 'صالة الألعاب الرياضية', icon: PlayCircle, hint: 'العب لعبة المقارنة السريعة واكتسب نقاط الرصيد الإنجازي والذهب' },
              { id: 'printables', name: 'صانع أوراق العمل المطبوعة', icon: Printer, badge: 'رائع 📄', hint: 'توليد وطباعة فروض رياضيات تفصيلية لتلاميذ مدارس النهضة الحديثة' },
              ...(isAdmin ? [{ id: 'admin', name: 'لوحة الإشراف والتحكم 👑', icon: ShieldAlert, hint: 'إدارة وتتبع علامات وإنجازات طلاب مدارس النهضة الحديثة مباشرة' }] : [])
            ].map(tab => {
              const IconComp = tab.icon;
              const isSelected = activeTab === tab.id;
              const isPrintables = tab.id === 'printables';
              return (
                <button
                  key={tab.id}
                  onClick={() => { playAppSound('click'); setActiveTab(tab.id as any); }}
                  className={`px-4 md:px-5 py-3 text-xs md:text-sm font-black flex items-center gap-2 border-b-2 transition-all duration-150 cursor-pointer relative shrink-0 group ${
                    isSelected 
                      ? 'border-indigo-650 text-indigo-650 dark:text-white bg-white dark:bg-slate-800/60 shadow-sm' 
                      : isPrintables
                        ? 'border-transparent text-amber-600 dark:text-amber-400 bg-amber-500/5 hover:bg-amber-500/10 hover:border-amber-400'
                        : 'border-transparent text-slate-500 dark:text-slate-450 hover:text-slate-700 dark:hover:text-slate-200 hover:border-slate-200'
                  }`}
                >
                  <IconComp className={`w-4 h-4 ${isPrintables && !isSelected ? 'text-amber-500 animate-bounce' : ''}`} />
                  <span>{tab.name}</span>
                  {tab.badge && (
                    <span className="bg-amber-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full border border-amber-300 shadow-sm shrink-0">
                      {tab.badge}
                    </span>
                  )}

                  {/* Elegant Floating Tooltip on Hover */}
                  <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 hidden group-hover:block bg-slate-900 border border-slate-800 dark:border-slate-700 text-white text-[10px] font-black px-3 py-1.5 rounded-xl shadow-2xl z-50 whitespace-nowrap pointer-events-none transition-all duration-150 leading-relaxed max-w-xs">
                    {tab.hint}
                    {/* Tiny speech pointer arrow */}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* MAIN BODY WORKSPACE CONTAINER */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full z-10">
        
        {/* ========================================================
            TAB 1: LESSONS & SMART PORTFOLIO
           ======================================================== */}
        {activeTab === 'lessons' && (
          <div className="no-print space-y-8 animate-fade-in">
            {/* Welcome banner */}
            <div className="bg-gradient-to-l from-indigo-900 to-indigo-950 text-white rounded-3xl p-6 md:p-8 relative overflow-hidden shadow-md">
              <div className="absolute right-0 top-0 bottom-0 w-32 bg-indigo-800 opacity-20 pointer-events-none transform skew-x-12" />
              <div className="max-w-2xl space-y-3 z-10 relative">
                <span className="px-3 py-1 bg-amber-500 text-indigo-950 rounded-full text-xs font-black uppercase tracking-wider">
                  رحلة التفوق الدراسي لمدارس النهضة
                </span>
                <h2 className="text-xl md:text-2xl font-black tracking-tight leading-snug">
                  مرحباً بك يا بطل الرياضيات فـي الصف السادس!
                </h2>
                <p className="text-slate-200 text-xs md:text-sm leading-relaxed text-justify-arabic">
                  هذا التطبيق مخصص لمساعدتك في استكشاف المنهج المتكامل لمادة الرياضيات. اختر الوحدة ثم الدرس لبدء الشرح التفاعلي المدعم بالأفكار التوضيحية البصرية والألعاب الشيقة واختبارات قياس الكفاءة الذاتية.
                </p>
              </div>
            </div>

            {/* Content selector */}
            <div className="grid lg:grid-cols-4 gap-8">
              {/* Units and Lessons sidebar menu */}
              <div className="space-y-6">
                <div className="space-y-2">
                  <span className="text-xs font-black text-slate-400 uppercase tracking-widest block">الوحدات الدراسية</span>
                  <div className="space-y-1">
                    {mathUnits.map(unit => {
                      const isSelected = selectedUnit.id === unit.id;
                      return (
                        <button
                          key={unit.id}
                          onClick={() => {
                            playAppSound('click');
                            setSelectedUnit(unit);
                            setSelectedLesson(unit.lessons[0]);
                          }}
                          className={`w-full text-right p-3 rounded-xl border transition-all text-xs font-black flex items-center justify-between cursor-pointer ${
                            isSelected 
                              ? 'bg-indigo-50 border-indigo-200 text-indigo-900 dark:bg-indigo-950/30 dark:border-indigo-900 dark:text-white' 
                              : 'bg-white border-slate-100 dark:bg-slate-800 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                          }`}
                        >
                          <span className="line-clamp-1">{toEasternArabic(unit.lessons.length)} دروس • الوحدة {unit.num}</span>
                          <ChevronLeft className={`w-3.5 h-3.5 transition-transform ${isSelected ? 'rotate-90 text-indigo-600' : 'text-slate-400'}`} />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-black text-slate-400 tracking-widest block uppercase">دروس {selectedUnit.title.split(' ')[0] + ' ' + selectedUnit.num}</span>
                  <div className="space-y-1 max-h-[300px] overflow-y-auto pr-1">
                    {selectedUnit.lessons.map(lesson => {
                      const isSelected = selectedLesson.id === lesson.id;
                      return (
                        <button
                          key={lesson.id}
                          onClick={() => { playAppSound('click'); setSelectedLesson(lesson); }}
                          className={`w-full text-right p-3 rounded-xl transition-all text-xs font-bold leading-relaxed block cursor-pointer ${
                            isSelected 
                              ? 'bg-amber-50 border-r-4 border-amber-500 text-amber-900 dark:bg-amber-950/20 dark:text-amber-400' 
                              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50 border border-transparent'
                          }`}
                        >
                          <span className="line-clamp-2">{lesson.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Lesson Viewer */}
              <div className="lg:col-span-3 space-y-8">
                {/* Lesson Header */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-750 shadow-sm space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-700/60 pb-4">
                    <div className="space-y-1">
                      <span className="text-amber-600 dark:text-amber-500 text-[10px] font-black uppercase">
                        الصف السادس الابتدائي • مادة الرياضيات
                      </span>
                      <h2 className="text-lg md:text-xl font-black text-slate-800 dark:text-white">
                        {selectedLesson.title}
                      </h2>
                    </div>
                    <span className="px-3 py-1 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-400 rounded-full text-xs font-bold shrink-0 self-start md:self-auto">
                      المحور الدراسي {selectedUnit.num}
                    </span>
                  </div>

                  {/* Objectives */}
                  <div className="space-y-2">
                    <span className="text-xs font-black text-slate-400 uppercase tracking-wider block">الأهداف التربوية للدرس</span>
                    <ul className="grid sm:grid-cols-2 gap-2">
                      {selectedLesson.objectives.map((obj, i) => (
                        <li key={i} className="text-xs text-slate-600 dark:text-slate-350 flex items-start gap-2 leading-relaxed">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{obj}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Theoretical Explainer Cards */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-750 shadow-sm space-y-6">
                  <div className="space-y-2">
                    <span className="text-xs font-black text-slate-200 bg-indigo-700 rounded-full py-1 px-3 inline-block">الشرح التوضيحي المفصل</span>
                    <p className="text-slate-650 dark:text-slate-300 text-sm leading-relaxed text-justify-arabic font-medium p-4 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-slate-850">
                      {selectedLesson.explanation}
                    </p>
                  </div>

                  {/* Specific Mathematical concepts & visual examples */}
                  <div className="space-y-6">
                    <span className="text-xs font-black text-slate-400 block tracking-wider uppercase">الأفكار التوضيحية والأمثلة</span>
                    <div className="space-y-6">
                      {selectedLesson.ideas.map((idea, idx) => (
                        <div key={idx} className="border border-slate-100 dark:border-slate-700 p-5 rounded-2xl space-y-4 hover:border-indigo-100 dark:hover:border-slate-600 transition-all">
                          <div className="space-y-2">
                            <h4 className="text-sm font-extrabold text-indigo-950 dark:text-white flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center text-[10px] font-black">{toEasternArabic(idx + 1)}</span>
                              <span>{idea.title}</span>
                            </h4>
                            <div className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed text-justify-arabic pl-2">
                              {renderTextWithFractions(idea.description)}
                            </div>
                          </div>

                          {/* Visual mathematical rendering for formulas or ratios */}
                          {idea.example && (
                            <div className="bg-amber-50/40 dark:bg-slate-900/60 p-4 rounded-xl border border-amber-100/60 dark:border-slate-700 space-y-3">
                              <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                <span className="text-amber-600">مثال تطبيقي:</span>
                                <span>{renderTextWithFractions(idea.example.question)}</span>
                              </div>
                              <div className="space-y-1.5 pl-4 border-r border-amber-250 dark:border-slate-750">
                                {idea.example.steps.map((step, sIdx) => {
                                  return (
                                    <div key={sIdx} className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 leading-relaxed">
                                      <span>{toEasternArabic(sIdx + 1)}-</span>
                                      <span>{renderTextWithFractions(step)}</span>
                                    </div>
                                  );
                                })}
                              </div>
                              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-black flex items-center gap-2">
                                <span className="text-slate-400">النتيجة:</span>
                                <span className="text-indigo-650 dark:text-indigo-400 font-extrabold">{renderTextWithFractions(idea.example.result)}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Rapid Built-in Practice Handouts */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-750 shadow-sm space-y-6">
                  <div className="flex items-center gap-2 justify-between border-b border-slate-100 dark:border-slate-700/60 pb-3">
                    <span className="text-xs font-black text-slate-400 block uppercase tracking-wider">تدريبات الواجب والتحقق الذاتي من الفهم</span>
                    <span className="text-[10px] text-slate-400 font-bold">كل إجابة صحيحة تمنحك ١٠ نقاط إضافية!</span>
                  </div>

                  <div className="space-y-6">
                    {selectedLesson.exercises.map((ex, exIdx) => {
                      const feedback = exerciseFeedbacks[ex.id];
                      const solved = solvedExercises.has(ex.id);
                      return (
                        <div key={ex.id} className="p-4 rounded-xl border border-slate-100 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-900/30 space-y-3">
                          <div className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                            س{toEasternArabic(exIdx + 1)}: {renderTextWithFractions(ex.question)}
                          </div>

                          {/* Exercise Answer Fields */}
                          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                            {ex.type === 'choice' && ex.options ? (
                              <div className="flex flex-wrap gap-2">
                                {ex.options.map((opt, oIdx) => (
                                  <button
                                    key={oIdx}
                                    onClick={() => {
                                      setExerciseInputs(prev => ({ ...prev, [ex.id]: opt }));
                                      // Instant check on click for choices
                                      const isCorrect = opt === ex.correctAnswer;
                                      setExerciseFeedbacks(prev => ({
                                        ...prev,
                                        [ex.id]: { correct: isCorrect, show: true }
                                      }));
                                      if (isCorrect) {
                                        triggerSuccessFeedback();
                                        playCheerSound();
                                        if (!solvedExercises.has(ex.id)) {
                                          const updated = new Set(solvedExercises);
                                          updated.add(ex.id);
                                          setSolvedExercises(updated);
                                          localStorage.setItem('alnahda_solved_exercises', JSON.stringify(Array.from(updated)));
                                          addScore(10);
                                        }
                                      } else {
                                        playMistakeSound();
                                      }
                                    }}
                                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                                      exerciseInputs[ex.id] === opt 
                                        ? 'bg-indigo-600 border-indigo-600 text-white' 
                                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-350 hover:bg-slate-50'
                                    }`}
                                  >
                                    {renderTextWithFractions(opt)}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <div className="flex flex-col gap-3 w-full max-w-sm bg-slate-100/30 dark:bg-slate-900/40 p-3 rounded-2xl border border-slate-200/50 dark:border-slate-800">
                                {/* Toggle Mode buttons */}
                                <div className="flex gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-950/80 rounded-xl" dir="rtl">
                                  <button
                                    onClick={() => {
                                      playAppSound('click');
                                      setInputMode(prev => ({ ...prev, [ex.id]: 'fraction' }));
                                    }}
                                    className={`flex-1 py-1 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                                      (!inputMode[ex.id] || inputMode[ex.id] === 'fraction') 
                                        ? 'bg-indigo-650 text-white shadow-sm' 
                                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50/50'
                                    }`}
                                  >
                                    🧩 مُركِّب الكسور (بسط ومقام وعدد صحيح)
                                  </button>
                                  <button
                                    onClick={() => {
                                      playAppSound('click');
                                      setInputMode(prev => ({ ...prev, [ex.id]: 'normal' }));
                                    }}
                                    className={`flex-1 py-1 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                                      inputMode[ex.id] === 'normal' 
                                        ? 'bg-indigo-650 text-white shadow-sm' 
                                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50/50'
                                    }`}
                                  >
                                    ✍️ كتابة حرة بسطر واحد
                                  </button>
                                </div>

                                {(!inputMode[ex.id] || inputMode[ex.id] === 'fraction') ? (
                                  /* VISUAL FRACTION CONSTRUCTOR */
                                  <div className="space-y-3" dir="rtl">
                                    <div className="flex items-center justify-center gap-4 py-2 bg-slate-950 p-4 rounded-xl border border-indigo-500/30 shadow-inner">
                                      {/* Whole Number block */}
                                      <div className="flex flex-col items-center gap-1">
                                        <span className="text-[9px] text-slate-300 font-black">العدد الصحيح</span>
                                        <input
                                          type="text"
                                          placeholder="٢"
                                          value={(fractionParts[ex.id]?.whole) || ''}
                                          onChange={(e) => handleFractionPartChange(ex.id, 'whole', e.target.value)}
                                          className="w-14 h-12 bg-slate-900 border-2 border-indigo-500 rounded-xl text-center text-white font-black text-lg focus:ring-2 focus:ring-indigo-400 focus:outline-none placeholder-slate-700 shadow-xl"
                                        />
                                        <span className="text-[8px] text-slate-500 font-extrabold">(إن وجد)</span>
                                      </div>

                                      {/* Stack with Numerator line Denominator */}
                                      <div className="flex flex-col items-center gap-1.5">
                                        {/* Numerator */}
                                        <div className="flex flex-col items-center">
                                          <span className="text-[9px] text-slate-300 font-black mb-0.5">البسط</span>
                                          <input
                                            type="text"
                                            placeholder="٣"
                                            value={(fractionParts[ex.id]?.num) || ''}
                                            onChange={(e) => handleFractionPartChange(ex.id, 'num', e.target.value)}
                                            className="w-14 h-10 bg-slate-900 border-2 border-emerald-500 rounded-xl text-center text-white font-black text-lg focus:ring-2 focus:ring-emerald-400 focus:outline-none placeholder-slate-700 shadow-xl"
                                          />
                                        </div>

                                        {/* Division physical line (خط الكسر) */}
                                        <div className="w-18 h-1 bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full my-0.5 shadow-sm" />

                                        {/* Denominator */}
                                        <div className="flex flex-col items-center">
                                          <input
                                            type="text"
                                            placeholder="٤"
                                            value={(fractionParts[ex.id]?.den) || ''}
                                            onChange={(e) => handleFractionPartChange(ex.id, 'den', e.target.value)}
                                            className="w-14 h-10 bg-slate-900 border-2 border-pink-500 rounded-xl text-center text-white font-black text-lg focus:ring-2 focus:ring-pink-400 focus:outline-none placeholder-slate-700 shadow-xl"
                                          />
                                          <span className="text-[9px] text-slate-300 font-black mt-0.5">المقام</span>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Control line */}
                                    <div className="flex items-center justify-between pt-1">
                                      <button
                                        onClick={() => {
                                          setFractionParts(prev => ({
                                            ...prev,
                                            [ex.id]: { whole: '', num: '', den: '' }
                                          }));
                                          setExerciseInputs(prev => ({ ...prev, [ex.id]: '' }));
                                        }}
                                        className="text-[9px] bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 px-2.5 py-1 text-slate-700 dark:text-slate-300 rounded-lg font-black cursor-pointer transition-all"
                                      >
                                        🧹 تفريغ الخانات
                                      </button>

                                      <button
                                        onClick={() => handleExerciseCheck(ex.id, ex.correctAnswer)}
                                        className="px-5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer shadow-md hover:scale-105"
                                      >
                                        تحقق من الحل 🚀
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  /* STANDARD ONE LINE INPUT */
                                  <div className="flex flex-col gap-2">
                                    <div className="flex gap-2 w-full">
                                      <input
                                        type="text"
                                        placeholder="اكتب الإجابة باللوحة: مثلاً ٢ ٣/٤"
                                        value={exerciseInputs[ex.id] || ''}
                                        onChange={(e) => setExerciseInputs(prev => ({
                                          ...prev,
                                          [ex.id]: sanitizeInputToEastern(e.target.value)
                                        }))}
                                        className="bg-slate-950 border-2 border-indigo-500 rounded-xl px-4 py-2 text-sm font-black text-center text-white w-full focus:outline-none focus:border-emerald-500 shadow-inner"
                                      />
                                      <button
                                        onClick={() => handleExerciseCheck(ex.id, ex.correctAnswer)}
                                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-extrabold transition-all cursor-pointer shrink-0"
                                      >
                                        تحقق
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {/* Instant live fraction rendering feedback */}
                                {exerciseInputs[ex.id] && (
                                  <div className="flex items-center gap-2 text-[10px] text-slate-300 font-black bg-slate-950 border border-slate-800 px-3 py-1.5 text-right rounded-xl shadow-inner my-1">
                                    <span className="text-emerald-400">✍️ شكل الكسر والحل الحالي:</span>
                                    <span className="inline-flex font-black text-white bg-slate-900 border border-slate-700 px-2 py-0.5 rounded text-[11px]">
                                      {renderTextWithFractions(exerciseInputs[ex.id], 'sm')}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Response feedback warning/validation banners */}
                            {feedback && feedback.show && (
                              <div className="flex items-center gap-1 text-xs font-bold shrink-0">
                                {feedback.correct ? (
                                  <span className="text-emerald-600 dark:text-emerald-500 flex items-center gap-1 animate-pulse">
                                    <CheckCircle className="w-4 h-4" />
                                    <span>صحيح! أحسنت يا بطل (+١٠ نقاط)</span>
                                  </span>
                                ) : (
                                  <span className="text-rose-600 dark:text-rose-500 flex items-center gap-1">
                                    <AlertCircle className="w-4 h-4" />
                                    <span>تنبيه! المحاولة غير دقيقة، حاول ثانية.</span>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Expansion description and explanations */}
                          {feedback && feedback.show && !feedback.correct && (
                            <div className="bg-rose-50/40 dark:bg-rose-950/10 p-3 rounded-xl text-rose-700 dark:text-rose-450 text-xs font-semibold leading-relaxed border border-rose-100/50 dark:border-rose-900/40 space-y-1 mt-1.5 transition-all">
                              <span className="font-extrabold text-xs block">💡 إرشادات الحل للمساعدة:</span>
                              <div className="opacity-95 text-[11px] font-medium leading-relaxed">
                                {renderTextWithFractions(ex.hint)}
                              </div>
                            </div>
                          )}
                          
                          {solved && (
                            <div className="bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5 rounded-xl text-emerald-700 dark:text-emerald-400 text-xs font-semibold leading-relaxed border border-emerald-100/50 dark:border-emerald-900/50 space-y-2 mt-1.5 transition-all">
                              <div className="flex items-center gap-2 border-b border-emerald-100/30 pb-1.5 flex-wrap">
                                <span className="font-black text-xs">الحل النموذجي:</span>
                                <span className="inline-flex bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-lg text-emerald-850 dark:text-emerald-300 font-extrabold">
                                  {renderTextWithFractions(ex.correctAnswer)}
                                </span>
                              </div>
                              <div className="opacity-95 leading-relaxed text-[11px] text-justify-arabic">
                                <strong>طريقة الحل:</strong> {renderTextWithFractions(ex.explanationOfAnswer)}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================
            TAB 2: GENERAL EVALUATION PRACTICES
           ======================================================== */}
        {activeTab === 'quizzes' && (
          <div className="no-print space-y-8 animate-fade-in">
            <div className="text-center max-w-xl mx-auto space-y-3">
              <span className="px-3 py-1 bg-indigo-100 text-indigo-800 rounded-full text-xs font-bold uppercase tracking-wider">
                الاختبارات الشاملة الذكية
              </span>
              <h2 className="text-2xl font-black text-slate-800 dark:text-white">
                اختر وحدة دراسية وابدأ التقييم الفوري
              </h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm">
                يتم توليد ٥ أسئلة عشوائية متنوعة تغطي الوحدة بأكملها مع رصد مباشر للنتائج ونقاط التقييم وتوضيحات تفصيلية للأجوبة.
              </p>
            </div>

            {!quizStarted ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                {mathUnits.map(unit => (
                  <div key={unit.id} className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between space-y-4">
                    <div className="space-y-2 text-right">
                      <span className="text-[10px] font-black text-amber-600 block">الوحدة {unit.num}</span>
                      <h3 className="text-sm font-extrabold text-slate-800 dark:text-white line-clamp-2">
                        {unit.title}
                      </h3>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 line-clamp-3">
                        {unit.description}
                      </p>
                    </div>
                    <button
                      onClick={() => { playAppSound('click'); startQuiz(unit); }}
                      className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs text-center rounded-xl transition-all cursor-pointer"
                    >
                      ابدأ الاختبار الفوري
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="max-w-2xl mx-auto bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 p-6 md:p-8 shadow-md">
                
                {/* Quiz finished card */}
                {quizFinished ? (
                  <div className="text-center space-y-6 py-6 flex flex-col items-center justify-center">
                    <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center text-3xl shadow-inner">
                      🏆
                    </div>
                    <h3 className="text-xl font-black text-slate-800 dark:text-white">
                      تهانينا يا بطل الرياضيات! لقد أكملت اختبار {quizUnit.title.split(' ')[0]} {quizUnit.num} !
                    </h3>
                    <p className="text-slate-500 dark:text-slate-400 text-sm max-w-sm">
                      لقد أجبت بشكل صحيح على {toEasternArabic(quizScore)} من أصل ٥ أسئلة بجدارة فائقة.
                    </p>

                    <div className="bg-amber-50/50 border border-amber-200 rounded-2xl px-6 py-4 space-y-1 inline-block">
                      <span className="text-xs text-amber-800 font-bold block">مجموع درجاتك المحقق</span>
                      <span className="text-2xl font-black text-amber-600 tracking-wider">
                        {toEasternArabic(quizScore * 20)}%
                      </span>
                    </div>

                    {quizScore === 5 && (
                      <div className="text-emerald-600 dark:text-emerald-500 font-bold flex items-center gap-1 text-sm">
                        <Sparkles className="w-5 h-5" />
                        <span>درجة كاملة متميزة! بارك الله في ذكائك وعلمك وتدريس الأستاذ وديع الحاج.</span>
                      </div>
                    )}

                    {/* Share Action Block with copy clipboard backup */}
                    <div className="w-full max-w-md bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/80 p-4 rounded-2xl flex flex-col items-center gap-3 text-center transition-all">
                      <span className="text-[11px] text-slate-500 dark:text-slate-405 font-black leading-relaxed">
                        ✨ شارك إنجازك الرياضي المتميز وتفوقك مع عائلتك، أصدقائك أو معلم المادة الأستاذ وديع الحاج!
                      </span>
                      <button
                        onClick={() => {
                          const isFullMark = quizScore === 5;
                          const starsBadge = isFullMark ? '⭐⭐⭐⭐⭐ (درجة كاملة)' : '⭐'.repeat(quizScore);
                          const textToShare = `🏆 إنجاز رياضيات متميز من رياض ومدارس النهضة الحديثة! 🏆\n\n📌 لقد أكملت اختبار الرياضيات التفاعلي للوحدة بنجاح وتفوق:\n👈 "${quizUnit.title}"\n\n🎖️ درجتي المحققة: ${toEasternArabic(quizScore * 20)}% (${toEasternArabic(quizScore)} من ٥ إجابات صحيحة)\n🎖️ التقييم: ${starsBadge}\n\n👨‍🏫 تحت إشراف الأستاذ المتميز: وديع الحاج\n\nتم الاختبار والحل التفاعلي عبر منصة مدرسة النهضة للرياضيات الذكية ✨`;
                          
                          if (navigator.clipboard && navigator.clipboard.writeText) {
                            navigator.clipboard.writeText(textToShare)
                              .then(() => {
                                setCopiedQuizScore(true);
                                playAppSound('perfect');
                                setTimeout(() => setCopiedQuizScore(false), 3000);
                              })
                              .catch(() => {
                                // clipboard write failed fallback
                                alert(textToShare);
                              });
                          } else {
                            // Fallback if browser secure context constraints apply
                            const textarea = document.createElement('textarea');
                            textarea.value = textToShare;
                            textarea.style.position = 'fixed';
                            document.body.appendChild(textarea);
                            textarea.select();
                            try {
                              document.execCommand('copy');
                              setCopiedQuizScore(true);
                              playAppSound('perfect');
                              setTimeout(() => setCopiedQuizScore(false), 3000);
                            } catch (err) {
                              console.error(err);
                            }
                            document.body.removeChild(textarea);
                          }
                        }}
                        className={`w-full py-2.5 px-5 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm select-none ${
                          copiedQuizScore 
                            ? 'bg-emerald-600 text-white animate-pulse' 
                            : 'bg-teal-600 hover:bg-teal-700 text-white hover:scale-[1.02]'
                        }`}
                      >
                        {copiedQuizScore ? (
                          <>
                            <Check className="w-4 h-4 animate-bounce" />
                            <span>تم نسخ نص التهنئة والإنجاز لمشاركته بنجاح! 📋</span>
                          </>
                        ) : (
                          <>
                            <Share2 className="w-4 h-4" />
                            <span>مشاركة الإنجاز الرياضي (نسخ النص) 📤</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex gap-4 pt-4">
                      <button
                        onClick={() => { playAppSound('click'); setSelectedUnit(quizUnit); startQuiz(quizUnit); }}
                        className="px-5 py-2.5 border border-slate-200 dark:border-slate-755 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl text-xs font-bold cursor-pointer text-slate-650"
                      >
                        أعد الاختبار بأسئلة جديدة
                      </button>
                      <button
                        onClick={() => { playAppSound('click'); setQuizStarted(false); }}
                        className="px-5 py-2.5 bg-indigo-650 text-white rounded-xl text-xs font-extrabold cursor-pointer"
                      >
                        العودة لقائمة الوحدات
                      </button>
                    </div>
                  </div>
                ) : (
                  // Active interactive quiz question render
                  <div className="space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                      <span className="text-xs font-bold text-slate-400">
                        السؤال {toEasternArabic(quizIndex + 1)} من أصل ٥
                      </span>
                      <span className="text-xs font-semibold bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full">
                        الوحدة {quizUnit.num}
                      </span>
                    </div>

                    {/* Progress indicator */}
                    <div className="w-full bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                      <div 
                        className="bg-indigo-600 h-full transition-all duration-300" 
                        style={{ width: `${(quizIndex / 5) * 100}%` }}
                      />
                    </div>

                    <div className="space-y-4">
                      <h4 className="text-base font-extrabold text-slate-800 dark:text-white leading-relaxed">
                        {renderTextWithFractions(currentQuizQuestions[quizIndex]?.question, 'md')}
                      </h4>
                      
                      {currentQuizQuestions[quizIndex]?.type === 'choice' && currentQuizQuestions[quizIndex]?.options ? (
                        <div className="grid sm:grid-cols-2 gap-3 pt-2">
                          {currentQuizQuestions[quizIndex].options!.map((opt, oIdx) => (
                            <button
                              key={oIdx}
                              onClick={() => { playAppSound('click'); submitQuizAnswer(opt); }}
                              className="text-right p-4 rounded-xl border border-slate-150 dark:border-slate-700 text-xs font-extrabold text-slate-700 dark:text-slate-300 hover:border-indigo-500 hover:bg-indigo-50/10 transition-all cursor-pointer focus:outline-none"
                            >
                              {renderTextWithFractions(opt)}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="space-y-3 pt-2">
                          <input
                            type="text"
                            placeholder="اكتب ناتج الحساب الرياضي الصحيح هنا..."
                            value={quizInputAnswer}
                            onChange={(e) => setQuizInputAnswer(sanitizeInputToEastern(e.target.value))}
                            className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-xl px-4 py-3 text-center font-bold text-lg w-full focus:outline-none focus:border-indigo-500"
                          />
                          <button
                            onClick={() => {
                              if (!quizInputAnswer.trim()) return;
                              submitQuizAnswer(quizInputAnswer);
                            }}
                            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs text-center rounded-xl transition-all cursor-pointer"
                          >
                            تأكيد الإجابة والانتقال للسؤال التالي
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================
            TAB 3: MATH EDUCATIONAL GAMES
           ======================================================== */}
        {activeTab === 'games' && (
          <div className="no-print animate-fade-in">
            <MathGames onScoreUpdate={(newPts) => addScore(newPts)} />
          </div>
        )}

        {/* ========================================================
            TAB 4: WORKSHEET PDF EXECUTOR (PRINT VIEW)
           ======================================================== */}
        {activeTab === 'printables' && (
          <div className="space-y-8 animate-fade-in">
            <div className="no-print text-center max-w-xl mx-auto space-y-3">
              <span className="px-3 py-1 bg-indigo-100 text-indigo-800 rounded-full text-xs font-bold uppercase tracking-wider">
                صانع أوراق العمل والواجبات المطبوعة
              </span>
              <h2 className="text-2xl font-black text-slate-800 dark:text-white">
                اختر درساً لتوليد ورقة عمل لغرض التحميل والطباعة
              </h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm">
                تقوم هذه الأداة بصياغة ورقة واجب حقيقي منسقة بأصول المدارس الرسمية مع خانات للاسم والدرجة والتاريخ، وذيل إمضاء الأستاذ وديع الحاج.
              </p>
            </div>

            {/* Selector box */}
            <div className="no-print flex flex-col md:flex-row gap-4 items-center justify-center bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 p-6 rounded-2xl max-w-2xl mx-auto shadow-sm">
              <div className="w-full space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase">اختر الدرس المطلوب:</span>
                <select
                  value={printableLesson.id}
                  onChange={(e) => {
                    const found = mathUnits.flatMap(u => u.lessons).find(l => l.id === e.target.value);
                    if (found) setPrintableLesson(found);
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  {mathUnits.flatMap(u => u.lessons).map(l => (
                    <option key={l.id} value={l.id}>{l.title}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto self-end">
                <button
                  disabled={isGeneratingPdf}
                  onClick={() => downloadWorksheetAsPdf()}
                  className={`w-full sm:w-auto px-5 py-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all select-none ${
                    isGeneratingPdf 
                      ? 'bg-slate-400 text-slate-105 cursor-not-allowed animate-pulse' 
                      : 'bg-emerald-600 hover:bg-emerald-750 text-white hover:scale-[1.02] shadow-sm'
                  }`}
                >
                  {isGeneratingPdf ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>جاري توليد تحميل PDF...</span>
                    </>
                  ) : (
                    <>
                      <FileText className="w-4 h-4" />
                      <span>تنزيل ورقة العمل كملف PDF مروّس 📥</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => { playAppSound('perfect'); window.print(); }}
                  className="w-full sm:w-auto px-5 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة مباشرة 🖨️</span>
                </button>
              </div>
            </div>

            {/* 
              PRINTABLE DOCUMENT OUTPUT GRID layout
              Features Riyadh & Al-Nahda modern schools headers/footers and standard class fields
            */}
            <div className="bg-white text-slate-950 p-8 rounded-3xl border-2 border-slate-900 shadow-xl max-w-4xl mx-auto space-y-8" id="nahda-school-worksheet">
              {/* Al-Nahda official paper header */}
              <div className="border-b-4 border-double border-slate-900 pb-5">
                <div className="flex justify-between items-center text-xs font-black text-right text-slate-900">
                  <div className="space-y-1">
                    <span className="text-sm font-black block text-indigo-950">رياض ومدارس النهضة الحديثة</span>
                    <span className="block text-slate-800 font-extrabold">حلقة التدريس الرياضي المتقدم للصف السادس</span>
                    <span className="block text-slate-900 font-extrabold">إعداد الأستاذ: الأستاذ وديع الحاج</span>
                  </div>
                  
                  {/* Badge emblem */}
                  <div className="text-center shrink-0">
                    <div className="w-14 h-14 border-2 border-slate-900 rounded-full mx-auto flex flex-col items-center justify-center text-[9px] font-black bg-indigo-50/50">
                      <span>شعار</span>
                      <span>النهضة</span>
                    </div>
                  </div>
                  
                  <div className="text-left space-y-1 text-slate-900 font-extrabold">
                    <span className="block">{currentGregorianDate}</span>
                    <span className="block">{currentHijriDate}</span>
                    <span className="block text-slate-900 font-mono">مقرر الواجبات الإضافية</span>
                  </div>
                </div>

                <div className="my-5 text-center">
                  <h3 className="text-lg font-black text-slate-950 border-2 border-slate-950 px-6 py-2 pb-2.5 inline-block rounded-xl shadow-sm bg-slate-50">
                    ورقة عمل مادة الرياضيات: {printableLesson.title}
                  </h3>
                </div>

                {/* Class validation board */}
                <div className="grid grid-cols-4 gap-4 text-xs border-2 border-slate-900 p-3.5 rounded-xl bg-slate-50/70">
                  <div className="border-l-2 border-slate-900 pl-3 text-right">
                    <span className="text-slate-900 font-black">اسم الطالب:</span>
                    <span className="block h-5 border-b-2 border-dashed border-slate-900 mt-1"></span>
                  </div>
                  <div className="border-l-2 border-slate-900 pl-3 text-right">
                    <span className="text-slate-900 font-black">الفصل الدراسي:</span>
                    <span className="block text-slate-950 mt-1 font-black">سادس / ( <span className="px-3 border text-slate-900 rounded bg-white">أبجـد</span> )</span>
                  </div>
                  <div className="border-l-2 border-slate-900 pl-3 text-right">
                    <span className="text-slate-900 font-black">التاريخ الهجري:</span>
                    <span className="block text-slate-950 mt-1 font-bold">{toEasternArabic(currentHijriDate)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-900 font-black">الدرجة المحققة:</span>
                    <span className="block text-slate-950 font-black mt-1 text-center text-sm">............ / ٢٠</span>
                  </div>
                </div>
              </div>

              {/* Assignment Questions and calculations slots */}
              <div className="space-y-8 py-4 text-right" dir="rtl">
                <div className="text-xs font-black text-slate-900 border-r-4 border-indigo-650 pr-3 leading-relaxed">
                  ⚠️ تعليمات للطلاب: قم بحل الأسئلة الموضحة أدناه مع تدوين جميع الخطوات الحسابية بالتفصيل لضمان درجة ممتازة. (الدرجة المخصصة لكل سؤال: ٥ درجات)
                </div>

                {printableLesson.exercises.slice(0, 4).map((ex, exIdx) => (
                  <div key={ex.id} className="space-y-4 text-right">
                    <div className="text-sm font-black flex items-center justify-between text-slate-950">
                      <span>السؤال {toEasternArabic(exIdx + 1)}: {renderTextWithFractions(ex.question)}</span>
                      <span className="text-xs font-black text-slate-900">[ ٥ درجات ]</span>
                    </div>
                    
                    {ex.type === 'choice' && ex.options && (
                      <div className="flex gap-6 pl-12 text-xs font-black text-slate-900 flex-wrap">
                        {ex.options.map((opt, oIdx) => (
                          <span key={oIdx} className="inline-flex items-center gap-1.5">
                            <span className="w-4 h-4 rounded-full border-2 border-slate-900 inline-block shrink-0" />
                            <span>{renderTextWithFractions(opt)}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Explicit calculation line slot */}
                    <div className="space-y-4 pt-1 pb-4">
                      <span className="text-[10px] text-indigo-950 font-black uppercase tracking-wider block">✍️ خطوات ومكان الحساب والحل النموذجي:</span>
                      <div className="h-24 border-2 border-slate-400 border-dashed rounded-xl bg-slate-50/30" />
                    </div>
                  </div>
                ))}
              </div>

              {/* Al-Nahda standard bottom teacher sign off */}
              <div className="pt-8 border-t-4 border-double border-slate-900 flex justify-between items-center text-xs font-black text-right text-slate-900">
                <span className="text-slate-900">يتمنَّى مدارس النهضة التوفيق والنجاح لجميع الطلاب</span>
                <span className="text-slate-950 text-sm">إمضاء مدرِّس المادة: الأستاذ وديع الحاج</span>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================
            TAB 5: ADMIN & TEACHER SUPERVISION CONTROL PANEL
           ======================================================== */}
        {activeTab === 'admin' && isAdmin && (
          <div className="space-y-8 animate-fade-in no-print" dir="rtl">
            <div className="text-center max-w-xl mx-auto space-y-3">
              <span className="px-3 py-1 bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 rounded-full text-xs font-black uppercase tracking-wider">
                {isAdmin ? 'لوحة الإدارة العامة والضبط الفني المتكامل 👑' : 'بوابة المعلمين والشركاء المعتمدين 👥'}
              </span>
              <h1 className="text-2xl font-black text-slate-800 dark:text-white">
                {isAdmin ? 'مركز إدارة الأستاذ وديع الحاج للمنصة الرقمية' : `بوابة المتابعة الشاملة لـ ${currentUser?.email}`}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-xs md:text-sm">
                {isAdmin 
                  ? 'يمكنك هنا متابعة وعرض علامات طلاب مدارس النهضة الحديثة مباشرة، وتعديل نقاط الإنجاز الحسابية، وإعادة تهيئة وإلغاء تصفير سجل الامتحان، وإدارة كلمات سر الطلاب والمعلمين، ورصد سجل زوار المنصة.'
                  : 'أهلاً بك شريكاً لمدارس النهضة الحديثة! يتيح لك هذا القسم المخصص عرض ورصد علامات وإنجازات تلامذة الصف السادس مباشرة لمتابعة تقدم مسيرتهم التعليمية باستمرار.'}
              </p>
            </div>

            {/* Overall Statistics Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-indigo-50 dark:bg-indigo-950/50 rounded-xl text-indigo-650 dark:text-indigo-400">
                  <span className="text-xl">🏆</span>
                </div>
                <div>
                  <h4 className="text-xs text-slate-400 font-bold">إجمالي درجات المجموعة</h4>
                  <p className="text-lg font-black text-slate-800 dark:text-white mt-1">
                    {toEasternArabic(adminStudents.reduce((acc, curr) => acc + (curr.score || 0), 0))} نقطة
                  </p>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 rounded-xl text-emerald-600 dark:text-emerald-450">
                  <span className="text-xl">👨‍🎓</span>
                </div>
                <div>
                  <h4 className="text-xs text-slate-400 font-bold">عدد الملفات النشطة</h4>
                  <p className="text-lg font-black text-slate-800 dark:text-white mt-1">
                    {toEasternArabic(adminStudents.length)} تلاميذ
                  </p>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
                <div className="p-3 bg-amber-50 dark:bg-amber-955/20 rounded-xl text-amber-600 dark:text-amber-500">
                  <span className="text-xl">⚡</span>
                </div>
                <div>
                  <h4 className="text-xs text-slate-400 font-bold">أعلى علامة مستحقة</h4>
                  <p className="text-lg font-black text-slate-800 dark:text-white mt-1">
                    {toEasternArabic(Math.max(0, ...adminStudents.map(s => s.score || 0)))} نقطة
                  </p>
                </div>
              </div>
            </div>

            {/* Admin Configuration Blocks - Only for General Admin role */}
            {isAdmin && (
              <div className="space-y-6">
                {/* 1. Global Students Password Manager Section */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-md space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-black text-slate-800 dark:text-white flex items-center gap-2">
                       <Lock className="w-4 h-4 text-amber-600 dark:text-amber-500 animate-pulse" />
                       <span>تهيئة الرمز السري الموحد لجميع طلبة الصف السادس بالمنصة الرقمية</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-bold">
                       * هذا الخيار آمن وسريع يتيح لك تغيير الرمز السري لكافة التلاميذ في قاعدة البيانات فورياً وتعميمه للطلاب لتسجيل دخولهم به.
                    </p>
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSaveStudentEntrancePassword(adminStudentPasscodeEdit);
                    }}
                    className="flex flex-col sm:flex-row items-center gap-3"
                  >
                    <div className="relative w-full sm:max-w-xs">
                      <Lock className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        value={adminStudentPasscodeEdit}
                        onChange={(e) => setAdminStudentPasscodeEdit(e.target.value)}
                        placeholder="أدخل الباسورد الموحد الجديد..."
                        className="w-full pl-4 pr-11 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-850 dark:text-white outline-none focus:border-indigo-550 focus:bg-white text-right select-text"
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSavingSchoolPassword}
                      className="px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white text-xs font-black rounded-xl shadow-md hover:shadow-amber-550/20 transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer border-none shrink-0"
                    >
                      {isSavingSchoolPassword ? (
                        <>
                          <div className="animate-spin rounded-full h-3.5 w-3.5 border-t-2 border-b-2 border-white" />
                          <span>جاري حفظ وتعميم الرمز...</span>
                        </>
                      ) : (
                        <>
                          <span>حفظ وتعميم الرمز فوريّاً 💾</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>

                {/* 2. Staff Credentials Configuration Section */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-md space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-black text-slate-800 dark:text-white flex items-center gap-2">
                      <Users className="w-4 h-4 text-indigo-650 dark:text-indigo-400" />
                      <span>إدارة بيانات وباسوردات حسابات الكادر المعتمد (المعلمين، المشرفين، وأولياء الأمور)</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-bold">
                      * بصفتك مديراً عاماً، يمكنك تعديل البريد الإلكتروني وكلمة المرور الخاصة بكل دور فوريّاً وتعميمه لشركاء المنصة.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                    {/* Teacher credentials */}
                    <div className="bg-slate-50/50 dark:bg-slate-900/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-black text-indigo-650 dark:text-indigo-455">🎓 معلم مادة الرياضيات</span>
                        <button
                          type="button"
                          onClick={() => handleSaveStaffCredentials('teacher', adminTeacherEmailEdit, adminTeacherPasswordEdit)}
                          className="text-[10px] font-black bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 rounded-lg border-none cursor-pointer"
                        >
                          تحديث 💾
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        <input
                          type="email"
                          value={adminTeacherEmailEdit}
                          onChange={(e) => setAdminTeacherEmailEdit(e.target.value)}
                          placeholder="teacher@nahda.com"
                          className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg text-[10px] text-right bg-white dark:bg-slate-950 font-bold"
                        />
                        <input
                          type="text"
                          value={adminTeacherPasswordEdit}
                          onChange={(e) => setAdminTeacherPasswordEdit(e.target.value)}
                          placeholder="كلمة السر للمعلم"
                          className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg text-[10px] text-right bg-white dark:bg-slate-950 font-bold"
                        />
                      </div>
                    </div>

                    {/* Supervisor credentials */}
                    <div className="bg-slate-50/50 dark:bg-slate-900/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-black text-amber-600 dark:text-amber-500">🔍 المشرف التربوي والمنسق</span>
                        <button
                          type="button"
                          onClick={() => handleSaveStaffCredentials('supervisor', adminSupervisorEmailEdit, adminSupervisorPasswordEdit)}
                          className="text-[10px] font-black bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 rounded-lg border-none cursor-pointer"
                        >
                          تحديث 💾
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        <input
                          type="email"
                          value={adminSupervisorEmailEdit}
                          onChange={(e) => setAdminSupervisorEmailEdit(e.target.value)}
                          placeholder="supervisor@nahda.com"
                          className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg text-[10px] text-right bg-white dark:bg-slate-950 font-bold"
                        />
                        <input
                          type="text"
                          value={adminSupervisorPasswordEdit}
                          onChange={(e) => setAdminSupervisorPasswordEdit(e.target.value)}
                          placeholder="كلمة السر للمشرف"
                          className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg text-[10px] text-right bg-white dark:bg-slate-950 font-bold"
                        />
                      </div>
                    </div>

                    {/* Parent credentials */}
                    <div className="bg-slate-50/50 dark:bg-slate-900/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-black text-emerald-650 dark:text-emerald-500">🏡 ولي أمر تلميذ بالصف</span>
                        <button
                          type="button"
                          onClick={() => handleSaveStaffCredentials('parent', adminParentEmailEdit, adminParentPasswordEdit)}
                          className="text-[10px] font-black bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 rounded-lg border-none cursor-pointer"
                        >
                          تحديث 💾
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        <input
                          type="email"
                          value={adminParentEmailEdit}
                          onChange={(e) => setAdminParentEmailEdit(e.target.value)}
                          placeholder="parent@nahda.com"
                          className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg text-[10px] text-right bg-white dark:bg-slate-950 font-bold"
                        />
                        <input
                          type="text"
                          value={adminParentPasswordEdit}
                          onChange={(e) => setAdminParentPasswordEdit(e.target.value)}
                          placeholder="كلمة السر لولي الأمر"
                          className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg text-[10px] text-right bg-white dark:bg-slate-950 font-bold"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Visitors Table Log Section */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-205 dark:border-slate-700 shadow-md space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-700 pb-3">
                    <div className="space-y-1">
                      <h3 className="text-sm font-black text-slate-800 dark:text-white flex items-center gap-2">
                        <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-450 animate-pulse" />
                        <span>سجل المتابعة المجدول: الأشخاص الذين سجلوا دخولهم بالمنصة</span>
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-bold">
                        جدول تلقائي يرتّب زوار ومستخدمي المنصة بالزمن الفعلي (الأحدث فالأقدم) ويحفظ حركات الدخول الخاصة بالطلاب وأي كادر.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={fetchVisitors}
                      disabled={adminVisitorsLoading}
                      className="text-[10px] font-black text-indigo-650 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-700 border border-indigo-200 dark:border-slate-650 px-3 py-1.5 rounded-lg shrink-0 cursor-pointer"
                    >
                      {adminVisitorsLoading ? 'جاري التحديث...' : 'تحديث السجل فوريّاً 🔄'}
                    </button>
                  </div>

                  {adminVisitorsLoading ? (
                    <p className="text-center text-xs py-6 text-slate-450">جاري تحميل حركات الدخول والتتبع...</p>
                  ) : adminVisitors.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-400 font-bold border border-dashed rounded-2xl dark:border-slate-700">
                      سجل زوار المنصة فارغ حالياً. سيتم إدراجه تلقائياً عند تسجيل الدخول.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-2xl border border-slate-100 dark:border-slate-750">
                      <table className="min-w-full text-right border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-55/70 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-700 text-slate-500">
                            <th className="p-3 font-black">اسم الشخص / البريد الإلكتروني</th>
                            <th className="p-3 font-black">الصفة المعتمدة بالمنصة</th>
                            <th className="p-3 font-black">تاريخ ووقت المعاينة المباشرة</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-105 dark:divide-slate-700">
                          {adminVisitors.map((v, i) => (
                            <tr key={v.id || i} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/25 transition-all text-slate-800 dark:text-slate-200">
                              <td className="p-3 font-black select-text">{v.name || 'زائر مجهول'}</td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded-md text-[9px] font-black ${
                                  v.role?.includes('المدير العام') || v.role?.includes('ملك')
                                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-955/45 dark:text-amber-400'
                                    : v.role?.includes('معلم')
                                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400'
                                      : v.role?.includes('مشرف')
                                        ? 'bg-rose-105 text-rose-700 dark:bg-rose-955/40 dark:text-rose-455'
                                        : v.role?.includes('طالب')
                                          ? 'bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400'
                                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-955/40 dark:text-emerald-400'
                                }`}>
                                  {v.role || 'زائر'}
                                </span>
                              </td>
                              <td className="p-3 font-mono text-[10px] text-slate-450">
                                {v.timestamp ? toEasternArabic(new Date(v.timestamp).toLocaleString('ar-YE')) : 'غير مسجل'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Dashboard Action Search & Filter Bar */}
            <div className="bg-white dark:bg-slate-800/80 border border-slate-105 dark:border-slate-700 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
              <div className="relative w-full sm:max-w-md">
                <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="ابحث عن تلميذ بالاسم أو المعرّف المباشر..."
                  value={adminSearchQuery}
                  onChange={(e) => setAdminSearchQuery(e.target.value)}
                  className="w-full pl-4 pr-11 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50/55 dark:bg-slate-900 text-xs font-bold text-slate-850 dark:text-white outline-none focus:border-indigo-550 focus:bg-white transition-all text-right select-text animate-none"
                />
              </div>

              <button
                type="button"
                onClick={fetchStudents}
                disabled={adminLoading}
                className="w-full sm:w-auto px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-slate-700 dark:hover:bg-slate-655 text-indigo-700 dark:text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer select-none border-none"
              >
                <RefreshCw className={`w-4 h-4 ${adminLoading ? 'animate-spin' : ''}`} />
                <span>تحديث علامات الطلاب 🔄</span>
              </button>
            </div>

            {/* Admin Student List Block */}
            {adminLoading ? (
              <div className="text-center py-20 flex flex-col items-center justify-center bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
                <div className="w-10 h-10 border-4 border-indigo-650 border-t-transparent rounded-full animate-spin mb-4" />
                <p className="text-xs font-extrabold text-slate-400">جاري جلب ملفات الطلاب الفورية من خوادم النهضة الحديثة...</p>
              </div>
            ) : adminError ? (
              <div className="p-4 bg-rose-50 dark:bg-rose-955/20 border border-rose-100 dark:border-rose-900 rounded-2xl text-rose-600 text-xs font-bold text-center">
                {adminError}
              </div>
            ) : (
              <div className="space-y-4">
                {adminStudents.filter(student => (student?.email || '').toLowerCase().includes((adminSearchQuery || '').toLowerCase())).length === 0 ? (
                  <div className="text-center py-12 bg-white dark:bg-slate-805 rounded-3xl border border-slate-100/50 dark:border-slate-800 text-slate-450 text-xs font-extrabold shadow-inner">
                    لم نجد أي طالب يطابق معيار البحث في قاعدة البيانات الرقمية لشعبة الصف السادس.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {adminStudents
                      .filter(student => (student?.email || '').toLowerCase().includes((adminSearchQuery || '').toLowerCase()))
                      .map((student) => {
                        const scoreProgress = Math.min(100, Math.round(((student.score || 0) / 500) * 100));
                        const isStudentEditing = adminEditingStudent?.id === student.id;

                        return (
                          <div 
                            key={student.id}
                            className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/60 p-5 shadow-sm space-y-4 hover:shadow-md transition-all relative overflow-hidden"
                          >
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                              {/* Left profile info */}
                              <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-650 dark:text-indigo-400 flex items-center justify-center font-black text-sm shrink-0 border border-indigo-100 dark:border-indigo-900">
                                  {student.email?.charAt(0).toUpperCase() || 'S'}
                                </div>
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs md:text-sm font-black text-slate-700 dark:text-white">
                                      {student.email || 'تلميذ مسجّل'}
                                    </span>
                                  </div>
                                  <span className="block text-[10px] text-slate-400 font-bold ltr truncate select-text">
                                    المعرّف الذكي للطلاب: {student.id}
                                  </span>
                                </div>
                              </div>

                              {/* Right control action menu - Limit to Admin only */}
                              <div className="flex items-center gap-1.5 self-stretch sm:self-auto justify-end flex-wrap">
                                {isAdmin ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        playAppSound('click');
                                        if (isStudentEditing) {
                                          setAdminEditingStudent(null);
                                        } else {
                                          setAdminEditingStudent(student);
                                          setAdminEditingScore((student.score || 0).toString());
                                        }
                                      }}
                                      className="px-3 py-2 bg-slate-50 hover:bg-slate-100 dark:bg-slate-700 dark:hover:bg-slate-650 text-slate-600 dark:text-slate-300 rounded-xl text-[10px] font-black cursor-pointer border border-transparent transition-all flex items-center gap-1 hover:scale-105"
                                    >
                                      <Sliders className="w-3.5 h-3.5" />
                                      <span>تعديل يدوي للدرجة</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleResetStudentProgress(student.id)}
                                      className="px-3 py-2 bg-amber-50 hover:bg-amber-100 dark:bg-amber-900/25 dark:hover:bg-amber-900/40 text-amber-600 dark:text-amber-400 rounded-xl text-[10px] font-black cursor-pointer border border-transparent transition-all flex items-center gap-1 hover:scale-105"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5" />
                                      <span>تصفير نقاط التقدم</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={student.email === currentUser?.email}
                                      onClick={() => handleDeleteStudent(student.id)}
                                      className={`px-3 py-2 rounded-xl text-[10px] font-black cursor-pointer border border-transparent transition-all flex items-center gap-1 hover:scale-105 ${
                                        student.email === currentUser?.email
                                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed border-none shadow-none'
                                          : 'bg-rose-50 hover:bg-rose-100 dark:bg-rose-955/25 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-455'
                                      }`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>حذف الملف نهائياً</span>
                                    </button>
                                  </>
                                ) : (
                                  <span className="text-[10px] text-slate-550 dark:text-slate-400 font-extrabold flex items-center gap-1 px-3 py-2 bg-slate-100 dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800 rounded-xl">
                                    <Lock className="w-3 h-3 text-indigo-505" />
                                    <span>رصد وعرض درجات فقط (مشاهدة للشركاء)</span>
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Progression meter */}
                            <div className="space-y-2 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-100/50 dark:border-slate-800/80">
                              <div className="flex justify-between items-center text-[11px] font-black">
                                <span className="text-slate-500">إجمالي علامة الإنجاز بالمنصة:</span>
                                <span className="text-indigo-650 dark:text-indigo-400 font-extrabold">
                                  {toEasternArabic(student.score || 0)} نقطة من أصل ٥٠٠ (مستوى تفوق {toEasternArabic(scoreProgress)}%)
                                </span>
                              </div>
                              <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                                <div 
                                  className="bg-gradient-to-r from-indigo-500 to-indigo-600 h-full rounded-full transition-all duration-300" 
                                  style={{ width: `${scoreProgress}%` }}
                                />
                              </div>
                              <div className="pt-2 text-[10px] text-slate-450 flex justify-between items-center font-bold">
                                <span>عدد التدريبات والحلول المكتملة لديه:</span>
                                <span className="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-650 dark:text-emerald-400 px-3 py-1 rounded-lg font-black text-xs font-mono">
                                  {toEasternArabic(student.solvedExercises?.length || 0)} اختبارات
                                </span>
                              </div>
                            </div>

                            {/* Inline Manual adjustment form if selected & Admin authorized */}
                            {isStudentEditing && isAdmin && (
                              <motion.div 
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                className="border-t border-slate-100 dark:border-slate-800/80 pt-4 space-y-3"
                              >
                                <span className="block text-xs font-black text-indigo-950 dark:text-white">
                                  تعديل مجموع نقاط العلامة الحسابية يدوياً:
                                </span>
                                <div className="flex items-center gap-3">
                                  <input 
                                    type="number"
                                    value={adminEditingScore}
                                    onChange={(e) => setAdminEditingScore(e.target.value)}
                                    placeholder="مثال: ٢٥٠"
                                    className="px-4 py-2 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black text-xs text-slate-700 dark:text-white rounded-xl focus:outline-none focus:bg-white focus:border-indigo-550 max-w-[120px] text-left select-text"
                                    dir="ltr"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const scoreNum = parseInt(adminEditingScore, 10);
                                      if (isNaN(scoreNum) || scoreNum < 0) {
                                        alert('تنبيه: يجب إدخال رقم صحيح موجب');
                                        return;
                                      }
                                      handleUpdateStudentScore(student.id, scoreNum);
                                    }}
                                    className="px-4 py-2.5 bg-indigo-650 hover:bg-indigo-700 text-white font-black text-xs rounded-xl cursor-pointer shadow-md transition-all text-center border-none"
                                  >
                                    تأكيد العلامة الجديدة
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setAdminEditingStudent(null)}
                                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-650 text-slate-600 dark:text-slate-350 font-bold text-xs rounded-xl cursor-pointer transition-all border-none"
                                  >
                                    إلغاء
                                  </button>
                                </div>
                              </motion.div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>




      <footer className="bg-white dark:bg-slate-850 border-t border-slate-100 dark:border-slate-800 py-4 no-print text-center text-xs font-bold text-slate-500 dark:text-slate-400 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-slate-550 dark:text-slate-350">
            جميع الحقوق محفوظة لدى الأستاذ وديع الحاج © ٢٠٢٦ م
          </span>
          <span className="text-indigo-650 dark:text-indigo-400 bg-indigo-50 dark:bg-slate-800 px-4 py-2 rounded-2xl border border-indigo-100/50 dark:border-slate-700 animate-pulse text-xs">
            إعداد الأستاذ: <strong className="text-amber-600 dark:text-amber-500 font-extrabold">وديع الحاج</strong>
          </span>
        </div>
      </footer>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettingsModal && (
          <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-12 md:pt-20 overflow-y-auto">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettingsModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            
            {/* Modal Body */}
            <motion.div
              initial={{ scale: 0.95, y: -15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: -15, opacity: 0 }}
              transition={{ type: "spring", duration: 0.4 }}
              className="bg-white dark:bg-slate-850 rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 p-6 relative z-10 space-y-6 w-full max-w-sm mt-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4" dir="rtl">
                <div className="flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="font-black text-slate-900 dark:text-white text-sm md:text-base">إعدادات التحكم والضبط الذكي</h3>
                </div>
                <button
                  onClick={() => { playCheerSound(); setShowSettingsModal(false); }}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center font-black transition-all cursor-pointer text-xs"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-5" dir="rtl">
                {/* 1. Play sounds option */}
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50/50 dark:bg-slate-900/40 border border-slate-100/50 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-orange-100 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                      {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                    </div>
                    <div>
                      <span className="block text-xs font-black text-slate-800 dark:text-slate-200 font-sans">الأصوات التشجيعية والتفاعلية</span>
                      <span className="block text-[10px] text-slate-400 leading-tight">تنبيهات صوتية فورية مسلية عند حل الأسئلة</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const newVal = !soundEnabled;
                      setSoundEnabled(newVal);
                      localStorage.setItem('alnahda_sound_enabled', newVal.toString());
                      if (newVal) {
                        try {
                          const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
                          const osc = audioCtx.createOscillator();
                          const gainNode = audioCtx.createGain();
                          osc.frequency.setValueAtTime(523.25, audioCtx.currentTime);
                          gainNode.gain.setValueAtTime(0.05, audioCtx.currentTime);
                          osc.connect(gainNode);
                          gainNode.connect(audioCtx.destination);
                          osc.start();
                          osc.stop(audioCtx.currentTime + 0.15);
                        } catch (e) {}
                      }
                    }}
                    className={`w-12 h-6.5 rounded-full p-1 transition-all duration-300 cursor-pointer flex items-center ${soundEnabled ? 'bg-indigo-650 bg-indigo-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'}`}
                  >
                    <span className="w-4 h-4 bg-white rounded-full shadow-md" />
                  </button>
                </div>

                {/* 2. Visual stickers option */}
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50/50 dark:bg-slate-900/40 border border-slate-100/50 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                      <Star className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="block text-xs font-black text-slate-800 dark:text-slate-200 font-sans">الملصقات والعبارات التعبيرية</span>
                      <span className="block text-[10px] text-slate-400 leading-tight">تظهر ملصقات لطيفة عشوائية عند الحلول الصحيحة</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const newVal = !graphicsEnabled;
                      setGraphicsEnabled(newVal);
                      localStorage.setItem('alnahda_graphics_enabled', newVal.toString());
                    }}
                    className={`w-12 h-6.5 rounded-full p-1 transition-all duration-300 cursor-pointer flex items-center ${graphicsEnabled ? 'bg-indigo-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'}`}
                  >
                    <span className="w-4 h-4 bg-white rounded-full shadow-md" />
                  </button>
                </div>

                {/* 3. Difficulty option */}
                <div className="space-y-2.5 p-3.5 rounded-2xl bg-slate-50/50 dark:bg-slate-900/40 border border-slate-100/50 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                      <Award className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="block text-xs font-black text-slate-800 dark:text-slate-200 font-sans">مستوى التدريبات التكيفي</span>
                      <span className="block text-[10px] text-slate-400 leading-tight">ضبط حجم ومستوى صعوبة العمليات الحسابية</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 font-bold text-[10px]">
                    {[
                      { id: 'easy', label: 'مبتدئ' },
                      { id: 'medium', label: 'متوسط' },
                      { id: 'hard', label: 'متقدم' }
                    ].map(lvl => (
                      <button
                        key={lvl.id}
                        onClick={() => {
                          setDifficultyLevel(lvl.id as any);
                          localStorage.setItem('alnahda_difficulty_level', lvl.id);
                          playCheerSound();
                        }}
                        className={`py-1.5 rounded-lg border text-center transition-all cursor-pointer ${difficultyLevel === lvl.id ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm font-sans' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-605 dark:text-slate-400 hover:bg-slate-50'}`}
                      >
                        {lvl.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bottom Information copyright */}
              <div className="text-center text-[10px] text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800">
                جميع الحقوق محفوظة لدى الأستاذ وديع الحاج © ٢٠٢٦ م
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Interactive Walkthrough / Help Guide Modal */}
      <AnimatePresence>
        {showHelpModal && (
          <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-12 md:pt-20 overflow-y-auto">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowHelpModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            
            {/* Modal Body */}
            <motion.div
              initial={{ scale: 0.95, y: -15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: -15, opacity: 0 }}
              transition={{ type: "spring", duration: 0.4 }}
              className="bg-white dark:bg-slate-950 rounded-3xl shadow-2xl border-4 border-indigo-600/30 dark:border-indigo-500/40 p-6 relative z-10 space-y-5 w-full max-w-lg mt-4 max-h-[85vh] overflow-y-auto"
              dir="rtl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400 animate-pulse" />
                  <h3 className="font-extrabold text-slate-950 dark:text-white text-base">دليل الاستخدام والإرشاد الذكي</h3>
                </div>
                <button
                  onClick={() => { playCheerSound(); setShowHelpModal(false); }}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 flex items-center justify-center font-black transition-all cursor-pointer text-xs"
                >
                  ✕
                </button>
              </div>
 
              <div className="space-y-4 text-xs text-slate-950 dark:text-slate-100 leading-relaxed font-black">
                {/* Intro block with premium branding */}
                <div className="bg-gradient-to-br from-indigo-50/50 to-emerald-50/30 dark:from-indigo-950/30 dark:to-emerald-950/10 p-5 rounded-2xl border-2 border-indigo-200 dark:border-indigo-900 text-slate-900 dark:text-slate-100 shadow-sm">
                  <p className="text-sm font-black mb-2 text-indigo-805 dark:text-indigo-400 flex items-center gap-2">
                    <span>✨ مرحباً بك في منبر الرياضيات المطور لمدارس النهضة!</span>
                  </p>
                  <p className="text-[12px] leading-relaxed text-slate-900 dark:text-slate-100 font-extrabold">
                    بإشراف وإعداد **الأستاذ القدير وديع الحاج**، تقدم لكم هذه المنصة الرقمية حلاً متكاملاً وتفاعلياً للاستئناس بمقررات الكسور والعمليات الحسابية التكيفية وفق أحدث معايير التميز الصفي.
                  </p>
                </div>
 
                {/* Highly clear step-by-step visual cards */}
                <div className="space-y-3.5 pr-1">
                  {/* Item 1 */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-900/90 border-2 border-indigo-100 dark:border-indigo-950 rounded-2xl flex items-start gap-3 shadow-sm">
                    <div className="w-8 h-8 bg-indigo-600 text-white rounded-xl flex items-center justify-center shrink-0 font-black text-sm shadow-sm">
                      ١
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-black text-indigo-950 dark:text-indigo-300 text-xs">شروحات تفاعلية ودروس ذكية (الدراسة والمقاطع)</h4>
                      <p className="text-slate-900 dark:text-slate-100 font-extrabold text-[11px] leading-relaxed">
                        اختر أي درس من قائمة الوحدات. ستحصل على شرح نظري مبسط، ثم انقر على **"عرض المثال التوضيحي"** لمشاهدة خطوات الحل التفصيلية مكتوبة بخطوط كسرية جميلة واضحة تسهّل الفهم السريع لبناء العمليات الحسابية.
                      </p>
                    </div>
                  </div>
 
                  {/* Item 2 */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-900/90 border-2 border-emerald-100 dark:border-emerald-950 rounded-2xl flex items-start gap-3 shadow-sm">
                    <div className="w-8 h-8 bg-emerald-600 text-white rounded-xl flex items-center justify-center shrink-0 font-black text-sm shadow-sm">
                      ٢
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-black text-emerald-950 dark:text-emerald-300 text-xs">مُركِّب الكسور التفاعلي المتكامل (الحل النموذجي اليدوي)</h4>
                      <p className="text-slate-900 dark:text-slate-100 font-extrabold text-[11px] leading-relaxed">
                        لتسهيل حل الكسور العادية المكتوبة، جهزنا لك لوحة حقول تفاعلية خاصة! يمكنك إدخال **العدد الصحيح** (في خانته المستقلة)، و**البسط** (الرقم بالأعلى)، و**المقام** (الرقم بالأسفل) بشكل منفصل يفصل بينها **خط الكسر التوضيحي البارز**، بلون أبيض ناصع عالي التباين لتسهيل الرؤية والكتابة الصحيحة دون أي لبس.
                      </p>
                    </div>
                  </div>
 
                  {/* Item 3 */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-900/90 border-2 border-amber-100 dark:border-amber-951 rounded-2xl flex items-start gap-3 shadow-sm">
                    <div className="w-8 h-8 bg-amber-600 text-white rounded-xl flex items-center justify-center shrink-0 font-black text-sm shadow-sm">
                      ٣
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-black text-amber-900 dark:text-amber-300 text-xs">التحقق وتلقي التعليقات والتنبيهات الصوتية</h4>
                      <p className="text-slate-900 dark:text-slate-100 font-extrabold text-[11px] leading-relaxed">
                        عند نقر **"تحقق من الحل"**، إذا كانت الإجابة صحيحة، ستحصل على أصوات تشجيعية وملصقات تعبيرية مبهجة ونقاط رصيد إضافية. وإذا لم تكن دقيقة، ستقدم لك المنصة **تلميحاً إرشادياً ذكياً مخصصاً** يرشدك لكيفية الحل الصحيح ويدعوك لتصحيحه.
                      </p>
                    </div>
                  </div>
 
                  {/* Item 4 */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-900/90 border-2 border-pink-100 dark:border-pink-950 rounded-2xl flex items-start gap-3 shadow-sm">
                    <div className="w-8 h-8 bg-pink-600 text-white rounded-xl flex items-center justify-center shrink-0 font-black text-sm shadow-sm">
                      ٤
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-black text-pink-950 dark:text-pink-300 text-xs">الاختبارات الشاملة وكروت التفوق (مع كود التحقق باركود)</h4>
                      <p className="text-slate-900 dark:text-slate-100 font-extrabold text-[11px] leading-relaxed">
                        تحدَّ نفسك في تبويب **"الاختبارات"**، ستحصل على اختبار مقيّم من ٥ أسئلة عشوائية منتقاة بعناية. عند الانتهاء، ستنال **كارت علامات مروّساً رسمياً** من مدارس النهضة يحتوي على نتيجتك ونقاطك وباركود رقمي موثق، مع إمكانية **"نسخ النص ومشاركته"** فوراً مع عائلتك أو المعلم.
                      </p>
                    </div>
                  </div>
 
                  {/* Item 5 */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-900/90 border-2 border-sky-100 dark:border-sky-956 rounded-2xl flex items-start gap-3 shadow-sm">
                    <div className="w-8 h-8 bg-sky-600 text-white rounded-xl flex items-center justify-center shrink-0 font-black text-sm shadow-sm">
                      ٥
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-black text-sky-950 dark:text-sky-305 text-xs">صانع ومولّد أوراق العمل المطبوعة الرسمية بملف PDF</h4>
                      <p className="text-slate-900 dark:text-slate-100 font-extrabold text-[11px] leading-relaxed">
                        ميزة استثنائية لأولياء الأمور والمعلمين! حدد الدرس المطلوب من تبويب **"أوراق العمل المطبوعة"**، ثم اضغط على زر **"تنزيل ورقة العمل كملف PDF"** لتوليد ملف مستند رسمي فائق الدقة يحتوي على ترويسة المدرسة الرسمية، وجدول بيانات الطالب، وخانة مخصصة لكتابة خطوات الحل يدوياً ومكان توقيع المعلم للطباعة والحل بالقلم!
                      </p>
                    </div>
                  </div>
                </div>
 
                {/* Custom warning alert */}
                <div className="bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-200 dark:border-amber-900/60 p-3.5 rounded-xl text-[10px] text-amber-950 dark:text-amber-300 font-black flex items-center gap-2">
                  <span>💡 نصيحة للأبطال: احرص على تفعيل الأصوات التفاعلية التلقائية من خلال "لوحة التخصيص والإعدادات ⚙️" بالأعلى للحصول على حماس أكبر أثناء الدراسة والمذاكرة!</span>
                </div>
 
                <div className="border-t border-slate-200 dark:border-slate-800 pt-4 flex justify-between items-center text-[10px] text-slate-605 dark:text-slate-400">
                  <span className="font-black">بإشراف الأستاذ: وديع الحاج © ٢٠٢٦ م</span>
                  <button
                    onClick={() => { playCheerSound(); setShowHelpModal(false); }}
                    className="px-6 py-2.5 bg-indigo-650 hover:bg-indigo-700 text-white font-black text-xs rounded-xl cursor-pointer shadow-md transition-all shrink-0 hover:scale-105"
                  >
                    🚀 حسناً، أغلِق الدليل وابدأ رحلة التفوق!
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Compliments Reward Stickers Overlay Layer */}
      <div className="fixed inset-0 pointer-events-none z-45 overflow-hidden">
        <AnimatePresence>
          {stickers.map(sticker => (
            <motion.div
              key={sticker.id}
              initial={{ scale: 0.3, y: 100, opacity: 0, rotate: -15 }}
              animate={{ 
                scale: [0.3, 1.25, 1.1, 1], 
                y: -180, 
                opacity: [0, 1, 1, 0], 
                rotate: 10 
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.2, ease: "easeOut" }}
              className="absolute bg-white dark:bg-slate-800 text-slate-800 dark:text-white border-2 border-indigo-500 shadow-2xl rounded-2xl px-4 py-2.5 flex items-center gap-2 font-black text-xs pointer-events-none"
              style={{ left: `${sticker.x}%`, top: `${sticker.y}%` }}
            >
              <span className="text-lg">{sticker.emoji}</span>
              <span>{sticker.text}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </AppWrapper>
  );
}
