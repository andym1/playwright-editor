import { useEffect, useState } from 'react';
import type { TestStep } from './App';

interface BrowserPreviewProps {
  url: string;
  currentStep: number;
  steps: TestStep[];
  isPlaying: boolean;
  onStepComplete: () => void;
  sessionId: string | null;
  onSessionStart: (sessionId: string) => void;
}

const API_BASE = 'http://localhost:3001/api';

export function BrowserPreview({
  url,
  currentStep,
  steps,
  isPlaying,
  onStepComplete,
  sessionId,
  onSessionStart
}: BrowserPreviewProps) {
  const [status, setStatus] = useState<string>('Ready');
  const [error, setError] = useState<string>('');
  const [screenshot, setScreenshot] = useState<string>('');
  const [isInitializing, setIsInitializing] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [lastExecutedStep, setLastExecutedStep] = useState<number>(-1);

  // Initialize session when preview is first shown
  useEffect(() => {
    if (!sessionId && !isInitializing) {
      initializeSession();
    }
  }, [sessionId]);

  // Execute step when currentStep changes
  useEffect(() => {
    if (sessionId && currentStep >= 0 && currentStep < steps.length && !isExecuting && currentStep !== lastExecutedStep) {
      executeStep(steps[currentStep]);
    }
  }, [currentStep, sessionId]);

  const initializeSession = async () => {
    setIsInitializing(true);
    setStatus('Starting Playwright browser...');

    try {
      const response = await fetch(`${API_BASE}/session/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      const data = await response.json();

      if (data.success) {
        onSessionStart(data.sessionId);
        setStatus('Browser ready');
      } else {
        setError(`Failed to start session: ${data.error}`);
      }
    } catch (err) {
      setError(`Failed to connect to Playwright server: ${(err as Error).message}`);
      setStatus('Error - Is the server running?');
    } finally {
      setIsInitializing(false);
    }
  };

  const executeStep = async (step: TestStep) => {
    if (!sessionId) {
      setError('No active session');
      return;
    }

    if (isExecuting) {
      console.log('Already executing a step, skipping...');
      return;
    }

    setIsExecuting(true);
    setError('');
    setStatus(`Executing ${step.type}...`);

    try {
      // Convert our step format to backend format
      const backendStep = convertStepToBackendFormat(step);

      const response = await fetch(`${API_BASE}/session/${sessionId}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step: backendStep })
      });

      const result = await response.json();

      if (result.success) {
        setStatus(result.status);
        if (result.screenshot) {
          setScreenshot(result.screenshot);
        }
        setLastExecutedStep(currentStep);
        // Wait a bit before completing to show the result
        await delay(300);
        // Only auto-advance if we're in play mode
        if (isPlaying) {
          onStepComplete();
        }
      } else {
        setError(result.error || 'Execution failed');
        setStatus('Error occurred');
      }
    } catch (err) {
      setError(`Error: ${(err as Error).message}`);
      setStatus('Error occurred');
    } finally {
      setIsExecuting(false);
    }
  };

  const convertStepToBackendFormat = (step: TestStep): any => {
    const backendStep: any = {
      type: step.type
    };

    switch (step.type) {
      case 'goto':
        backendStep.url = step.value;
        break;

      case 'click':
      case 'fill':
        if (step.selector?.type === 'role') {
          backendStep.role = step.selector.role;
          backendStep.name = step.selector.name;
          if (step.selector.level) {
            backendStep.level = step.selector.level;
          }
        }
        if (step.type === 'fill') {
          backendStep.value = step.value;
        }
        break;

      case 'expect':
        if (step.selector?.type === 'text') {
          backendStep.selectorType = 'By Text';
          backendStep.text = step.selector.name;
        } else if (step.selector?.type === 'role') {
          backendStep.selectorType = 'By Role';
          backendStep.role = step.selector.role;
          backendStep.name = step.selector.name;
          if (step.selector.level) {
            backendStep.level = step.selector.level;
          }
        }
        backendStep.assertion = step.action || 'toBeVisible';
        break;
    }

    return backendStep;
  };

  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      background: 'white',
      borderLeft: '2px solid #ddd'
    }}>
      <div style={{
        padding: '15px',
        background: '#f5f5f5',
        borderBottom: '2px solid #ddd'
      }}>
        <h3 style={{ margin: '0 0 10px 0' }}>Live Playwright Browser</h3>
        <div style={{
          fontSize: '13px',
          color: error ? '#f44336' : '#666',
          marginBottom: '5px'
        }}>
          {error || status}
        </div>
        {currentStep >= 0 && currentStep < steps.length && (
          <div style={{
            fontSize: '12px',
            color: '#2196F3',
            fontWeight: 'bold'
          }}>
            Step {currentStep + 1} of {steps.length}
          </div>
        )}
        {sessionId && (
          <div style={{
            fontSize: '11px',
            color: '#4caf50',
            marginTop: '5px'
          }}>
            ✓ Connected to Playwright
          </div>
        )}
      </div>

      <div style={{ flex: 1, position: 'relative', background: '#000', overflow: 'auto' }}>
        {screenshot ? (
          <img
            src={screenshot}
            alt="Browser screenshot"
            style={{
              width: '100%',
              height: 'auto',
              display: 'block'
            }}
          />
        ) : (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            color: '#999',
            fontSize: '14px',
            background: '#fafafa'
          }}>
            {isInitializing ? 'Starting Playwright browser...' : 'Click Play or Forward to start execution'}
          </div>
        )}
      </div>
    </div>
  );
}

