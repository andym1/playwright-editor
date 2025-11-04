import { useState, useCallback, useEffect } from 'react';
import ReactFlow, {
  type Node,
  type Edge,
  addEdge,
  type Connection,
  useNodesState,
  useEdgesState,
  Controls,
  Background,
  BackgroundVariant,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { PlaywrightParser } from './parser';
import { PlaywrightGenerator } from './generator';
import { FlowNode } from './FlowNode';
import { BrowserPreview } from './BrowserPreview';
import { ChatPanel } from './ChatPanel';
import './App.css';

// Types
export type StepType =
  | 'goto'
  | 'click'
  | 'fill'
  | 'expect'
  | 'getByRole'
  | 'getByText';

export type RoleType =
  | 'button'
  | 'textbox'
  | 'heading'
  | 'link'
  | 'checkbox'
  | 'radio'
  | 'combobox'
  | 'listbox'
  | 'option'
  | 'tab'
  | 'tabpanel';

export type TestStep = {
  id: string;
  type: StepType;
  action?: string;
  selector?: {
    type: 'role' | 'text';
    role?: RoleType;
    name?: string;
    level?: number;
  };
  value?: string;
  useTestSettings?: boolean;
  orcaSelector?: string;
  comment?: string;
};

export type PlaywrightTest = {
  name: string;
  tag?: string;
  testSettingsKey?: string;
  steps: TestStep[];
};

const nodeTypes = {
  stepNode: FlowNode,
};

function App() {
  const [test, setTest] = useState<PlaywrightTest>({
    name: '',
    tag: '',
    testSettingsKey: '',
    steps: [],
  });
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [inputCode, setInputCode] = useState('');
  const [outputCode, setOutputCode] = useState('');
  const [currentStep, setCurrentStep] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [sessionId, setSessionId] = useState<string | null>(null);

  // Version control
  const [versions, setVersions] = useState<string[]>([]);
  const [currentVersionIndex, setCurrentVersionIndex] = useState(-1);
  const [isNavigatingVersions, setIsNavigatingVersions] = useState(false);

  const parser = new PlaywrightParser();
  const generator = new PlaywrightGenerator();

  // Convert steps to nodes and edges
  const stepsToNodesAndEdges = (steps: TestStep[]) => {
    const newNodes: Node[] = steps.map((step, index) => ({
      id: step.id,
      type: 'stepNode',
      position: { x: 250, y: index * 200 + 100 },
      data: {
        step,
        stepNumber: index + 1,
        onEdit: (updatedStep: TestStep) => handleUpdateStep(index, updatedStep),
        onDelete: () => handleDeleteStep(index),
      },
    }));

    const newEdges: Edge[] = steps.slice(0, -1).map((step, index) => ({
      id: `e${step.id}-${steps[index + 1].id}`,
      source: step.id,
      target: steps[index + 1].id,
      animated: true,
    }));

    setNodes(newNodes);
    setEdges(newEdges);
  };

  // Update preview URL when steps change
  useEffect(() => {
    const gotoStep = test.steps.find(s => s.type === 'goto');
    if (gotoStep?.value) {
      setPreviewUrl(gotoStep.value);
    }
  }, [test.steps]);

  // Auto-parse when inputCode changes
  useEffect(() => {
    if (inputCode.trim() && !isNavigatingVersions) {
      try {
        const parsed = parser.parse(inputCode);
        setTest(parsed);
        stepsToNodesAndEdges(parsed.steps);
        setOutputCode('');
        setCurrentStep(-1);
        setIsPlaying(false);

        // Save as new version if it's different from the current version
        if (currentVersionIndex === -1 || versions[currentVersionIndex] !== inputCode) {
          // Remove any versions after current index (if we went back and made changes)
          const newVersions = versions.slice(0, currentVersionIndex + 1);
          newVersions.push(inputCode);
          setVersions(newVersions);
          setCurrentVersionIndex(newVersions.length - 1);
        }
      } catch (error) {
        // Silently fail - user might still be typing
        console.log('Parse error (user may still be typing):', error);
      }
    }
  }, [inputCode]);

  // Update node highlighting based on current step
  useEffect(() => {
    if (currentStep >= 0 && currentStep < test.steps.length) {
      const updatedNodes = nodes.map((node, index) => ({
        ...node,
        data: {
          ...node.data,
          isActive: index === currentStep,
        },
      }));
      setNodes(updatedNodes);
    } else {
      const updatedNodes = nodes.map(node => ({
        ...node,
        data: {
          ...node.data,
          isActive: false,
        },
      }));
      setNodes(updatedNodes);
    }
  }, [currentStep]);



  const handleOpenFile = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '*';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        try {
          const text = await file.text();
          const parsed = parser.parse(text);
          setTest(parsed);
          stepsToNodesAndEdges(parsed.steps);
          setInputCode(text); // Show the imported code in the textarea
          setOutputCode('');
          setCurrentStep(-1);
          setIsPlaying(false);
        } catch (error) {
          alert('Failed to parse test file: ' + (error as Error).message);
        }
      }
    };
    input.click();
  };

  const handleExport = () => {
    const code = generator.generate(test);
    setOutputCode(code);
  };

  const handleAddStep = () => {
    const newStep: TestStep = {
      id: `step-${Date.now()}`,
      type: 'goto',
      value: '',
    };
    const newSteps = [...test.steps, newStep];
    setTest({ ...test, steps: newSteps });
    stepsToNodesAndEdges(newSteps);
  };

  const handleUpdateStep = (index: number, updatedStep: TestStep) => {
    const newSteps = [...test.steps];
    newSteps[index] = updatedStep;
    setTest({ ...test, steps: newSteps });
    stepsToNodesAndEdges(newSteps);
  };

  const handleDeleteStep = (index: number) => {
    const newSteps = test.steps.filter((_, i) => i !== index);
    setTest({ ...test, steps: newSteps });
    stepsToNodesAndEdges(newSteps);
  };

  const handleTestUpdate = (updatedTest: PlaywrightTest) => {
    setTest(updatedTest);
    stepsToNodesAndEdges(updatedTest.steps);
    // Generate code and update the input textarea so Claude's changes are visible
    const generatedCode = generator.generate(updatedTest);
    setInputCode(generatedCode);
    setOutputCode('');
  };

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  const handleVersionBack = () => {
    if (currentVersionIndex > 0) {
      setIsNavigatingVersions(true);
      const newIndex = currentVersionIndex - 1;
      setCurrentVersionIndex(newIndex);
      setInputCode(versions[newIndex]);
      setTimeout(() => setIsNavigatingVersions(false), 100);
    }
  };

  const handleVersionForward = () => {
    if (currentVersionIndex < versions.length - 1) {
      setIsNavigatingVersions(true);
      const newIndex = currentVersionIndex + 1;
      setCurrentVersionIndex(newIndex);
      setInputCode(versions[newIndex]);
      setTimeout(() => setIsNavigatingVersions(false), 100);
    }
  };

  const handleCopyToClipboard = () => {
    navigator.clipboard.writeText(outputCode);
    alert('Code copied to clipboard!');
  };

  const handlePlay = () => {
    if (test.steps.length === 0) {
      alert('No steps to execute. Import or create a test first.');
      return;
    }
    setShowPreview(true);
    setCurrentStep(0);
    setIsPlaying(true);
  };

  const handlePause = () => {
    setIsPlaying(false);
  };

  const handleStop = async () => {
    setIsPlaying(false);
    setCurrentStep(-1);

    // Close the Playwright session
    if (sessionId) {
      try {
        await fetch(`http://localhost:3001/api/session/${sessionId}/stop`, {
          method: 'POST'
        });
        setSessionId(null);
      } catch (err) {
        console.error('Failed to stop session:', err);
      }
    }
  };

  const handleStepForward = () => {
    setShowPreview(true);
    if (currentStep === -1) {
      setCurrentStep(0);
    } else if (currentStep < test.steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleStepBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
      setIsPlaying(false);
    }
  };

  const handleStepComplete = () => {
    // Only auto-advance if we're in play mode
    if (isPlaying) {
      if (currentStep < test.steps.length - 1) {
        setCurrentStep(currentStep + 1);
      } else {
        setIsPlaying(false);
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <div style={{ padding: '15px', background: '#f5f5f5', borderBottom: '2px solid #ddd' }}>
        <h1 style={{ margin: '0 0 15px 0' }}>Playwright Visual Flow Editor</h1>

        <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            value={test.name}
            onChange={(e) => setTest({ ...test, name: e.target.value })}
            style={{ padding: '8px', width: '150px' }}
            placeholder="Test Name"
          />
          <input
            type="text"
            value={test.tag}
            onChange={(e) => setTest({ ...test, tag: e.target.value })}
            style={{ padding: '8px', width: '120px' }}
            placeholder="Tag"
          />
          <input
            type="text"
            value={test.testSettingsKey}
            onChange={(e) => setTest({ ...test, testSettingsKey: e.target.value })}
            style={{ padding: '8px', width: '150px' }}
            placeholder="TestSettings Key"
          />

          <div style={{ borderLeft: '2px solid #ccc', height: '30px', margin: '0 5px' }} />

          <button
            onClick={handlePlay}
            disabled={isPlaying}
            style={{
              padding: '8px 16px',
              backgroundColor: isPlaying ? '#ccc' : '#4CAF50',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: isPlaying ? 'not-allowed' : 'pointer',
              fontWeight: 'bold'
            }}
          >
            ▶ Play
          </button>
          <button
            onClick={handlePause}
            disabled={!isPlaying}
            style={{
              padding: '8px 16px',
              backgroundColor: !isPlaying ? '#ccc' : '#FF9800',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: !isPlaying ? 'not-allowed' : 'pointer',
              fontWeight: 'bold'
            }}
          >
            ⏸ Pause
          </button>
          <button
            onClick={handleStop}
            style={{
              padding: '8px 16px',
              backgroundColor: '#f44336',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            ⏹ Stop
          </button>
          <button
            onClick={handleStepBack}
            disabled={currentStep <= 0}
            style={{
              padding: '8px 16px',
              backgroundColor: currentStep <= 0 ? '#ccc' : '#2196F3',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: currentStep <= 0 ? 'not-allowed' : 'pointer',
              fontWeight: 'bold'
            }}
          >
            ⏮ Back
          </button>
          <button
            onClick={handleStepForward}
            disabled={currentStep >= test.steps.length - 1}
            style={{
              padding: '8px 16px',
              backgroundColor: currentStep >= test.steps.length - 1 ? '#ccc' : '#2196F3',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: currentStep >= test.steps.length - 1 ? 'not-allowed' : 'pointer',
              fontWeight: 'bold'
            }}
          >
            ⏭ Forward
          </button>

          <div style={{ borderLeft: '2px solid #ccc', height: '30px', margin: '0 5px' }} />

          <button
            onClick={() => setShowPreview(!showPreview)}
            style={{
              padding: '8px 16px',
              backgroundColor: showPreview ? '#9C27B0' : '#757575',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            {showPreview ? '👁 Hide Preview' : '👁 Show Preview'}
          </button>

          <button
            onClick={() => setShowChat(!showChat)}
            style={{
              padding: '8px 16px',
              backgroundColor: showChat ? '#673AB7' : '#757575',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            {showChat ? '💬 Hide Chat' : '💬 AI Chat'}
          </button>

          <button
            onClick={handleAddStep}
            style={{
              padding: '8px 16px',
              backgroundColor: '#4CAF50',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            + Add Step
          </button>
          <button
            onClick={handleExport}
            style={{
              padding: '8px 16px',
              backgroundColor: '#2196F3',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            Generate Code
          </button>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
              <button
                onClick={handleVersionBack}
                disabled={currentVersionIndex <= 0}
                style={{
                  padding: '6px 12px',
                  backgroundColor: currentVersionIndex <= 0 ? '#ccc' : '#607D8B',
                  color: 'white',
                  border: 'none',
                  borderRadius: '3px',
                  cursor: currentVersionIndex <= 0 ? 'not-allowed' : 'pointer',
                  fontSize: '12px',
                  fontWeight: 'bold'
                }}
                title="Go to previous version"
              >
                ← Back
              </button>
              <span style={{
                fontSize: '12px',
                color: '#666',
                minWidth: '80px',
                textAlign: 'center'
              }}>
                {versions.length > 0 ? `v${currentVersionIndex + 1}/${versions.length}` : 'No versions'}
              </span>
              <button
                onClick={handleVersionForward}
                disabled={currentVersionIndex >= versions.length - 1}
                style={{
                  padding: '6px 12px',
                  backgroundColor: currentVersionIndex >= versions.length - 1 ? '#ccc' : '#607D8B',
                  color: 'white',
                  border: 'none',
                  borderRadius: '3px',
                  cursor: currentVersionIndex >= versions.length - 1 ? 'not-allowed' : 'pointer',
                  fontSize: '12px',
                  fontWeight: 'bold'
                }}
                title="Go to next version"
              >
                Forward →
              </button>
            </div>
          </div>
          <textarea
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            style={{ flex: 1, height: '60px', fontFamily: 'monospace', padding: '8px', fontSize: '12px' }}
            placeholder="Paste Playwright test code here (auto-updates diagram)..."
          />
          <button
            onClick={handleOpenFile}
            style={{
              padding: '8px 16px',
              backgroundColor: '#9C27B0',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            📁 Open File
          </button>
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', background: '#fafafa' }}>
        <div style={{
          flex: (showPreview || showChat) ? 1 : 2,
          background: '#fafafa',
          minWidth: '400px'
        }}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            fitView
          >
            <Background variant={BackgroundVariant.Dots} />
            <Controls />
          </ReactFlow>
        </div>

        {showPreview && (
          <div style={{ flex: 1, minWidth: '400px' }}>
            <BrowserPreview
              url={previewUrl}
              currentStep={currentStep}
              steps={test.steps}
              isPlaying={isPlaying}
              onStepComplete={handleStepComplete}
              sessionId={sessionId}
              onSessionStart={setSessionId}
            />
          </div>
        )}

        {showChat && (
          <div style={{ flex: 1, minWidth: '400px', maxWidth: '500px' }}>
            <ChatPanel
              test={test}
              generatedCode={inputCode || generator.generate(test)}
              onTestUpdate={handleTestUpdate}
            />
          </div>
        )}
      </div>

      {outputCode && (
        <div style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          background: 'white',
          borderTop: '2px solid #ddd',
          padding: '15px',
          maxHeight: '300px',
          overflow: 'auto'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <h3 style={{ margin: 0 }}>Generated Code</h3>
            <div>
              <button
                onClick={handleCopyToClipboard}
                style={{
                  padding: '8px 16px',
                  backgroundColor: '#4CAF50',
                  color: 'white',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  marginRight: '10px'
                }}
              >
                Copy to Clipboard
              </button>
              <button
                onClick={() => setOutputCode('')}
                style={{
                  padding: '8px 16px',
                  backgroundColor: '#f44336',
                  color: 'white',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: 'pointer'
                }}
              >
                Close
              </button>
            </div>
          </div>
          <pre style={{
            backgroundColor: '#f5f5f5',
            padding: '15px',
            borderRadius: '5px',
            overflow: 'auto',
            fontFamily: 'monospace',
            fontSize: '12px',
            margin: 0
          }}>
            {outputCode}
          </pre>
        </div>
      )}
    </div>
  );
}

export default App;
