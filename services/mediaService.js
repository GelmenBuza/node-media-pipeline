const sharp = require('sharp');
const path = require("node:path");
const fs = require("node:fs");

function escapeXml(str) {
    return String(str).replace(/[&<>'"]/g, (ch) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;'
    }[ch]));
}

function createWatermarkSvg(text, width) {
    const safeText = escapeXml(text);
    const svgWidth = Math.min(width, 400);
    const svg = `
    <svg width="${svgWidth}" height="48" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="${svgWidth}" height="48" rx="6" fill="rgba(0,0,0,0.45)" />
      <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle"
            font-family="Arial, sans-serif" font-size="18" fill="rgba(255,255,255,0.9)">
        ${safeText}
      </text>
    </svg>
  `;
    return Buffer.from(svg);
}

async function processImage(buffer, options = {}) {
    const unicId = crypto.randomUUID()

    let quality = parseInt(options.quality, 10);
    if (isNaN(quality) || quality < 30 || quality > 95) {
        quality = 80;
    }

    let watermarkText = options.watermarkText ? String(options.watermarkText).trim() : '';

    if (watermarkText.length > 30) {
        watermarkText = watermarkText.substr(0, 30) + '...';
    }


    const uploadDir = path.join(__dirname, '..', 'uploads');
    const thumbPath = path.join(uploadDir, `${unicId}-thumb.webp`);
    const fullPath = path.join(uploadDir, `${unicId}-full.webp`);

    try {
        const baseImage = sharp(buffer).rotate()
        const originalMeta = await baseImage.metadata()

        if (!originalMeta.width || !originalMeta.height) {
            throw new Error('Не удалось получить мета данные изображения')
        }
        await baseImage.clone().resize(300, 300, {
            fit: 'cover',
            position: 'centre',
        }).webp({quality: 75}).toFile(thumbPath);

        let mainImage = await baseImage.clone().resize({width: 1200, withoutEnlargement: true});

        const mainMeta = await mainImage.metadata()

        if (watermarkText) {
            const safeSvgWidth = Math.min(mainMeta.width - 20, 400);
            const svgBuffer = createWatermarkSvg(watermarkText, safeSvgWidth)

            mainImage = mainImage.composite([{input: svgBuffer, gravity: 'southeast'}])
        }
        await mainImage.webp({quality}).toFile(fullPath);

        const thumpStats = fs.statSync(thumbPath);
        const fullStats = fs.statSync(fullPath);
        const originalSize = buffer.length
        const finalSize = fullStats.size
        const compressionPercent = Math.round(((originalSize - finalSize) / originalSize) * 100)


        return {
            id: unicId,
            originalFormat: originalMeta.format,
            originalSize,
            finalSize,
            compressionPercent: compressionPercent > 0 ? compressionPercent : 0,
            width: mainMeta.width,
            height: mainMeta.height,
            thumbUrl: `/uploads/${unicId}-thumb.webp`,
            fullUrl: `/uploads/${unicId}-full.webp`
        }
    } catch (error) {
        throw new Error(`Ошибка обработки изображения: ${error.message}`);
    }
}

module.exports = {processImage};