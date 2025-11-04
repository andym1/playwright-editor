import type { TestStep, RoleType } from './App';

interface StepEditorProps {
  step: TestStep;
  onChange: (step: TestStep) => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  isFirst: boolean;
  isLast: boolean;
}

const ROLE_TYPES: RoleType[] = [
  'button', 'textbox', 'heading', 'link', 'checkbox', 
  'radio', 'combobox', 'listbox', 'option', 'tab', 'tabpanel'
];

const ASSERTION_TYPES = [
  'toBeVisible', 'toBeEnabled', 'toBeDisabled', 'toBeChecked', 'toHaveText'
];

export function StepEditor({ step, onChange, onDelete, onMoveUp, onMoveDown, isFirst, isLast }: StepEditorProps) {
  const updateStep = (updates: Partial<TestStep>) => {
    onChange({ ...step, ...updates });
  };

  const updateSelector = (updates: Partial<TestStep['selector']>) => {
    onChange({
      ...step,
      selector: { ...step.selector, ...updates } as TestStep['selector'],
    });
  };

  return (
    <div style={{
      border: '1px solid #ccc',
      padding: '15px',
      marginBottom: '10px',
      borderRadius: '5px',
      backgroundColor: '#f9f9f9'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
        <div>
          <label style={{ marginRight: '10px' }}>
            <strong>Step Type:</strong>
            <select
              value={step.type}
              onChange={(e) => updateStep({ type: e.target.value as TestStep['type'] })}
              style={{ marginLeft: '5px', padding: '5px' }}
            >
              <option value="goto">Go to URL</option>
              <option value="click">Click</option>
              <option value="fill">Fill</option>
              <option value="expect">Expect/Assert</option>
            </select>
          </label>
        </div>
        <div>
          <button onClick={onMoveUp} disabled={isFirst} style={{ marginRight: '5px' }}>↑</button>
          <button onClick={onMoveDown} disabled={isLast} style={{ marginRight: '5px' }}>↓</button>
          <button onClick={onDelete} style={{ color: 'red' }}>Delete</button>
        </div>
      </div>

      {step.type === 'goto' && (
        <div>
          <label>
            URL:
            <input
              type="text"
              value={step.value || ''}
              onChange={(e) => updateStep({ value: e.target.value })}
              style={{ marginLeft: '5px', padding: '5px', width: '400px' }}
              placeholder="https://example.com"
            />
          </label>
        </div>
      )}

      {(step.type === 'click' || step.type === 'fill') && (
        <div>
          <div style={{ marginBottom: '10px' }}>
            <label style={{ marginRight: '15px' }}>
              Selector Type:
              <select
                value={step.selector?.type || 'role'}
                onChange={(e) => updateSelector({ type: e.target.value as 'role' | 'text' })}
                style={{ marginLeft: '5px', padding: '5px' }}
              >
                <option value="role">By Role</option>
                <option value="text">By Text</option>
              </select>
            </label>
          </div>

          {step.selector?.type === 'role' && (
            <>
              <div style={{ marginBottom: '10px' }}>
                <label style={{ marginRight: '15px' }}>
                  Role:
                  <select
                    value={step.selector.role || 'button'}
                    onChange={(e) => updateSelector({ role: e.target.value as RoleType })}
                    style={{ marginLeft: '5px', padding: '5px' }}
                  >
                    {ROLE_TYPES.map(role => (
                      <option key={role} value={role}>{role}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Name:
                  <input
                    type="text"
                    value={step.selector.name || ''}
                    onChange={(e) => updateSelector({ name: e.target.value })}
                    style={{ marginLeft: '5px', padding: '5px', width: '250px' }}
                    placeholder="Button text or label"
                  />
                </label>
              </div>
            </>
          )}

          {step.type === 'fill' && (
            <>
              <div style={{ marginBottom: '10px' }}>
                <label>
                  Value:
                  <input
                    type="text"
                    value={step.value || ''}
                    onChange={(e) => updateStep({ value: e.target.value })}
                    style={{ marginLeft: '5px', padding: '5px', width: '250px' }}
                    placeholder="Value to fill"
                  />
                </label>
                <label style={{ marginLeft: '15px' }}>
                  <input
                    type="checkbox"
                    checked={step.useTestSettings || false}
                    onChange={(e) => updateStep({ useTestSettings: e.target.checked })}
                  />
                  Use TestSettings
                </label>
              </div>
              <div>
                <label>
                  Orca Selector:
                  <input
                    type="text"
                    value={step.orcaSelector || ''}
                    onChange={(e) => updateStep({ orcaSelector: e.target.value })}
                    style={{ marginLeft: '5px', padding: '5px', width: '250px' }}
                    placeholder="Optional orca selector"
                  />
                </label>
              </div>
            </>
          )}
        </div>
      )}

      {step.type === 'expect' && (
        <div>
          <div style={{ marginBottom: '10px' }}>
            <label style={{ marginRight: '15px' }}>
              Selector Type:
              <select
                value={step.selector?.type || 'role'}
                onChange={(e) => updateSelector({ type: e.target.value as 'role' | 'text' })}
                style={{ marginLeft: '5px', padding: '5px' }}
              >
                <option value="role">By Role</option>
                <option value="text">By Text</option>
              </select>
            </label>
          </div>

          {step.selector?.type === 'role' && (
            <div style={{ marginBottom: '10px' }}>
              <label style={{ marginRight: '15px' }}>
                Role:
                <select
                  value={step.selector.role || 'button'}
                  onChange={(e) => updateSelector({ role: e.target.value as RoleType })}
                  style={{ marginLeft: '5px', padding: '5px' }}
                >
                  {ROLE_TYPES.map(role => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>
              </label>
              <label style={{ marginRight: '15px' }}>
                Name:
                <input
                  type="text"
                  value={step.selector.name || ''}
                  onChange={(e) => updateSelector({ name: e.target.value })}
                  style={{ marginLeft: '5px', padding: '5px', width: '200px' }}
                />
              </label>
              {step.selector.role === 'heading' && (
                <label>
                  Level:
                  <input
                    type="number"
                    min="1"
                    max="6"
                    value={step.selector.level || 1}
                    onChange={(e) => updateSelector({ level: parseInt(e.target.value) })}
                    style={{ marginLeft: '5px', padding: '5px', width: '50px' }}
                  />
                </label>
              )}
            </div>
          )}

          {step.selector?.type === 'text' && (
            <div style={{ marginBottom: '10px' }}>
              <label>
                Text:
                <input
                  type="text"
                  value={step.selector.name || ''}
                  onChange={(e) => updateSelector({ name: e.target.value })}
                  style={{ marginLeft: '5px', padding: '5px', width: '300px' }}
                />
              </label>
            </div>
          )}

          <div>
            <label>
              Assertion:
              <select
                value={step.action || 'toBeVisible'}
                onChange={(e) => updateStep({ action: e.target.value })}
                style={{ marginLeft: '5px', padding: '5px' }}
              >
                {ASSERTION_TYPES.map(assertion => (
                  <option key={assertion} value={assertion}>{assertion}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      <div style={{ marginTop: '10px' }}>
        <label>
          Comment:
          <input
            type="text"
            value={step.comment || ''}
            onChange={(e) => updateStep({ comment: e.target.value })}
            style={{ marginLeft: '5px', padding: '5px', width: '400px' }}
            placeholder="Optional comment"
          />
        </label>
      </div>
    </div>
  );
}

