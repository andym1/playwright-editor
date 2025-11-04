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
