const fs = require('fs');
const path = require('path');

function getRelativePath(from, to) {
  const rel = path.relative(path.dirname(from), to);
  return rel.startsWith('.') ? rel : './' + rel;
}

const autoDismissPath = path.resolve('src/components/common/AutoDismissAlert.jsx');

// find all jsx files
const { globSync } = require('glob');
const files = globSync('src/**/*.jsx', { windowsPathsNoEscape: true });

files.forEach(file => {
  const fullPath = path.resolve(file);
  if (fullPath === autoDismissPath) return;
  
  let content = fs.readFileSync(fullPath, 'utf8');
  if (content.includes('<CAlert')) {
    content = content.replace(/<CAlert/g, '<AutoDismissAlert');
    content = content.replace(/<\/CAlert>/g, '</AutoDismissAlert>');
    
    const relativeImportPath = getRelativePath(fullPath, autoDismissPath).replace(/\\/g, '/').replace('.jsx', '');
    
    if (!content.includes('AutoDismissAlert from')) {
      const importLines = content.match(/^import .*$/gm);
      if (importLines && importLines.length > 0) {
        const lastImport = importLines[importLines.length - 1];
        content = content.replace(lastImport, `${lastImport}\nimport AutoDismissAlert from '${relativeImportPath}'`);
      } else {
        content = `import AutoDismissAlert from '${relativeImportPath}'\n` + content;
      }
    }
    
    content = content.replace(/CAlert,\s*/g, '');
    content = content.replace(/,\s*CAlert/g, '');
    content = content.replace(/{\s*CAlert\s*}/g, '{}');
    content = content.replace(/import\s*{}\s*from\s*['"]@coreui\/react['"];?\n?/g, ''); // Remove empty imports if any
    
    fs.writeFileSync(fullPath, content);
    console.log(`Updated ${file}`);
  }
});
