import React, { useState, useCallback, useRef, useEffect } from 'react';
import { BoardStyle, GeneratedQuestion, ShopItem, StudyGoal, ProgressData } from './types';
import { BOARD_STYLES, CORRECT_ANSWER_SOUND_URL, INCORRECT_ANSWER_SOUND_URL, REWARDS } from './constants';
import { generateQuestions, generateFlashcard, generateSimpleExplanation, generateStudySuggestions } from './services/geminiService';
import Loader from './components/Loader';
import QuestionCard from './components/QuestionCard';
import { 
  BrainIcon, 
  FolderOpenIcon,
  QuestionMarkCircleIcon,
  LightBulbIcon,
  TrophyIcon,
  DocumentTextIcon,
} from './components/Icon';
import { playSound } from './utils/audioPlayer';
import useGamification from './hooks/useGamification';
import StatsModal from './components/StatsModal';
import ToastNotification from './components/ToastNotification';
import { isToday, formatRelativeTime } from './utils/dateUtils';
import ResizeHandle from './components/ResizeHandle';
import ExplanationModal from './components/ExplanationModal';
import SuggestionsModal from './components/SuggestionsModal';
import Toolbar from './components/Toolbar';
import StudyGoalModal from './components/StudyGoalModal';
import GoalCompletionModal from './components/GoalCompletionModal';
import SessionStatsModal from './components/SessionStatsModal';
import MockExamSetupModal from './components/MockExamSetupModal';
import MockExamWindow from './components/MockExamWindow';

declare const pdfjsLib: any;

const PROGRESS_STORAGE_KEY = 'concurseiroAtivoProgress';

// --- DESKTOP UI COMPONENTS ---
const MenuBar: React.FC<{ onOpenFile: () => void }> = ({ onOpenFile }) => (
  <header className="bg-bg-secondary px-4 py-2 border-b border-border-color/50 flex items-center gap-4 flex-shrink-0">
    <h1 className="text-lg font-bold text-transparent bg-clip-text bg-gradient-to-r from-accent-gradient-from to-accent-gradient-to">
      Kian
    </h1>
    <nav>
      <button onClick={onOpenFile} className="text-sm font-medium text-text-secondary hover:text-text-primary transition-colors">
        Arquivo
      </button>
    </nav>
  </header>
);

const StatusBar: React.FC<{ fileName: string; onOpenStats: () => void; tokens: number }> = ({ fileName, onOpenStats, tokens }) => (
  <footer className="bg-bg-secondary px-4 py-1.5 border-t border-border-color/50 flex items-center justify-between text-sm flex-shrink-0">
    <span className="text-text-tertiary truncate text-xs" title={fileName}>
      {fileName}
    </span>
    <div className="flex items-center gap-4">
       <div className="flex items-center gap-1.5 font-bold text-yellow-400">
          <span className="text-lg">🪙</span>
          <span className="text-sm">{tokens}</span>
      </div>
      <button onClick={onOpenStats} className="flex items-center gap-1.5 text-text-secondary hover:text-text-primary transition-colors font-semibold">
        <TrophyIcon className="w-4 h-4" />
        <span className="text-xs">Jornada</span>
      </button>
    </div>
  </footer>
);

const RecentActivityItem: React.FC<{ activity: ProgressData, onOpenFile: () => void, onShowStats: () => void }> = ({ activity, onOpenFile, onShowStats }) => {
    const progress = activity.totalPages > 0 ? (activity.currentPage / activity.totalPages) * 100 : 0;
    
    return (
        <div className="bg-bg-secondary p-4 rounded-lg border border-border-color/50 flex items-center gap-4 animate-fade-in transition-all hover:border-accent-primary/50 hover:bg-bg-tertiary">
            <DocumentTextIcon className="w-10 h-10 text-accent-primary flex-shrink-0" />
            <div className="flex-grow overflow-hidden">
                <p className="font-bold text-text-primary truncate" title={activity.fileName}>{activity.fileName}</p>
                <p className="text-xs text-text-tertiary">Acessado {formatRelativeTime(new Date(activity.sessionDate))}</p>
                <div className="mt-2" title={`Página ${activity.currentPage} de ${activity.totalPages}`}>
                  <div className="w-full bg-bg-tertiary rounded-full h-1.5">
                      <div className="bg-accent-secondary h-1.5 rounded-full" style={{ width: `${progress}%` }}></div>
                  </div>
                </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
                <button onClick={onShowStats} className="bg-bg-tertiary text-text-secondary font-bold px-4 py-2 rounded-md hover:bg-bg-interactive transition-transform transform hover:scale-105">
                    Estatísticas
                </button>
                <button onClick={onOpenFile} className="bg-accent-primary text-white font-bold px-4 py-2 rounded-md hover:bg-accent-primary/80 transition-transform transform hover:scale-105">
                    Abrir
                </button>
            </div>
        </div>
    );
};


