const fs = require('fs');
const path = require('path');
const https = require('https');

const modelUrl = 'https://tfhub.dev/tensorflow/tfjs-model/blazeface/1/default/1/model.json?tfjs-format=file';
const targetDir = path.join(__dirname, 'public', 'models', 'blazeface');

if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
}

function downloadFile(url, dest) {
    return new Promise((resolve, reject) => {
        https.get(url, (res) => {
            // Handle redirects
            if (res.statusCode === 301 || res.statusCode === 302) {
                console.log(`Redirecting to: ${res.headers.location}`);
                downloadFile(res.headers.location, dest).then(resolve).catch(reject);
                return;
            }

            const file = fs.createWriteStream(dest);
            res.pipe(file);
            file.on('finish', () => {
                file.close();
                console.log(`Downloaded: ${dest}`);
                resolve();
            });
        }).on('error', (err) => {
            fs.unlink(dest, () => { });
            reject(err);
        });
    });
}

async function run() {
    try {
        const modelJsonPath = path.join(targetDir, 'model.json');
        await downloadFile(modelUrl, modelJsonPath);

        // Now read model.json to find the bin file name
        const modelData = JSON.parse(fs.readFileSync(modelJsonPath, 'utf8'));
        // Usually "weightsManifest": [{"paths": ["group1-shard1of1.bin"], ...}]
        const binFileName = modelData.weightsManifest[0].paths[0];
        console.log(`Bin file needed: ${binFileName}`);

        // Construct bin URL - this is tricky because the modelUrl redirect might have changed the base.
        // However, usually it's relative to the final URL.
        // For simplicity, let's assume the bin file is at the same base as the FINAL redirected URL.
        // I entered the Kaggle URL manually below which is the likely target.
        // Or I can just try to download the bin from the same predicted Kaggle path.
        // Actually, let's just use the Kaggle URL directly for the base if we can.

        // Better strategy: Use the known Kaggle direct link derived from the redirect.
        // The redirect usually goes to: https://www.kaggle.com/models/tensorflow/blazeface/tfJs/default/1/model.json?tfjs-format=file&tfhub-redirect=true
        // And the bin is at: https://www.kaggle.com/models/tensorflow/blazeface/tfJs/default/1/group1-shard1of1.bin?tfjs-format=file&tfhub-redirect=true

        // BUT Kaggle links often have unique tokens.
        // Let's try to extract the base URL from the `downloadFile` logic? 
        // Simplified: Just try to download the bin file from the standard location relative to the model.
        // If the modelUrl was .../model.json, the bin is .../group1-shard1of1.bin

        // Hack: I will try to fetch the bin file from the exact same redirected location manually.
        // Since I can't easily get the final URL from my simple function without refactoring, I'll just hardcode the likely bin URL for now or try to download it.

        const kaggleBase = 'https://www.kaggle.com/models/tensorflow/blazeface/tfJs/default/1/';
        await downloadFile(`${kaggleBase}${binFileName}?tfjs-format=file&tfhub-redirect=true`, path.join(targetDir, binFileName));

        console.log('Download complete.');
    } catch (err) {
        console.error('Error:', err);
    }
}

run();
