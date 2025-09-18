import React, { useState, useEffect, useRef } from 'react';
import type { Message, University } from './types';
import { getUniversityRecommendation } from './services/geminiService';
import ChatMessage from './components/ChatMessage';
import MCQOptions from './components/MCQOptions';
import ResultReveal from './components/ResultReveal';
import TypingIndicator from './components/TypingIndicator';
import BotIcon from './components/icons/BotIcon';
import ChatInput from './components/ChatInput';

// Fixed Q&A content
const QA_STEPS = {
  priority: {
    question: "Got it. What's the single most important factor in your decision?",
    options: ["Career Opportunities", "Academic Reputation", "Student Life & Culture"],
  },
  budget: {
    question: "What's your approximate annual budget for tuition and living costs?",
    options: [
      "On a strict budget",
      "Looking for the best value for money",
      "Budget is not a primary concern"
    ],
  },
  campus: {
    question: "Which campus environment do you prefer?",
    options: ['City-Integrated: Part of the urban buzz', 'Campus-Based: A self-contained community', 'Historic/Collegiate: A traditional setting'],
  },
  learningStyle: {
    question: "What's your preferred learning style?",
    options: ['Exam-Focused & Theoretical', 'Project-Based & Practical', 'Mix of Both'],
  },
  internationalFocus: {
    question: "How important is an international focus (diverse student body, study abroad options)?",
    options: ['Very Important', 'Somewhat Important', 'Not a Priority'],
  },
  environment: {
    question: "In a few words, what's your ideal learning environment?",
  },
  analyzing: {
    message: "Thank you. Analyzing thousands of data points to find your perfect match...",
  }
};

type QaStep = 'location' | 'studyPreference' | 'initial' | 'priority' | 'budget' | 'campus' | 'learningStyle' | 'internationalFocus' | 'environment' | 'analyzing' | 'done';

