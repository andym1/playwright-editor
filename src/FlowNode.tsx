import { Handle, Position } from 'reactflow';
import type { TestStep, RoleType } from './App';

interface FlowNodeProps {
  data: {
    step: TestStep;
    stepNumber: number;
    onEdit: (step: TestStep) => void;
    onDelete: () => void;
    isActive?: boolean;
  };
}

const ROLE_TYPES: RoleType[] = [
  'button', 'textbox', 'heading', 'link', 'checkbox', 
  'radio', 'combobox', 'listbox', 'option', 'tab', 'tabpanel'
];

const ASSERTION_TYPES = [
  'toBeVisible', 'toBeEnabled', 'toBeDisabled', 'toBeChecked', 'toHaveText'
];

export function FlowNode({ data }: FlowNodeProps) {
  const { step, stepNumber, onEdit, onDelete, isActive = false } = data;

  const getNodeColor = () => {
    switch (step.type) {
      case 'goto': return '#4CAF50';
      case 'click': return '#2196F3';
      case 'fill': return '#FF9800';
      case 'expect': return '#9C27B0';
      default: return '#757575';
    }
  };

  const getNodeIcon = () => {
    switch (step.type) {
      case 'goto': return '🌐';
      case 'click': return '👆';
      case 'fill': return '✏️';
      case 'expect': return '✓';
      default: return '•';
    }
  };

  const updateStep = (updates: Partial<TestStep>) => {
    onEdit({ ...step, ...updates });
  };

  const updateSelector = (updates: Partial<TestStep['selector']>) => {
    onEdit({
      ...step,
      selector: { ...step.selector, ...updates } as TestStep['selector'],
    });
  };

  return (
    <div style={{
      background: 'white',
      border: `3px solid ${getNodeColor()}`,
      borderRadius: '10px',
      padding: '12px',
      minWidth: '280px',
      maxWidth: '280px',
      width: '280px',
      boxShadow: isActive ? '0 8px 16px rgba(0,0,0,0.3)' : '0 4px 6px rgba(0,0,0,0.1)',
      fontSize: '12px',
      opacity: isActive ? 1 : 0.7,
      transition: 'all 0.3s ease',
    }}>
      <Handle type="target" position={Position.Top} />
      
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '8px',
        paddingBottom: '8px',
        borderBottom: `2px solid ${getNodeColor()}`
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: '18px', flexShrink: 0 }}>{getNodeIcon()}</span>
          <span style={{ fontSize: '10px', fontWeight: 'bold', color: '#666', flexShrink: 0 }}>Step {stepNumber}</span>
          <select
            value={step.type}
            onChange={(e) => updateStep({ type: e.target.value as TestStep['type'] })}
            style={{
              padding: '4px',
              fontSize: '11px',
              fontWeight: 'bold',
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              flex: 1,
              minWidth: 0
            }}
          >
            <option value="goto">Go to URL</option>
            <option value="click">Click</option>
            <option value="fill">Fill</option>
            <option value="expect">Expect</option>
          </select>
        </div>
        <button
          onClick={onDelete}
          style={{
            background: '#f44336',
            color: 'white',
            border: 'none',
            borderRadius: '3px',
            padding: '3px 6px',
            cursor: 'pointer',
            fontSize: '11px',
            flexShrink: 0
          }}
        >
          ✕
        </button>
      </div>

      {step.type === 'goto' && (
        <div>
          <input
            type="text"
            value={step.value || ''}
            onChange={(e) => updateStep({ value: e.target.value })}
            style={{
              width: '100%',
              padding: '5px',
              fontSize: '11px',
              border: '1px solid #ddd',
              borderRadius: '3px',
              boxSizing: 'border-box'
            }}
            placeholder="https://example.com"
          />
        </div>
      )}

      {(step.type === 'click' || step.type === 'fill') && (
        <div>
          <div style={{ marginBottom: '6px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
            <select
              value={step.selector?.role || 'button'}
              onChange={(e) => updateSelector({ role: e.target.value as RoleType })}
              style={{
                padding: '5px',
                fontSize: '11px',
                border: '1px solid #ddd',
                borderRadius: '3px',
                width: '100%',
                boxSizing: 'border-box'
              }}
            >
              {ROLE_TYPES.map(role => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>
            <input
              type="text"
              value={step.selector?.name || ''}
              onChange={(e) => updateSelector({ name: e.target.value })}
              style={{
                padding: '5px',
                fontSize: '11px',
                border: '1px solid #ddd',
                borderRadius: '3px',
                width: '100%',
                boxSizing: 'border-box'
              }}
              placeholder="Name/Label"
            />
          </div>

          {step.type === 'fill' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <input
                type="text"
                value={step.value || ''}
                onChange={(e) => updateStep({ value: e.target.value })}
                style={{
                  padding: '5px',
                  fontSize: '11px',
                  border: '1px solid #ddd',
                  borderRadius: '3px',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
                placeholder="Value"
              />
              <label style={{ fontSize: '10px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <input
                  type="checkbox"
                  checked={step.useTestSettings || false}
                  onChange={(e) => updateStep({ useTestSettings: e.target.checked })}
                />
                <span>TestSettings</span>
              </label>
            </div>
          )}
        </div>
      )}

      {step.type === 'expect' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <select
            value={step.selector?.type || 'role'}
            onChange={(e) => updateSelector({ type: e.target.value as 'role' | 'text' })}
            style={{
              padding: '5px',
              fontSize: '11px',
              border: '1px solid #ddd',
              borderRadius: '3px',
              width: '100%',
              boxSizing: 'border-box'
            }}
          >
            <option value="role">By Role</option>
            <option value="text">By Text</option>
          </select>

          {step.selector?.type === 'role' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <select
                value={step.selector.role || 'button'}
                onChange={(e) => updateSelector({ role: e.target.value as RoleType })}
                style={{
                  padding: '5px',
                  fontSize: '11px',
                  border: '1px solid #ddd',
                  borderRadius: '3px',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
              >
                {ROLE_TYPES.map(role => (
                  <option key={role} value={role}>{role}</option>
                ))}
              </select>
              <input
                type="text"
                value={step.selector.name || ''}
                onChange={(e) => updateSelector({ name: e.target.value })}
                style={{
                  padding: '5px',
                  fontSize: '11px',
                  border: '1px solid #ddd',
                  borderRadius: '3px',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
                placeholder="Name"
              />
            </div>
          ) : (
            <input
              type="text"
              value={step.selector?.name || ''}
              onChange={(e) => updateSelector({ name: e.target.value })}
              style={{
                padding: '5px',
                fontSize: '11px',
                border: '1px solid #ddd',
                borderRadius: '3px',
                width: '100%',
                boxSizing: 'border-box'
              }}
              placeholder="Text to find"
            />
          )}

          <select
            value={step.action || 'toBeVisible'}
            onChange={(e) => updateStep({ action: e.target.value })}
            style={{
              padding: '5px',
              fontSize: '11px',
              border: '1px solid #ddd',
              borderRadius: '3px',
              width: '100%',
              boxSizing: 'border-box'
            }}
          >
            {ASSERTION_TYPES.map(assertion => (
              <option key={assertion} value={assertion}>{assertion}</option>
            ))}
          </select>
        </div>
      )}

      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