const WelcomeScreen: React.FC<{ onOpenFile: () => void, error: string | null, activities: ProgressData[], onShowStats: (activity: ProgressData) => void }> = ({ onOpenFile, error, activities, onShowStats }) => {
    const sortedActivities = activities.sort((a, b) => new Date(b.sessionDate).getTime() - new Date(a.sessionDate).getTime());

    return (
    <div className="flex flex-col h-full p-4 md:p-8">
        <div className="text-center mb-8 flex-shrink-0">
             <h2 className="text-4xl md:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-accent-gradient-from to-accent-gradient-to">
                Bem-vindo de volta, Estudante!
            </h2>
            <p className="mt-3 text-lg text-text-secondary max-w-xl mx-auto">
                Continue de onde parou ou comece uma nova jornada de aprendizado.
            </p>
        </div>
        
        <div className="flex-grow overflow-y-auto pr-2">
            <h3 className="text-xl font-bold text-text-primary mb-4">Atividades Recentes</h3>
            {sortedActivities.length > 0 ? (
                <div className="space-y-4">
                    {sortedActivities.map(activity => (
                        <RecentActivityItem key={activity.fileName} activity={activity} onOpenFile={onOpenFile} onShowStats={() => onShowStats(activity)} />
                    ))}
                </div>
            ) : (
                <div className="text-center py-12 px-6 bg-bg-secondary/50 rounded-lg border border-border-color/30">
                    <p className="text-text-secondary text-lg">Nenhuma atividade recente encontrada.</p>
                    <p className="text-text-tertiary text-sm mt-2">Clique em "Abrir Novo PDF" para começar sua jornada!</p>
                </div>
            )}
        </div>
        
        <div className="mt-8 text-center flex-shrink-0">
             <button
                onClick={onOpenFile}
                className="inline-flex items-center justify-center px-8 py-4 bg-gradient-to-r from-accent-gradient-from to-accent-gradient-to text-white font-bold rounded-lg hover:from-accent-gradient-from/80 hover:to-accent-gradient-to/80 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-bg-primary focus:ring-accent-primary transition-all duration-200 ease-in-out transform hover:scale-105"
            >
                <FolderOpenIcon className="w-6 h-6 mr-3" />
                Abrir Novo PDF
            </button>
        </div>
        
        {error && (
            <div className="mt-6 bg-accent-error/20 border border-accent-error text-accent-error px-4 py-3 rounded-md max-w-xl w-full text-sm self-center" role="alert">
                <p>{error}</p>
            </div>
        )}
    </div>
    );
}


// --- MAIN APP COMPONENT ---

const getPDFIdentifier = (file: File): string => `${file.name}-${file.size}-${file.lastModified}`;
const loadAllProgress = (): Record<string, ProgressData> => {
  try {
    const savedProgress = localStorage.getItem(PROGRESS_STORAGE_KEY);
    return savedProgress ? JSON.parse(savedProgress) : {};
  } catch (e) {
    console.error("Failed to load progress from localStorage", e);
    return {};
  }
};
const saveAllProgress = (progress: Record<string, ProgressData>) => {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch (e) {
    console.error("Failed to save progress to localStorage", e);
  }
};

