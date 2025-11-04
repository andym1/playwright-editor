import express from 'express';
import cors from 'cors';
import { chromium } from '@playwright/test';

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Store active sessions
const sessions = new Map();

// Session class to manage Playwright browser instances
class TestSession {
  constructor(sessionId) {
    this.sessionId = sessionId;
    this.browser = null;
    this.context = null;
    this.page = null;
    this.currentStep = -1;
    this.steps = [];
  }

  async initialize() {
    this.browser = await chromium.launch({ headless: false });
    this.context = await this.browser.newContext({
      viewport: { width: 1280, height: 720 }
    });
    this.page = await this.context.newPage();
  }

  async executeStep(step) {
    if (!this.page) {
      throw new Error('Session not initialized');
    }

    console.log(`[Session ${this.sessionId}] Executing step:`, step.type);

    let status = '';
    let success = true;
    let error = null;

    try {
      switch (step.type) {
        case 'goto':
          await this.page.goto(step.url);
          status = `Navigated to ${step.url}`;
          break;

        case 'click':
          const clickLocator = this.buildLocator(step);
          // Highlight the element before clicking
          await clickLocator.evaluate(el => {
            el.style.outline = '3px solid #ff0000';
            el.style.outlineOffset = '2px';
          }).catch(() => {}); // Ignore if highlighting fails
          await new Promise(resolve => setTimeout(resolve, 500)); // Show highlight
          await clickLocator.click();
          status = `Clicked ${step.role} "${step.name}"`;
          break;

        case 'fill':
          const fillLocator = this.buildLocator(step);
          // Highlight the element before filling
          await fillLocator.evaluate(el => {
            el.style.outline = '3px solid #ff9800';
            el.style.outlineOffset = '2px';
          }).catch(() => {});
          await new Promise(resolve => setTimeout(resolve, 500)); // Show highlight
          await fillLocator.fill(step.value);
          status = `Filled ${step.role} "${step.name}" with "${step.value}"`;
          break;

        case 'expect':
          const expectLocator = this.buildLocator(step);
          // Highlight the element being verified
          await expectLocator.evaluate(el => {
            el.style.outline = '3px solid #4caf50';
            el.style.outlineOffset = '2px';
          }).catch(() => {});
          await new Promise(resolve => setTimeout(resolve, 500)); // Show highlight

          switch (step.assertion) {
            case 'toBeVisible':
              await expectLocator.waitFor({ state: 'visible', timeout: 5000 });
              break;
            case 'toBeEnabled':
              await expectLocator.waitFor({ state: 'visible', timeout: 5000 });
              const isEnabled = await expectLocator.isEnabled();
              if (!isEnabled) throw new Error('Element is not enabled');
              break;
            case 'toBeDisabled':
              await expectLocator.waitFor({ state: 'visible', timeout: 5000 });
              const isDisabled = await expectLocator.isDisabled();
              if (!isDisabled) throw new Error('Element is not disabled');
              break;
            case 'toBeChecked':
              await expectLocator.waitFor({ state: 'visible', timeout: 5000 });
              const isChecked = await expectLocator.isChecked();
              if (!isChecked) throw new Error('Element is not checked');
              break;
            case 'toHaveText':
              await expectLocator.waitFor({ state: 'visible', timeout: 5000 });
              const text = await expectLocator.textContent();
              if (text !== step.expectedValue) {
                throw new Error(`Expected text "${step.expectedValue}" but got "${text}"`);
              }
              break;
          }

          const selectorDesc = step.selectorType === 'By Text'
            ? `text "${step.text}"`
            : `${step.role} "${step.name}"`;
          status = `Verified ${selectorDesc} ${step.assertion}`;
          break;

        default:
          throw new Error(`Unknown step type: ${step.type}`);
      }
      console.log(`[Session ${this.sessionId}] ✓ ${status}`);
    } catch (err) {
      success = false;
      error = err.message;
      status = `Error: ${err.message}`;
      console.error(`[Session ${this.sessionId}] ✗ ${status}`);
    }

    // Take screenshot after step execution
    let screenshotBase64 = '';
    try {
      const screenshot = await this.page.screenshot({
        type: 'png',
        fullPage: false
      });
      screenshotBase64 = screenshot.toString('base64');
    } catch (screenshotErr) {
      console.error(`[Session ${this.sessionId}] Failed to take screenshot:`, screenshotErr.message);
      // Return a blank image if screenshot fails
      screenshotBase64 = '';
    }

    return {
      success,
      status,
      error,
      screenshot: screenshotBase64 ? `data:image/png;base64,${screenshotBase64}` : ''
    };
  }

