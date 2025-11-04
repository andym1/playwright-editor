import { useState, useRef, useEffect } from 'react';
import type { PlaywrightTest } from './App';

interface ChatPanelProps {
  test: PlaywrightTest;
  generatedCode: string;
  onTestUpdate: (test: PlaywrightTest) => void;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export function ChatPanel({ test, generatedCode, onTestUpdate }: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Load API key from localStorage
    const savedKey = localStorage.getItem('claude_api_key');
    if (savedKey) {
      setApiKey(savedKey);
    } else {
      setShowApiKeyInput(true);
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const saveApiKey = () => {
    localStorage.setItem('claude_api_key', apiKey);
    setShowApiKeyInput(false);
  };

  const sendMessage = async () => {
    if (!input.trim() || !apiKey) {
      if (!apiKey) {
        alert('Please set your Claude API key first');
        setShowApiKeyInput(true);
      }
      return;
    }

    const userMessage: Message = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      // Build context about the current test
      const context = `
Current Playwright Test:
Name: ${test.name}
Tag: ${test.tag || 'none'}
TestSettings Key: ${test.testSettingsKey || 'none'}
Number of steps: ${test.steps.length}

Generated Code:
\`\`\`typescript
${generatedCode}
\`\`\`

Test Steps (JSON):
${JSON.stringify(test.steps, null, 2)}
`;

      const response = await fetch('http://localhost:3001/api/claude', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          apiKey: apiKey,
          messages: [
            ...messages.map(m => ({ role: m.role, content: m.content })),
            {
              role: 'user',
              content: `${context}\n\nUser Question: ${input}\n\nPlease help with this Playwright test. If you suggest changes to the test, provide the updated test structure as JSON in this exact format:
{
  "name": "test name",
  "tag": "@tag",
  "testSettingsKey": "key",
  "steps": [...]
}

Wrap the JSON in <test_update> tags like this:
<test_update>
{...json here...}
</test_update>

Only include the <test_update> tags if you're actually suggesting changes to the test structure.`
            }
          ]
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `API error: ${response.status}`);
      }

      const result = await response.json();
      if (!result.success) {
        throw new Error(result.error || 'Unknown error');
      }

      const assistantMessage = result.data.content[0].text;

      // Check if the response contains a test update
      const testUpdateMatch = assistantMessage.match(/<test_update>([\s\S]*?)<\/test_update>/);
      if (testUpdateMatch) {
        try {
          const updatedTest = JSON.parse(testUpdateMatch[1]);
          onTestUpdate(updatedTest);
          setMessages(prev => [...prev, {
            role: 'assistant',
            content: assistantMessage.replace(/<test_update>[\s\S]*?<\/test_update>/, '[Test updated successfully]')
          }]);
        } catch (e) {
          setMessages(prev => [...prev, {
            role: 'assistant',
            content: assistantMessage + '\n\n[Error: Failed to parse test update]'
          }]);
        }
      } else {
        setMessages(prev => [...prev, { role: 'assistant', content: assistantMessage }]);
      }
    } catch (error) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `Error: ${(error as Error).message}`
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      maxHeight: '100vh',
      background: '#f5f5f5',
      borderLeft: '2px solid #ddd',
      overflow: 'hidden'
    }}>
      <div style={{
        padding: '15px',
        background: '#673AB7',
        color: 'white',
        fontWeight: 'bold',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexShrink: 0
      }}>
        <span>Claude AI Assistant</span>
        <button
          onClick={() => setShowApiKeyInput(!showApiKeyInput)}
          style={{
            background: 'rgba(255,255,255,0.2)',
            border: 'none',
            color: 'white',
            padding: '5px 10px',
            borderRadius: '3px',
            cursor: 'pointer',
            fontSize: '11px'
          }}
        >
          {apiKey ? '🔑 Change Key' : '🔑 Set Key'}
        </button>
      </div>

      {showApiKeyInput && (
        <div style={{ padding: '10px', background: '#fff3cd', borderBottom: '1px solid #ddd' }}>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="Enter Claude API key"
            style={{
              width: '100%',
              padding: '8px',
              marginBottom: '5px',
              border: '1px solid #ddd',
              borderRadius: '3px',
              fontSize: '12px'
            }}
          />
          <button
            onClick={saveApiKey}
            style={{
              padding: '5px 15px',
              background: '#4CAF50',
              color: 'white',
              border: 'none',
              borderRadius: '3px',
              cursor: 'pointer',
              fontSize: '12px'
            }}
          >
            Save Key
          </button>
        </div>
      )}

      <div style={{
        flex: 1,
        overflowY: 'auto',
        overflowX: 'hidden',
        padding: '15px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        minHeight: 0
      }}>
        {messages.length === 0 && (
          <div style={{ color: '#666', fontSize: '13px', textAlign: 'center', marginTop: '20px' }}>
            Ask Claude about your test, request changes, or get help debugging.
          </div>
        )}
        {messages.map((msg, idx) => (
          <div
            key={idx}
            style={{
              alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '80%',
              padding: '10px',
              borderRadius: '8px',
              background: msg.role === 'user' ? '#2196F3' : '#fff',
              color: msg.role === 'user' ? 'white' : 'black',
              fontSize: '13px',
              whiteSpace: 'pre-wrap',
              wordWrap: 'break-word',
              overflowWrap: 'break-word',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
            }}
          >
            {msg.content}
          </div>
        ))}
        {isLoading && (
          <div style={{
            alignSelf: 'flex-start',
            padding: '10px',
            borderRadius: '8px',
            background: '#fff',
            fontSize: '13px',
            color: '#666'
          }}>
            Thinking...
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div style={{
        padding: '15px',
        background: 'white',
        borderTop: '1px solid #ddd',
        display: 'flex',
        gap: '10px',
        flexShrink: 0
      }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && !isLoading && sendMessage()}
          placeholder="Ask Claude about your test..."
          disabled={isLoading}
          style={{
            flex: 1,
            padding: '10px',
            border: '1px solid #ddd',
            borderRadius: '5px',
            fontSize: '13px'
          }}
        />
        <button
          onClick={sendMessage}
          disabled={isLoading || !input.trim()}
          style={{
            padding: '10px 20px',
            background: isLoading || !input.trim() ? '#ccc' : '#673AB7',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: isLoading || !input.trim() ? 'not-allowed' : 'pointer',
            fontWeight: 'bold',
            fontSize: '13px'
          }}
        >
          Send
        </button>
      </div>
    </div>
  );
}

