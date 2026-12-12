function isJpeg(buf) {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function isPng(buf) {
    const correctBytes = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
    for (let i = 0; i < correctBytes.length; i++) {
        if (buf[i] !== correctBytes[i]) {
            return false;
        }
    }
    return true
}

function isWebP(buf) {
    const riffTag = buf.subarray(0, 4).toString('ascii');
    const webpTag = buf.subarray(8, 12).toString('ascii');

    return riffTag === "RIFF" && webpTag === "WEBP";
}


function detectImageFormat(buffer) {
    if (!buffer) {
        return null;
    }

    if (buffer.length < 12) {
        return null;
    }

    const format = isJpeg(buffer) ? 'JPEG' : isPng(buffer) ? 'PNG' : isWebP(buffer) ? 'WEBP' : null;

    if (!format) {
        return null;
    }

    return format;

}

module.exports = {detectImageFormat};