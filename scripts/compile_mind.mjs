import fs from 'fs';
import { CompilerBase } from '../node_modules/mind-ar/src/image-target/compiler-base.js';
import { buildTrackingImageList } from '../node_modules/mind-ar/src/image-target/image-list.js';
import { extractTrackingFeatures } from '../node_modules/mind-ar/src/image-target/tracker/extract-utils.js';
import '../node_modules/mind-ar/src/image-target/detector/kernels/cpu/index.js';

class PureNodeCompiler extends CompilerBase {
  createProcessCanvas(img) {
    return {
      width: img.width,
      height: img.height,
      getContext: () => ({
        drawImage: () => {},
        getImageData: () => ({ data: img.rgbaData })
      })
    };
  }

  compileTrack({ progressCallback, targetImages, basePercent }) {
    return new Promise((resolve) => {
      const percentPerImage = (100 - basePercent) / targetImages.length;
      let percent = 0;
      const list = [];
      for (let i = 0; i < targetImages.length; i++) {
        const targetImage = targetImages[i];
        const imageList = buildTrackingImageList(targetImage);
        const percentPerAction = percentPerImage / imageList.length;
        const trackingData = extractTrackingFeatures(imageList, () => {
          percent += percentPerAction;
          progressCallback(basePercent + percent);
        });
        list.push(trackingData);
      }
      resolve(list);
    });
  }
}

const rgbaPath = 'C:/Users/Zifrikc-Gaming/.gemini/antigravity/brain/2f40f292-fe87-4581-a5f5-86c0dd2622a8/scratch/target_600x450.rgba';
const outMindPath = 'D:/Archivos/GitHub/HologramQRGTA/public/targets/target.mind';

const rawBuf = fs.readFileSync(rgbaPath);
const fakeImg = {
  width: 600,
  height: 450,
  rgbaData: new Uint8ClampedArray(rawBuf.buffer, rawBuf.byteOffset, rawBuf.byteLength)
};

console.log('Compiling target.mind with MindAR FREAK & pyramid feature extractor...');
const compiler = new PureNodeCompiler();
let lastPct = -10;
await compiler.compileImageTargets([fakeImg], (pct) => {
  if (pct - lastPct >= 20) {
    console.log(`  Progress: ${pct.toFixed(1)}%`);
    lastPct = pct;
  }
});

const exportedBuffer = compiler.exportData();
fs.writeFileSync(outMindPath, exportedBuffer);

// Verify round-trip import
const verify = compiler.importData(exportedBuffer);
const mCount = verify[0].matchingData.reduce((acc, kf) => acc + kf.maximaPoints.length + kf.minimaPoints.length, 0);
console.log(`SUCCESS! Saved ${outMindPath} (${(exportedBuffer.byteLength / 1024).toFixed(1)} KB) | Verified feature keypoints: ${mCount}`);
