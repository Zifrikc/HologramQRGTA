# HologramQRGTA — Grand Theft Navidad (Edición VIP: Luis)

Experiencia **WebAR (Realidad Aumentada en navegador) + Diorama 3D Cinemático** ambientada en **GTA Vice City × GTA San Andreas × GTA V** para la caja de regalo navideña de **Luis**.

## Características principales
- **Doble modo sin instalar apps**:
  - **📷 Modo Cámara RA (`MindAR + Three.js`)**: Al apuntar al código QR central (~40% de la tapa azul), el diorama del **Hotel Ocean View**, las palmeras neón navideñas, **Tommy Vercetti** (auto-riggeado con 42 huesos) y **CJ** emergen directamente encima de la caja física.
  - **🕹️ Modo 3D Libre**: Respaldo instantáneo con cámara orbital y dirección de cámara automática (ideal si hay poca luz o después de abrir la tapa).
- **Secuencia cinemática con voces IA (ElevenLabs) + Tema Oficial San Andreas**:
  - Entrada aérea estilo *Character Switch* de **GTA V** (`THUD — THUD — THUD`).
  - Globos de diálogo flotantes proyectados en 3D sobre la cabeza de cada personaje + subtítulos estilo Rockstar.
  - Cubo holográfico coleccionable de botín gamer (guiño al mouse gamer, Monster Energy y provisiones).
  - Cierre **`MISSION PASSED! ¡FELIZ NAVIDAD, LUIS! RESPECT +999`** con fuegos artificiales 3D y música oficial de *San Andreas*.
- **Estudio Imprimible integrado (`/generador_qr.html`)**:
  - Tarjeta QR lista para imprimir al tamaño exacto de tu tapa (~24 × 18 cm en hoja A4 mate).
  - Lámina descargable de **palmeras neón GTA recortables** para decorar los bordes con cinta azul.
  - Re-compilador `.mind` en 1 clic directamente en el navegador si cambias la URL final de despliegue.

## Uso local
```powershell
npm install
npm run dev
```
- Experiencia principal: `http://localhost:5173/`
- Estudio de impresión QR + Palmeras: `http://localhost:5173/generador_qr.html`
- Laboratorio de diagnóstico 3D (Test 1): `http://localhost:5173/test1_lab.html`

## Despliegue activo en producción (Vercel HTTPS)
- **URL Oficial del QR**: `https://hologramqrgta-silk.vercel.app/`
- **Estudio Imprimible en línea**: `https://hologramqrgta-silk.vercel.app/generador_qr.html`

> La tarjeta `public/targets/qr_tapa_caja_luis.png` y el marcador `public/targets/target.mind` **ya están compilados exactamente para `https://hologramqrgta-silk.vercel.app/`**.

### Opción B: Vercel / Netlify (cualquier otra URL HTTPS)
1. Despliega el repositorio en Vercel (`Build Command: npm run build`, `Output Directory: dist`).
2. Abre `https://tu-dominio.vercel.app/generador_qr.html`, pega tu URL final, descarga el nuevo **PNG del QR** y pulsa **Recompilar `target.mind`** para actualizar `public/targets/target.mind`.