  buildLocator(step) {
    if (step.selectorType === 'By Text') {
      return this.page.getByText(step.text, { exact: false });
    } else {
      // By Role
      const options = { name: step.name };
      if (step.role === 'heading' && step.level) {
        options.level = step.level;
      }
      return this.page.getByRole(step.role, options);
    }
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
    }
  }
}

// API Endpoints

// Create a new test session
app.post('/api/session/start', async (req, res) => {
  try {
    const sessionId = `session-${Date.now()}`;
    const session = new TestSession(sessionId);
    await session.initialize();
    sessions.set(sessionId, session);

    res.json({ 
      success: true, 
      sessionId,
      message: 'Session started successfully'
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Execute a step
app.post('/api/session/:sessionId/execute', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { step } = req.body;

    console.log(`[API] Execute request for session ${sessionId}`);

    const session = sessions.get(sessionId);
    if (!session) {
      console.error(`[API] Session ${sessionId} not found`);
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    const result = await session.executeStep(step);
    session.currentStep++;

    res.json(result);
  } catch (error) {
    console.error(`[API] Error executing step:`, error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get current screenshot
app.get('/api/session/:sessionId/screenshot', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = sessions.get(sessionId);

    if (!session) {
      return res.status(404).json({ 
        success: false, 
        error: 'Session not found' 
      });
    }

    if (!session.page) {
      return res.status(400).json({ 
        success: false, 
        error: 'Page not initialized' 
      });
    }

    const screenshot = await session.page.screenshot({ 
      type: 'png',
      fullPage: false 
    });
    const screenshotBase64 = screenshot.toString('base64');

    res.json({
      success: true,
      screenshot: `data:image/png;base64,${screenshotBase64}`
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Stop and close a session
app.post('/api/session/:sessionId/stop', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = sessions.get(sessionId);

    if (!session) {
      return res.status(404).json({ 
        success: false, 
        error: 'Session not found' 
      });
    }

    await session.close();
    sessions.delete(sessionId);

    res.json({ 
      success: true, 
      message: 'Session stopped successfully' 
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Claude API proxy endpoint
app.post('/api/claude', async (req, res) => {
  try {
    const { apiKey, messages } = req.body;

    if (!apiKey) {
      return res.status(400).json({
        success: false,
        error: 'API key is required'
      });
    }

    console.log('[API] Proxying request to Claude API');

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 4096,
        messages: messages
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[API] Claude API error:', response.status, errorText);
      return res.status(response.status).json({
        success: false,
        error: `Claude API error: ${response.status} ${response.statusText}`,
        details: errorText
      });
    }

    const data = await response.json();
    console.log('[API] Claude API response received');

    res.json({
      success: true,
      data: data
    });
  } catch (error) {
    console.error('[API] Error proxying to Claude:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Playwright server is running',
    activeSessions: sessions.size
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🎭 Playwright server running on http://localhost:${PORT}`);
  console.log(`📊 Active sessions: ${sessions.size}`);
});

// Cleanup on exit
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down server...');
  for (const [sessionId, session] of sessions) {
    console.log(`  Closing session: ${sessionId}`);
    await session.close();
  }
  process.exit(0);
});

