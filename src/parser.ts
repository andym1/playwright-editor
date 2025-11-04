import type { PlaywrightTest, TestStep, RoleType } from './App';

export class PlaywrightParser {
  parse(code: string): PlaywrightTest {
    const lines = code.split('\n');
    const steps: TestStep[] = [];
    let testName = '';
    let tag = '';
    let testSettingsKey = '';

    // Extract test name and tag
    const testMatch = code.match(/test\('test\s+(@\w+)?',\s*async/);
    if (testMatch) {
      tag = testMatch[1] || '';
      testName = tag.replace('@', '');
    }

    // Extract TestSettings key
    const settingsMatch = code.match(/new TestSettings\('(\w+)'\)/);
    if (settingsMatch) {
      testSettingsKey = settingsMatch[1];
    }

    let stepId = 0;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Skip imports, test declaration, and comments
      if (line.startsWith('import') || line.startsWith('//') || line.startsWith('const orcaTestSettings')) {
        continue;
      }

      // Parse goto
      if (line.includes('page.goto(')) {
        const urlMatch = line.match(/page\.goto\('([^']+)'\)/);
        if (urlMatch) {
          steps.push({
            id: `step-${stepId++}`,
            type: 'goto',
            value: urlMatch[1],
          });
        }
      }

      // Parse getByRole with click
      else if (line.includes('getByRole') && line.includes('.click()')) {
        const roleMatch = line.match(/getByRole\('(\w+)',\s*{\s*name:\s*'([^']+)'\s*}\)/);
        if (roleMatch) {
          steps.push({
            id: `step-${stepId++}`,
            type: 'click',
            selector: {
              type: 'role',
              role: roleMatch[1] as RoleType,
              name: roleMatch[2],
            },
          });
        }
      }

      // Parse getByRole with fill
      else if (line.includes('getByRole') && line.includes('.fill(')) {
        const roleMatch = line.match(/getByRole\('(\w+)',\s*{\s*name:\s*'([^']+)'\s*}\)/);
        const orcaMatch = line.match(/\/\*\s*orca-selector:\s*([^*]+)\s*\*\//);

        if (roleMatch) {
          let value = '';
          let useTestSettings = false;

          // Check if using TestSettings
          if (line.includes('orcaTestSettings.get(')) {
            const settingsMatch = line.match(/orcaTestSettings\.get\('([^']+)'\)/);
            if (settingsMatch) {
              value = settingsMatch[1];
              useTestSettings = true;
            }
          } else {
            // Direct string value
            const fillMatch = line.match(/\.fill\('([^']+)'\)/);
            if (fillMatch) {
              value = fillMatch[1];
            }
          }

          steps.push({
            id: `step-${stepId++}`,
            type: 'fill',
            selector: {
              type: 'role',
              role: roleMatch[1] as RoleType,
              name: roleMatch[2],
            },
            value,
            useTestSettings,
            orcaSelector: orcaMatch ? orcaMatch[1].trim() : undefined,
          });
        }
      }

      // Parse expect with getByRole
      else if (line.includes('expect(page.getByRole')) {
        const roleMatch = line.match(/getByRole\('(\w+)',\s*{\s*name:\s*'([^']+)'(?:,\s*level:\s*(\d+))?\s*}\)/);
        const assertionMatch = line.match(/\)\.(toBeVisible|toBeEnabled|toBeDisabled|toBeChecked|toHaveText)\(/);
        
        if (roleMatch && assertionMatch) {
          steps.push({
            id: `step-${stepId++}`,
            type: 'expect',
            action: assertionMatch[1],
            selector: {
              type: 'role',
              role: roleMatch[1] as RoleType,
              name: roleMatch[2],
              level: roleMatch[3] ? parseInt(roleMatch[3]) : undefined,
            },
          });
        }
      }

      // Parse expect with getByText
      else if (line.includes('expect(page.getByText')) {
        const textMatch = line.match(/getByText\('([^']+)'\)/);
        const assertionMatch = line.match(/\)\.(toBeVisible|toBeEnabled|toBeDisabled|toBeChecked|toHaveText)\(/);
        
        if (textMatch && assertionMatch) {
          steps.push({
            id: `step-${stepId++}`,
            type: 'expect',
            action: assertionMatch[1],
            selector: {
              type: 'text',
              name: textMatch[1],
            },
          });
        }
      }

      // Parse standalone comments
      else if (line.startsWith('//') && i > 0) {
        const prevStep = steps[steps.length - 1];
        if (prevStep) {
          prevStep.comment = line.replace('//', '').trim();
        }
      }
    }

    return {
      name: testName,
      tag,
      testSettingsKey,
      steps,
    };
  }
}

