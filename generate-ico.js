const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

console.log('Generating production multi-resolution Windows ICO and PNG...');
try {
    const psScript = path.join(__dirname, 'make-icon.ps1');
    execSync(`powershell -ExecutionPolicy Bypass -File "${psScript}"`, { stdio: 'inherit' });
    console.log('Icon generation completed successfully.');
} catch (e) {
    console.error('Failed to run make-icon.ps1:', e.message);
    process.exit(1);
}