const App: React.FC = () => {
  const [allProgress, setAllProgress] = useState<Record<string, ProgressData>>({});
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [boardStyle, setBoardStyle] = useState<BoardStyle>(BoardStyle.CEBRASPE);
  const [error, setError] = useState<string | null>(null);
  const [numQuestions, setNumQuestions] = useState<number>(3);
  const [pdfIdentifier, setPdfIdentifier] = useState<string | null>(null);
  const [pdfDoc, setPdfDoc] = useState<any | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [scale, setScale] = useState(1.0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const renderTaskRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isRenderingPage, setIsRenderingPage] = useState<boolean>(false);
  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState<boolean>(false);
  const [isReviewing, setIsReviewing] = useState<boolean>(false);
  const [questionsByPage, setQuestionsByPage] = useState<Record<string, GeneratedQuestion[]>>({});
  const [sessionErrors, setSessionErrors] = useState<GeneratedQuestion[]>([]);
  const [isStatsModalOpen, setIsStatsModalOpen] = useState(false);
  const gamification = useGamification();

  // State for resizable panels
  const mainContainerRef = useRef<HTMLDivElement>(null);
  const [pdfPanelWidth, setPdfPanelWidth] = useState<number | null>(null);

  // State for explanation modal
  const [isExplanationModalOpen, setIsExplanationModalOpen] = useState(false);
  const [explanationText, setExplanationText] = useState<string | null>(null);
  const [isGeneratingExplanation, setIsGeneratingExplanation] = useState(false);
  const [explanationError, setExplanationError] = useState<string | null>(null);

  // State for suggestions modal
  const [isSuggestionsModalOpen, setIsSuggestionsModalOpen] = useState(false);
  const [suggestionsText, setSuggestionsText] = useState<string | null>(null);
  const [isGeneratingSuggestions, setIsGeneratingSuggestions] = useState(false);
  const [suggestionsError, setSuggestionsError] = useState<string | null>(null);
  
  // State for study goals
  const [studyGoal, setStudyGoal] = useState<StudyGoal | null>(null);
  const [isStudyGoalModalOpen, setIsStudyGoalModalOpen] = useState(false);
  const [isGoalCompletionModalOpen, setIsGoalCompletionModalOpen] = useState(false);
  const [sessionTimer, setSessionTimer] = useState({ isRunning: false, seconds: 0 });
  const [initialStudyTime, setInitialStudyTime] = useState(0);

  // State for session stats modal
  const [isSessionStatsModalOpen, setIsSessionStatsModalOpen] = useState(false);
  const [selectedActivityStats, setSelectedActivityStats] = useState<ProgressData | null>(null);
  
  // State for Mock Exam
  const [isMockExamSetupOpen, setIsMockExamSetupOpen] = useState(false);
  const [isMockExamVisible, setIsMockExamVisible] = useState(false);
  const [isGeneratingMockExam, setIsGeneratingMockExam] = useState(false);
  const [mockExamQuestions, setMockExamQuestions] = useState<GeneratedQuestion[]>([]);
  const [mockExamError, setMockExamError] = useState<string | null>(null);


  useEffect(() => {
    setAllProgress(loadAllProgress());
  }, []);

  // Timer logic
  useEffect(() => {
    let interval: number | null = null;
    if (sessionTimer.isRunning) {
      interval = window.setInterval(() => {
        setSessionTimer(prev => ({ ...prev, seconds: prev.seconds + 1 }));
      }, 1000);
    }
    return () => {
      if (interval) window.clearInterval(interval);
    };
  }, [sessionTimer.isRunning]);

  // Goal completion check logic
  useEffect(() => {
    if (!studyGoal || !studyGoal.isActive) return;

    let goalMet = false;
    let progress = 0;
    
    if (studyGoal.type === 'pages') {
      progress = currentPage - studyGoal.initialValue;
      if (progress >= studyGoal.target) goalMet = true;
    } else if (studyGoal.type === 'questions') {
      progress = gamification.state.questionsAnsweredThisSession - studyGoal.initialValue;
      if (progress >= studyGoal.target) goalMet = true;
    } else if (studyGoal.type === 'time') {
      progress = Math.floor((sessionTimer.seconds - studyGoal.initialValue) / 60);
      if (progress >= studyGoal.target) goalMet = true;
    }

    if (goalMet) {
      setIsGoalCompletionModalOpen(true);
      gamification.logGoalCompleted();
      setStudyGoal(prev => prev ? { ...prev, isActive: false } : null);
    }
  }, [currentPage, gamification.state.questionsAnsweredThisSession, sessionTimer.seconds, studyGoal, gamification.logGoalCompleted]);


  useEffect(() => {
    if (pdfDoc && mainContainerRef.current && pdfPanelWidth === null) {
      setPdfPanelWidth(mainContainerRef.current.offsetWidth * 0.6); // Default 60% width for PDF
    }
    if(!pdfDoc && pdfPanelWidth !== null) {
      setPdfPanelWidth(null);
    }
  }, [pdfDoc, pdfPanelWidth]);

  const handleFitToWidth = useCallback(async () => {
    if (!pdfDoc || !canvasContainerRef.current) return;
    try {
        const page = await pdfDoc.getPage(currentPage);
        const newScale = (canvasContainerRef.current.offsetWidth - 20) / page.getViewport({ scale: 1.0 }).width;
        setScale(newScale);
    } catch (e) { console.error("Error calculating fit-to-width", e); }
  }, [pdfDoc, currentPage]);

  const handleResizeMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startWidth = pdfPanelWidth || 0;
    const startX = e.clientX;
    const mainContainer = mainContainerRef.current;
    if (!mainContainer) return;

    const handleMove = (moveEvent: MouseEvent) => {
        const deltaX = moveEvent.clientX - startX;
        const containerWidth = mainContainer.offsetWidth;
        const minWidth = containerWidth * 0.2; // 20% min
        const maxWidth = containerWidth * 0.8; // 80% max
        
        let newWidth = startWidth + deltaX;
        newWidth = Math.max(minWidth, Math.min(newWidth, maxWidth));
        
        setPdfPanelWidth(newWidth);
    };

    const handleUp = () => {
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('mouseup', handleUp);
        handleFitToWidth();
    };
    
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
};


  useEffect(() => {
    const htmlElement = document.documentElement;
    const themeClasses = Array.from(htmlElement.classList).filter(cls => cls.startsWith('theme-'));
    htmlElement.classList.remove(...themeClasses);
    if (gamification.state.activeTheme) {
      htmlElement.classList.add(gamification.state.activeTheme);
    }
    if (!htmlElement.classList.contains('dark')) {
        htmlElement.classList.add('dark');
    }
  }, [gamification.state.activeTheme]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    if (renderTaskRef.current) renderTaskRef.current.cancel();
    setIsRenderingPage(true);

    const render = async () => {
        try {
            const page = await pdfDoc.getPage(currentPage);
            const viewport = page.getViewport({ scale });
            const canvas = canvasRef.current;
            if (!canvas) return;
            const context = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            if (context) {
                const task = page.render({ canvasContext: context, viewport: viewport });
                renderTaskRef.current = task;
                await task.promise;
                renderTaskRef.current = null;
                if (pdfIdentifier) gamification.logPageRead(pdfIdentifier, currentPage, totalPages);
            }
        } catch (err: any) {
            if (err.name !== 'RenderingCancelledException') {
              console.error("Error rendering page", err);
              setError("Não foi possível renderizar a página do PDF.");
            }
        } finally {
            setIsRenderingPage(false);
        }
    };
    render();
    return () => { if (renderTaskRef.current) renderTaskRef.current.cancel(); };
  }, [pdfDoc, currentPage, scale, pdfIdentifier, totalPages, gamification.logPageRead]);

  const handleFileChange = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setStudyGoal(null);
    setSessionTimer({ isRunning: false, seconds: 0 });
    setInitialStudyTime(0);

    const selectedFile = event.target.files?.[0];
    if (selectedFile && selectedFile.type === 'application/pdf') {
        try {
            const identifier = getPDFIdentifier(selectedFile);
            const savedState = allProgress[identifier];

            setInitialStudyTime(savedState?.studyTimeInSeconds || 0);
            setSessionErrors( (savedState?.sessionDate && isToday(new Date(savedState.sessionDate))) ? (savedState.sessionErrors || []) : []);
            const arrayBuffer = await selectedFile.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
            
            setFile(selectedFile);
            setFileName(selectedFile.name);
            setQuestionsByPage(savedState?.questionsByPage || {});
            setScale(savedState?.scale || 1.0);
            setTotalPages(pdf.numPages);
            setCurrentPage(savedState?.currentPage || 1);
            setPdfIdentifier(identifier);
            setPdfDoc(pdf);
        } catch (e) {
            console.error("Error loading PDF", e);
            setError("Não foi possível carregar o arquivo PDF. Pode estar corrompido ou em um formato não suportado.");
            setPdfDoc(null);
        }
    } else if (selectedFile) {
        setError('Por favor, selecione um arquivo PDF válido.');
    }
    if(event.target) event.target.value = ''; // Reset file input
  }, [allProgress]);

  useEffect(() => {
    if (pdfIdentifier && pdfDoc) {
      const pagesCompleted = Object.keys(questionsByPage).filter(key => questionsByPage[key]?.length > 0).length;
      const questionsAnswered = Object.values(questionsByPage).flat().filter(q => q.userAnswer).length;
      const flashcardsCreated = Object.values(questionsByPage).flat().filter(q => q.flashcard).length;
      const studyTimeInSeconds = initialStudyTime + sessionTimer.seconds;
      
      const newProgressForFile: ProgressData = {
        fileName, totalPages, currentPage, scale, questionsByPage, sessionErrors, sessionDate: new Date().toISOString(),
        studyTimeInSeconds,
        pagesCompleted,
        questionsAnswered,
        flashcardsCreated,
      };
      const updatedProgress = { ...allProgress, [pdfIdentifier]: newProgressForFile };
      saveAllProgress(updatedProgress);
      setAllProgress(updatedProgress);
    }
  }, [pdfIdentifier, fileName, totalPages, currentPage, scale, questionsByPage, pdfDoc, sessionErrors, initialStudyTime, sessionTimer.seconds]);

  const extractTextFromCurrentPage = useCallback(async (): Promise<string> => {
    if (!pdfDoc) throw new Error("PDF não carregado.");
    const page = await pdfDoc.getPage(currentPage);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map((s: any) => s.str).join(' ');
    if (pageText.trim().length < 50) throw new Error("Não foi possível extrair texto suficiente desta página para gerar questões.");
    return pageText;
  }, [pdfDoc, currentPage]);

  const questionsCacheKey = `${currentPage}-${boardStyle}`;
  const currentQuestions = questionsByPage[questionsCacheKey] || [];

  const handleGenerateClick = useCallback(async (isRegenerating = false) => {
    if (!pdfDoc || !pdfIdentifier) { setError('Por favor, carregue um arquivo PDF primeiro.'); return; }
    if (!isRegenerating) gamification.logPageCompleted(pdfIdentifier, currentPage);
    
    setIsGeneratingQuestions(true);
    setError(null);
    try {
      const pageText = await extractTextFromCurrentPage();
      const existingQuestions = isRegenerating ? (questionsByPage[questionsCacheKey] || []) : [];
      const newQuestions = await generateQuestions(pageText, boardStyle, numQuestions, existingQuestions);
      setQuestionsByPage(prev => ({ ...prev, [questionsCacheKey]: [...existingQuestions, ...newQuestions] }));
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Ocorreu um erro desconhecido.');
    } finally {
      setIsGeneratingQuestions(false);
    }
  }, [pdfDoc, pdfIdentifier, currentPage, boardStyle, extractTextFromCurrentPage, questionsCacheKey, numQuestions, questionsByPage, gamification.logPageCompleted]);

  // Helper to check for correct answer
  const isCorrectAnswer = (userAnswer: string | undefined, correctAnswer: string): boolean => {
    if (!userAnswer) return false;
    const cleanedUserAnswer = userAnswer.trim().toLowerCase();
    const cleanedCorrectAnswer = correctAnswer.trim().toLowerCase();
    if (cleanedUserAnswer === cleanedCorrectAnswer) return true;
    return (cleanedUserAnswer === 'certo' && cleanedCorrectAnswer === 'correto') || 
            (cleanedUserAnswer === 'correto' && cleanedCorrectAnswer === 'certo');
  };

  const handleAnswerQuestion = (questionIndex: number, answer: string, answerTimeInMs: number) => {
    const question = currentQuestions[questionIndex];
    if (!question || question.userAnswer) return;

    const isCorrect = isCorrectAnswer(answer, question.correct_answer);

    playSound(isCorrect ? CORRECT_ANSWER_SOUND_URL : INCORRECT_ANSWER_SOUND_URL);
    gamification.logAnswer(isCorrect, answerTimeInMs);
    
    if (!isCorrect) {
      setSessionErrors(prevErrors => {
          if (!prevErrors.some(err => err.question_text === question.question_text)) return [...prevErrors, question];
          return prevErrors;
      });
    }
    setQuestionsByPage(prev => {
        const pageQuestions = [...(prev[questionsCacheKey] || [])];
        pageQuestions[questionIndex] = { ...pageQuestions[questionIndex], userAnswer: answer };
        
        // Check if all questions for this page are answered
        const allAnswered = pageQuestions.every(q => q.userAnswer);
        if (allAnswered) {
          gamification.logQuestionSessionCompleted(pageQuestions);
        }

        return { ...prev, [questionsCacheKey]: pageQuestions };
    });
  };

  const handleReviewMistakes = useCallback(async () => {
    if (sessionErrors.length === 0 || !pdfIdentifier) return;
    setIsReviewing(true);
    setError(null);
    try {
        const reviewPromises = sessionErrors.map(errorQuestion => 
            generateQuestions(errorQuestion.justification_anchor, boardStyle, 1, [errorQuestion])
            .catch(err => { console.error(`Failed to generate review question`, err); return []; })
        );
        const newReviewQuestions = (await Promise.all(reviewPromises)).flat();

        if (newReviewQuestions.length > 0) {
            setQuestionsByPage(prev => ({ ...prev, [questionsCacheKey]: [...(prev[questionsCacheKey] || []), ...newReviewQuestions] }));
        }
        setSessionErrors([]);
    } catch (err) {
      console.error("Error during mistake review:", err);
      setError(err instanceof Error ? err.message : "Ocorreu um erro ao gerar a revisão.");
    } finally {
      setIsReviewing(false);
    }
  }, [sessionErrors, boardStyle, pdfIdentifier, questionsCacheKey]);

  const handleGenerateFlashcard = useCallback(async (questionIndex: number) => {
    const pageQuestions = questionsByPage[questionsCacheKey] || [];
    const question = pageQuestions[questionIndex];
    if (!question || question.flashcard || question.isGeneratingFlashcard) return;

    setQuestionsByPage(prev => {
      const q = [...(prev[questionsCacheKey] || [])]; q[questionIndex] = { ...q[questionIndex], isGeneratingFlashcard: true };
      return { ...prev, [questionsCacheKey]: q };
    });
    try {
      const flashcard = await generateFlashcard(question.question_text, question.justification_anchor);
      setQuestionsByPage(prev => {
        const q = [...(prev[questionsCacheKey] || [])]; q[questionIndex] = { ...q[questionIndex], flashcard, isGeneratingFlashcard: false };
        return { ...prev, [questionsCacheKey]: q };
      });
      gamification.addToast('Flashcard criado com sucesso!', '⚡');
    } catch (err) {
      console.error("Failed to generate flashcard", err);
      gamification.addToast(err instanceof Error ? `Falha: ${err.message}` : 'Falha ao gerar flashcard.', '❌');
      setQuestionsByPage(prev => {
        const q = [...(prev[questionsCacheKey] || [])]; q[questionIndex] = { ...q[questionIndex], isGeneratingFlashcard: false };
        return { ...prev, [questionsCacheKey]: q };
      });
    }
  }, [questionsCacheKey, questionsByPage, gamification.addToast]);

  const handleExplainPageClick = useCallback(async () => {
    if (!pdfDoc) return;
    
    setIsExplanationModalOpen(true);
    setIsGeneratingExplanation(true);
    setExplanationText(null);
    setExplanationError(null);

    try {
        const pageText = await extractTextFromCurrentPage();
        const simpleExplanation = await generateSimpleExplanation(pageText);
        setExplanationText(simpleExplanation);
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Ocorreu um erro desconhecido.';
        console.error("Error generating explanation:", err);
        setExplanationError(errorMessage);
    } finally {
        setIsGeneratingExplanation(false);
    }
  }, [pdfDoc, extractTextFromCurrentPage]);
  
  const handleShowSuggestionsClick = useCallback(async () => {
    setIsSuggestionsModalOpen(true);
    setIsGeneratingSuggestions(true);
    setSuggestionsText(null);
    setSuggestionsError(null);

    try {
        const incorrectQuestions = currentQuestions.filter(
            q => q.userAnswer && !isCorrectAnswer(q.userAnswer, q.correct_answer)
        );

        if (incorrectQuestions.length > 0) {
            const suggestions = await generateStudySuggestions(incorrectQuestions);
            setSuggestionsText(suggestions);
        }
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Ocorreu um erro desconhecido.';
        console.error("Error generating suggestions:", err);
        setSuggestionsError(errorMessage);
    } finally {
        setIsGeneratingSuggestions(false);
    }
  }, [currentQuestions]);

  const handleSetStudyGoal = (type: 'pages' | 'questions' | 'time', target: number) => {
    let initialValue = 0;
    if (type === 'pages') initialValue = currentPage;
    else if (type === 'questions') initialValue = gamification.state.questionsAnsweredThisSession;
    else if (type === 'time') initialValue = sessionTimer.seconds;

    setStudyGoal({ type, target, initialValue, isActive: true });
    setIsStudyGoalModalOpen(false);
    gamification.addToast('Nova meta de estudo definida!', '🎯');
  };

  const handleShowSessionStats = (activity: ProgressData) => {
    setSelectedActivityStats(activity);
    setIsSessionStatsModalOpen(true);
  };

  const handlePlayPauseTimer = () => {
    setSessionTimer(prev => ({ ...prev, isRunning: !prev.isRunning }));
  };
  
  const handleCreateMockExam = useCallback(async (startPage: number, endPage: number) => {
    if (!pdfDoc) return;
    setIsMockExamSetupOpen(false);
    setIsMockExamVisible(true);
    setIsGeneratingMockExam(true);
    setMockExamError(null);
    setMockExamQuestions([]);

    try {
        let combinedText = '';
        const promises = [];
        for (let i = startPage; i <= endPage; i++) {
            promises.push(pdfDoc.getPage(i));
        }
        
        const pages = await Promise.all(promises);
        const textPromises = pages.map((page: any) => page.getTextContent());
        const textContents = await Promise.all(textPromises);
        
        textContents.forEach((textContent: any) => {
            combinedText += textContent.items.map((s: any) => s.str).join(' ') + '\n\n';
        });

        if (combinedText.trim().length < 100) {
            throw new Error('Texto insuficiente no intervalo de páginas selecionado para gerar um simulado.');
        }
        
        const questionsToGenerate = 50;

        const newQuestions = await generateQuestions(combinedText, boardStyle, questionsToGenerate);
        setMockExamQuestions(newQuestions);

    } catch (err) {
        setMockExamError(err instanceof Error ? err.message : 'Ocorreu um erro desconhecido ao criar o simulado.');
    } finally {
        setIsGeneratingMockExam(false);
    }
  }, [pdfDoc, boardStyle]);


  const goToPreviousPage = () => setCurrentPage(prev => Math.max(1, prev - 1));
  const goToNextPage = () => setCurrentPage(prev => Math.min(totalPages, prev + 1));
  const handleZoomIn = () => setScale(prev => prev + 0.25);
  const handleZoomOut = () => setScale(prev => Math.max(0.25, prev - 0.25));

  const allQuestionsAnswered = currentQuestions.length > 0 && currentQuestions.every(q => q.userAnswer);
  const hasErrors = allQuestionsAnswered && currentQuestions.some(q => !isCorrectAnswer(q.userAnswer, q.correct_answer));
  
  return (
    <div className="fixed inset-0 font-sans">
        <input type="file" accept="application/pdf" onChange={handleFileChange} className="hidden" ref={fileInputRef} />
        <ToastNotification toasts={gamification.toasts} />
        <StatsModal 
          isOpen={isStatsModalOpen} 
          onClose={() => setIsStatsModalOpen(false)}
          gamificationState={gamification.state}
          onPurchaseTheme={gamification.purchaseTheme as (item: ShopItem) => void}
          onSelectTheme={gamification.setActiveTheme}
        />
        <ExplanationModal
          isOpen={isExplanationModalOpen}
          onClose={() => setIsExplanationModalOpen(false)}
          explanation={explanationText}
          isLoading={isGeneratingExplanation}
          error={explanationError}
        />
        <SuggestionsModal
          isOpen={isSuggestionsModalOpen}
          onClose={() => setIsSuggestionsModalOpen(false)}
          suggestions={suggestionsText}
          isLoading={isGeneratingSuggestions}
          error={suggestionsError}
        />
        <StudyGoalModal 
          isOpen={isStudyGoalModalOpen}
          onClose={() => setIsStudyGoalModalOpen(false)}
          onSetGoal={handleSetStudyGoal}
          currentGoal={studyGoal}
        />
        <GoalCompletionModal 
          isOpen={isGoalCompletionModalOpen}
          onClose={() => setIsGoalCompletionModalOpen(false)}
          goal={studyGoal}
          reward={{xp: REWARDS.GOAL_COMPLETED.xp, tokens: REWARDS.GOAL_COMPLETED.tokens }}
        />
        <SessionStatsModal 
            isOpen={isSessionStatsModalOpen}
            onClose={() => setIsSessionStatsModalOpen(false)}
            stats={selectedActivityStats}
        />
        {pdfDoc && (
          <>
            <MockExamSetupModal
              isOpen={isMockExamSetupOpen}
              onClose={() => setIsMockExamSetupOpen(false)}
              onSubmit={handleCreateMockExam}
              totalPages={totalPages}
            />
            <MockExamWindow
              isVisible={isMockExamVisible}
              onClose={() => setIsMockExamVisible(false)}
              isLoading={isGeneratingMockExam}
              questions={mockExamQuestions}
              error={mockExamError}
            />
          </>
        )}


        <div className="w-full h-full bg-bg-primary flex flex-col overflow-hidden text-text-primary">
            <MenuBar onOpenFile={() => fileInputRef.current?.click()} />
            {pdfDoc && <Toolbar 
              boardStyle={boardStyle} setBoardStyle={setBoardStyle}
              currentPage={currentPage} totalPages={totalPages} goToPreviousPage={goToPreviousPage} goToNextPage={goToNextPage}
              sessionErrors={sessionErrors} handleReviewMistakes={handleReviewMistakes} isGeneratingQuestions={isGeneratingQuestions} isReviewing={isReviewing}
              scale={scale} handleZoomOut={handleZoomOut} handleZoomIn={handleZoomIn} handleFitToWidth={handleFitToWidth}
              onOpenGoalModal={() => setIsStudyGoalModalOpen(true)}
              onOpenMockExamSetup={() => setIsMockExamSetupOpen(true)}
              sessionTimer={sessionTimer}
              onPlayPauseTimer={handlePlayPauseTimer}
              studyGoal={studyGoal}
            />}
            
            <main ref={mainContainerRef} className="flex-grow flex flex-col overflow-hidden bg-black/20">
              {!pdfDoc ? (
                  <WelcomeScreen onOpenFile={() => fileInputRef.current?.click()} error={error} activities={Object.values(allProgress)} onShowStats={handleShowSessionStats} />
              ) : (
                <div className="flex-grow flex overflow-hidden">
                    <div 
                      ref={canvasContainerRef} 
                      className="relative bg-black/30 overflow-auto flex justify-center items-start p-2 sm:p-4 flex-shrink-0 h-full"
                      style={{ width: pdfPanelWidth ? `${pdfPanelWidth}px` : '60%' }}
                    >
                      {isRenderingPage && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-sm z-10">
                              <div className="w-10 h-10 border-4 border-accent-primary border-solid rounded-full animate-spin border-t-transparent"></div>
                          </div>
                      )}
                      <canvas ref={canvasRef} className={`shadow-lg transition-opacity duration-300 ${isRenderingPage ? 'opacity-30' : 'opacity-100'}`} />
                    </div>

                    <ResizeHandle onMouseDown={handleResizeMouseDown} />

                    <div className="flex-grow flex flex-col overflow-hidden">
                       <div className="bg-bg-secondary p-4 space-y-3 text-center flex-shrink-0 border-b border-border-color/50">
                          <div className="flex justify-center items-center gap-4 flex-wrap">
                              <div className="flex items-center gap-2">
                                <label htmlFor="num-questions" className="font-medium text-sm text-text-secondary">Questões:</label>
                                <select id="num-questions" value={numQuestions} onChange={(e) => setNumQuestions(Number(e.target.value))} disabled={isGeneratingQuestions || isReviewing} className="p-2 text-sm bg-bg-tertiary text-text-primary border border-border-color rounded-md focus:ring-2 focus:ring-accent-primary focus:border-accent-primary transition disabled:opacity-70">
                                  {[1,2,3,4,5,7,10].map(n => <option key={n} value={n}>{n}</option>)}
                                </select>
                              </div>
                              <button onClick={() => handleGenerateClick(false)} disabled={isGeneratingQuestions || currentQuestions.length > 0 || isReviewing} className="inline-flex items-center justify-center px-6 py-2 bg-gradient-to-r from-accent-gradient-from to-accent-gradient-to text-white font-bold text-sm rounded-md hover:from-accent-gradient-from/80 hover:to-accent-gradient-to/80 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-bg-primary focus:ring-accent-primary disabled:from-bg-tertiary disabled:to-bg-interactive disabled:cursor-not-allowed transition-all duration-200 ease-in-out transform hover:scale-105 disabled:scale-100">
                                <BrainIcon className="w-5 h-5 mr-2" />
                                {currentQuestions.length > 0 ? 'Questões Geradas' : 'Página Concluída: Gerar Questões'}
                              </button>
                          </div>
                        </div>
                        
                        <div className="overflow-y-auto flex-grow p-4 space-y-6">
                            {error && !isGeneratingQuestions && (
                                <div className="bg-accent-error/20 border border-accent-error text-accent-error p-3 rounded-md text-left text-xs" role="alert">
                                <p className="font-bold">Erro</p>
                                <p>{error}</p>
                                </div>
                            )}

                            {(isGeneratingQuestions || isReviewing) && <Loader message={isReviewing ? 'Revisando seus erros...' : 'Gerando questões...'} />}
                            
                            {currentQuestions.length > 0 && (
                            <div className="space-y-4 animate-fade-in">
                                {currentQuestions.map((q, index) => (
                                    <QuestionCard key={`${currentPage}-${boardStyle}-${q.question_text.slice(0, 10)}-${index}`} question={q} index={index} onAnswer={(answer, time) => handleAnswerQuestion(index, answer, time)} onGenerateFlashcard={() => handleGenerateFlashcard(index)} />
                                ))}
                                <div className="pt-4 text-center flex flex-wrap items-center justify-center gap-4">
                                  <button onClick={() => handleGenerateClick(true)} disabled={isGeneratingQuestions || isReviewing} className="inline-flex items-center justify-center px-5 py-2 bg-accent-secondary text-white font-bold text-sm rounded-md hover:bg-accent-secondary/80 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-bg-primary focus:ring-accent-secondary disabled:bg-bg-tertiary disabled:cursor-not-allowed transition-transform duration-200 ease-in-out transform hover:scale-105 disabled:scale-100">
                                      <BrainIcon className="w-4 h-4 mr-2" />
                                      {isGeneratingQuestions ? 'Gerando mais...' : 'Quero outras questões'}
                                  </button>
                                  {hasErrors && (
                                      <button
                                          onClick={handleShowSuggestionsClick}
                                          disabled={isGeneratingSuggestions}
                                          className="inline-flex items-center justify-center px-5 py-2 border-2 border-yellow-500 text-yellow-500 font-bold text-sm rounded-md hover:bg-yellow-500/10 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-bg-primary focus:ring-yellow-500 disabled:opacity-50 disabled:cursor-wait transition-all duration-200 ease-in-out transform hover:scale-105 disabled:scale-100"
                                      >
                                          <LightBulbIcon className="w-5 h-5 mr-2" />
                                          {isGeneratingSuggestions ? 'Analisando...' : 'Ver Sugestões'}
                                      </button>
                                  )}
                                  <button
                                    onClick={handleExplainPageClick}
                                    disabled={isGeneratingExplanation}
                                    className="inline-flex items-center justify-center px-5 py-2 border-2 border-accent-primary text-accent-primary font-bold text-sm rounded-md hover:bg-accent-primary/10 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-bg-primary focus:ring-accent-primary disabled:opacity-50 disabled:cursor-wait transition-all duration-200 ease-in-out transform hover:scale-105 disabled:scale-100"
                                  >
                                    <QuestionMarkCircleIcon className="w-5 h-5 mr-2" />
                                    {isGeneratingExplanation ? 'Explicando...' : 'Não entendi essa página'}
                                  </button>
                                </div>
                            </div>
                            )}
                        </div>
                    </div>
                </div>
              )}
            </main>
            
            {pdfDoc && <StatusBar fileName={fileName} onOpenStats={() => setIsStatsModalOpen(true)} tokens={gamification.state.tokens} />}
        </div>
    </div>
  );
};

export default App;