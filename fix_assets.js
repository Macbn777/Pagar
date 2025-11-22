const fs = require('fs');
const path = require('path');

const mobileDir = path.join(process.cwd(), 'pagaar-book', 'mobile');
const assetsDir = path.join(mobileDir, 'assets');

// 1x1 Pixel White PNG Base64
const pngBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==";
const pngBuffer = Buffer.from(pngBase64, 'base64');

// Ensure assets directory exists
if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
    console.log("Created assets directory");
}

// Files to create
const files = [
    'icon.png',
    'splash.png',
    'adaptive-icon.png',
    'favicon.png'
];

files.forEach(file => {
    const filePath = path.join(assetsDir, file);
    fs.writeFileSync(filePath, pngBuffer);
    console.log(`Created ${file}`);
});

console.log("✅ Assets fixed! You can now run the app.");