function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'initial-welcome',
      role: 'model',
      content: "Welcome to Unifind AI. To start, where in the world are you right now?",
    }
  ]);
  const [userAnswers, setUserAnswers] = useState({
    location: '',
    studyPreference: '',
    initial: '',
    priority: '',
    budget: '',
    campus: '',
    learningStyle: '',
    internationalFocus: '',
    environment: '',
  });
  const [qaStep, setQaStep] = useState<QaStep>('location');
  const [isLoading, setIsLoading] = useState(false);
  const [finalResult, setFinalResult] = useState<University | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, finalResult]);

  // Trigger analysis only when the final answer is given and the step is 'analyzing'
  useEffect(() => {
    if (qaStep === 'analyzing' && userAnswers.environment) {
      triggerAnalysis(userAnswers);
    }
  }, [qaStep, userAnswers]);


  const addMessage = (role: 'user' | 'model', content: string) => {
    setMessages(prev => [...prev, { id: Date.now().toString(), role, content }]);
  };

  const advanceToNextMCQ = (nextStep: QaStep, question: string) => {
    setTimeout(() => {
      addMessage('model', question);
      setQaStep(nextStep);
    }, 600);
  };

  const handleUserSubmission = (step: keyof typeof userAnswers, value: string, nextStep: QaStep, nextQuestion?: string) => {
    addMessage('user', value);
    setUserAnswers(prev => ({ ...prev, [step]: value }));
    if (nextQuestion) {
      advanceToNextMCQ(nextStep, nextQuestion);
    } else {
      setQaStep(nextStep);
    }
  };

  const handleTextInputSubmit = (text: string) => {
    switch (qaStep) {
      case 'location':
        handleUserSubmission('location', text, 'studyPreference');
        break;
      case 'initial':
        // **FIX:** After this, we go to the first MCQ
        handleUserSubmission('initial', text, 'priority', QA_STEPS.priority.question);
        break;
      case 'environment':
        handleUserSubmission('environment', text, 'analyzing');
        break;
    }
  };

  const handleMCQSelect = (step: keyof typeof userAnswers, value: string) => {
    const stepOrder: QaStep[] = ['studyPreference', 'priority', 'budget', 'campus', 'learningStyle', 'internationalFocus'];
    const currentStepIndex = stepOrder.indexOf(step as QaStep);
    const nextStepName = stepOrder[currentStepIndex + 1];

    if (nextStepName) {
      // @ts-ignore - This is safe as we know the next step exists
      const nextQuestion = QA_STEPS[nextStepName].question;
      handleUserSubmission(step, value, nextStepName, nextQuestion);
    } else {
      // This was the last MCQ, move to the final open question
      handleUserSubmission(step, value, 'environment', QA_STEPS.environment.question);
    }
  };

  const triggerAnalysis = async (answers: typeof userAnswers) => {
    setTimeout(() => {
      addMessage('model', QA_STEPS.analyzing.message);
      setIsLoading(true);
    }, 500);

    const comprehensivePrompt = `
      User's Current Location: "${answers.location}"
      Study Preference: "${answers.studyPreference}"
      Initial User Query: "${answers.initial}"
      Most Important Factor: "${answers.priority}"
      Annual Budget: "${answers.budget}"
      Campus Environment: "${answers.campus}"
      Preferred Learning Style: "${answers.learningStyle}"
      Importance of International Focus: "${answers.internationalFocus}"
      Ideal Learning Environment: "${answers.environment}"
    `;

    try {
      const result = await getUniversityRecommendation(comprehensivePrompt.trim());

      // --- START OF CORRECTED CODE ---
      // **THE FIX IS HERE:** The new SDK uses response.response.text() to get the text.
      const responseText = result.response.text();
      // --- END OF CORRECTED CODE ---

      let jsonString = responseText.trim();
      if (jsonString.startsWith('```json') && jsonString.endsWith('```')) {
        jsonString = jsonString.slice(7, -3).trim();
      }

      const parsed = JSON.parse(jsonString);

      if (parsed.type === 'result' && parsed.payload) {
        setFinalResult(parsed.payload);
        addMessage('model', "After a deep analysis, I've found the perfect university for you!");
      } else {
        throw new Error('Invalid response format received from AI.');
      }
    } catch (error) {
      console.error("Error during analysis:", error);
      const errorMessage = "Sorry, I encountered an error during the analysis. Please try refreshing the page to start over.";
      addMessage('model', errorMessage);
    } finally {
      setIsLoading(false);
      setQaStep('done');
    }
  };

  const getPlaceholder = () => {
    switch (qaStep) {
      case 'location': return "e.g., 'United Kingdom' or 'Brazil'";
      case 'initial': return "e.g., 'A business degree' or 'Computer Science'";
      case 'environment': return "e.g., 'collaborative and project-based'";
      default: return "";
    }
  };

  const shouldShowMCQ = (step: QaStep) => qaStep === step && !isLoading;

  return (
    <div className="bg-gray-100 dark:bg-gray-900 h-screen flex flex-col">
      <header className="bg-white dark:bg-gray-800 shadow-md p-4 flex-shrink-0">
        <h1 className="text-2xl font-bold text-center text-gray-800 dark:text-white">Unifind AI</h1>
      </header>

      <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
        <div className="max-w-3xl mx-auto space-y-6">
          {messages.map((msg) => (
            <ChatMessage key={msg.id} message={msg} />
          ))}

          {shouldShowMCQ('studyPreference') && userAnswers.location && (
            <MCQOptions
              question="Great! And are you planning to study..."
              options={[`In my home country (${userAnswers.location})`, 'Abroad']}
              onOptionSelect={(value) => {
                // **FIX:** This logic correctly sets the next step to ask for the subject.
                handleUserSubmission('studyPreference', value, 'initial', "Understood. Now, what subject are you interested in?");
              }}
            />
          )}

          {shouldShowMCQ('priority') && (
             <MCQOptions
              question={QA_STEPS.priority.question}
              options={QA_STEPS.priority.options}
              onOptionSelect={(value) => handleMCQSelect('priority', value)}
            />
          )}

          {shouldShowMCQ('budget') && (
             <MCQOptions
              question={QA_STEPS.budget.question}
              options={QA_STEPS.budget.options}
              onOptionSelect={(value) => handleMCQSelect('budget', value)}
            />
          )}

          {shouldShowMCQ('campus') && (
             <MCQOptions
              question={QA_STEPS.campus.question}
              options={QA_STEPS.campus.options}
              onOptionSelect={(value) => handleMCQSelect('campus', value)}
            />
          )}

          {shouldShowMCQ('learningStyle') && (
             <MCQOptions
              question={QA_STEPS.learningStyle.question}
              options={QA_STEPS.learningStyle.options}
              onOptionSelect={(value) => handleMCQSelect('learningStyle', value)}
            />
          )}

          {shouldShowMCQ('internationalFocus') && (
             <MCQOptions
              question={QA_STEPS.internationalFocus.question}
              options={QA_STEPS.internationalFocus.options}
              onOptionSelect={(value) => handleMCQSelect('internationalFocus', value)}
            />
          )}

          {isLoading && (
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center bg-indigo-500">
                <BotIcon className="w-6 h-6 text-white" />
              </div>
              <div className="bg-white dark:bg-gray-800 rounded-2xl px-5 py-4 shadow-md w-full flex items-center space-x-4">
                 <TypingIndicator />
              </div>
            </div>
          )}

          {finalResult && qaStep === 'done' && (
            <ResultReveal result={finalResult} />
          )}

          <div ref={chatEndRef} />
        </div>
      </main>

      {(qaStep === 'location' || qaStep === 'initial' || qaStep === 'environment') && (
        <ChatInput
          onSendMessage={handleTextInputSubmit}
          placeholder={getPlaceholder()}
          disabled={isLoading}
        />
      )}
    </div>
  );
}

export default App;
