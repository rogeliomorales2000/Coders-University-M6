const fs = require('fs');
const p = 'apps/web/src/features/agents/components/agent-config-form.test.tsx';
let s = fs.readFileSync(p, 'utf8');
// Replace the last test
s = s.replace(
  /  it\("cria uma nova vers.+?\},\);\n  \}\);\n\}\);\n$/s,
  ''
);
fs.writeFileSync(p, s);
console.log('done');
