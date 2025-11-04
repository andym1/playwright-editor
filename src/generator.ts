import type { PlaywrightTest, TestStep } from './App';

export class PlaywrightGenerator {
  generate(test: PlaywrightTest): string {
    const lines: string[] = [];

    // Add imports
    lines.push("import { test, expect } from '@playwright/test';");
    lines.push('');
    
    if (test.testSettingsKey) {
      lines.push("import { TestSettings } from '../test-helpers/utils/TestSettings';");
    }

    // Add test declaration
    const tagPart = test.tag ? ` ${test.tag}` : '';
    lines.push(`test('test${tagPart}', async ({ page }) => {`);

    // Add TestSettings if needed
    if (test.testSettingsKey) {
      lines.push(`  const orcaTestSettings = new TestSettings('${test.testSettingsKey}');`);
    }

    // Generate steps
    for (let i = 0; i < test.steps.length; i++) {
      const step = test.steps[i];
      lines.push(`  // Step ${i + 1}`);
      if (step.comment) {
        lines.push(`  // ${step.comment}`);
      }
      lines.push(this.generateStep(step));
    }

    lines.push('});');
    
    return lines.join('\n');
  }

  private generateStep(step: TestStep): string {
    switch (step.type) {
      case 'goto':
        return `  await page.goto('${step.value}');`;

      case 'click':
        if (step.selector?.type === 'role') {
          const nameArg = step.selector.name ? `, { name: '${step.selector.name}' }` : '';
          return `  await page.getByRole('${step.selector.role}'${nameArg}).click();`;
        }
        return '  // Invalid click step';

      case 'fill':
        if (step.selector?.type === 'role') {
          const nameArg = step.selector.name ? `, { name: '${step.selector.name}' }` : '';
          const fillValue = step.useTestSettings 
            ? `orcaTestSettings.get('${step.value}')`
            : `'${step.value}'`;
          const orcaComment = step.orcaSelector ? ` /* orca-selector: ${step.orcaSelector} */` : '';
          return `  await page.getByRole('${step.selector.role}'${nameArg}).fill(${fillValue})${orcaComment};`;
        }
        return '  // Invalid fill step';

      case 'expect':
        if (step.selector?.type === 'role') {
          const levelArg = step.selector.level ? `, level: ${step.selector.level}` : '';
          const nameArg = step.selector.name ? `name: '${step.selector.name}'${levelArg}` : '';
          const selectorArgs = nameArg ? `, { ${nameArg} }` : '';
          return `  await expect(page.getByRole('${step.selector.role}'${selectorArgs})).${step.action}();`;
        } else if (step.selector?.type === 'text') {
          return `  await expect(page.getByText('${step.selector.name}')).${step.action}();`;
        }
        return '  // Invalid expect step';

      default:
        return '  // Unknown step type';
    }
  }
}

