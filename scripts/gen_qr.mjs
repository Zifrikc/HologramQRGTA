import QRCode from 'qrcode';
import fs from 'fs';
import path from 'path';

const DEFAULT_URL = 'https://zifrikc.github.io/HologramQRGTA/';
const outQrPath = 'C:/Users/Zifrikc-Gaming/.gemini/antigravity/brain/2f40f292-fe87-4581-a5f5-86c0dd2622a8/scratch/raw_qr.png';

await QRCode.toFile(outQrPath, DEFAULT_URL, {
  errorCorrectionLevel: 'H',
  margin: 3,
  width: 340,
  color: {
    dark: '#071124',
    light: '#FFFFFF'
  }
});
console.log('Generated raw QR PNG for:', DEFAULT_URL);
