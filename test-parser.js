import { readFileSync } from 'fs';
import { PlaywrightParser } from './src/parser';
import { PlaywrightGenerator } from './src/generator';

const code = readFileSync('./test-example.ts', 'utf-8');

const parser = new PlaywrightParser();
const generator = new PlaywrightGenerator();

console.log('Parsing test...');
const test = parser.parse(code);

console.log('\nParsed test:');
console.log(JSON.stringify(test, null, 2));

console.log('\n\nGenerating code...');
const generated = generator.generate(test);

console.log('\nGenerated code:');
console.log(generated);

