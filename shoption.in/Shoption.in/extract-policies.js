const fs = require('fs');
const files = [
  'C:/Users/OMEN/.gemini/antigravity-ide/brain/70513e4b-e190-4247-b1df-56031d33dff1/.system_generated/steps/36/content.md',
  'C:/Users/OMEN/.gemini/antigravity-ide/brain/70513e4b-e190-4247-b1df-56031d33dff1/.system_generated/steps/37/content.md',
  'C:/Users/OMEN/.gemini/antigravity-ide/brain/70513e4b-e190-4247-b1df-56031d33dff1/.system_generated/steps/38/content.md',
  'C:/Users/OMEN/.gemini/antigravity-ide/brain/70513e4b-e190-4247-b1df-56031d33dff1/.system_generated/steps/39/content.md'
];

let allHtml = '';

for (let file of files) {
  let content = fs.readFileSync(file, 'utf8');
  let match = content.match(/<div class="col-lg-12 PageContent">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/i);
  if (match) {
    let html = match[1].trim();
    // Wrap in a section for styling consistency
    allHtml += '<section class="mt-12 pt-12 border-t border-white/10 html-policy-content">' + html + '</section>';
  }
}

const tsContent = 'export const extraPoliciesHtml = `' + allHtml.replace(/`/g, '\\`').replace(/\$/g, '\\$') + '`;\n';
fs.writeFileSync('app/privacy-policy/policiesData.ts', tsContent);
console.log('Saved to app/privacy-policy/policiesData.ts');
