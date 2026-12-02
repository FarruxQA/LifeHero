// PostToolUse-хук: после правки logic.js, test.js, sw.js или index.html запускает node test.js.
// Читает JSON события из stdin; для остальных файлов молчит.
const { execFileSync } = require('child_process');
const path = require('path');

let raw = '';
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('end', () => {
  let file = '';
  try {
    const event = JSON.parse(raw);
    const input = event.tool_input || {};
    file = input.file_path || (Array.isArray(input.edits) ? input.file_path : '') || '';
  } catch { return; }
  if (!/(^|[\\/])((logic|test|sw|app|icons)\.js|index\.html)$/.test(file)) return;
  const root = path.resolve(__dirname, '..', '..');
  try {
    const out = execFileSync(process.execPath, ['test.js'], { cwd: root, encoding: 'utf8', timeout: 60000 });
    console.log(`node test.js: ${out.trim()}`);
  } catch (err) {
    // Код 2 показывает вывод Claude как ошибку, которую нужно исправить.
    console.error(`node test.js упал после правки ${path.basename(file)}:\n${(err.stdout || '') + (err.stderr || err.message)}`);
    process.exit(2);
  }
});
