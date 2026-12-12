const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const {detectImageFormat} = require('./utils/magicBytes');
const {processImage} = require("./services/mediaService");


const app = express();

const uploadsPath = path.join(__dirname, 'uploads')
const manifestPath = path.join(uploadsPath, 'manifest.json');

fs.mkdirSync(uploadsPath, {recursive: true})

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 1024 * 1024 * 5,
        files: 1
    }
})


app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/images', (req, res) => {

    let manifest = []
    if (fs.existsSync(manifestPath)) {
        const data = fs.readFileSync(manifestPath, 'utf-8');
        try {
            manifest = JSON.parse(data)
        } catch (error) {
            fs.writeFileSync(manifestPath, '[]', 'utf-8')
        }
    } else {
        fs.writeFileSync(manifestPath, '[]', 'utf-8')
    }

    res.status(200).json(manifest);
})

app.post('/api/images', upload.single('image'), async (req, res) => {
    if (!detectImageFormat(req.file.buffer)) {
        return res.status(400).json({error: 'Файл не является допустимым изображением'})
    }
    const {watermark, quality} = req.body
    const dataImage = await processImage(req.file.buffer, {watermarkText: watermark, quality});

    let manifest = []
    if (fs.existsSync(manifestPath)) {
        const data = fs.readFileSync(manifestPath, 'utf-8');
        try {
            manifest = JSON.parse(data)
        } catch (error) {
            fs.writeFileSync(manifestPath, '[]', 'utf-8')
        }
    } else {
        fs.writeFileSync(manifestPath, '[]', 'utf-8')
    }
    manifest.unshift(dataImage);

    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');

    res.status(201).json(dataImage);
})

app.delete('/api/images/:id', (req, res) => {
    const id = req.params.id

    let manifest = []
    if (fs.existsSync(manifestPath)) {
        const data = fs.readFileSync(manifestPath, 'utf-8');
        try {
            manifest = JSON.parse(data)
        } catch (error) {
            fs.writeFileSync(manifestPath, '[]', 'utf-8')
        }
    } else {
        fs.writeFileSync(manifestPath, '[]', 'utf-8')
    }

    const index = manifest.findIndex(item => item.id === id);
    if (index === -1) {
        return res.status(404).json({error: "Изображение не найдено"})
    }
    manifest = manifest.filter(item => item.id !== id)

    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');

    const thumbPath = path.join(uploadsPath, `${id}-thumb.webp`);
    const fullPath = path.join(uploadsPath, `${id}-full.webp`);

    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);

    res.status(201).json({message: 'Изображение успешно удалено'});
})

app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).send({error: 'Файл превышает 5 МБ'})
        }
        return res.status(400).json({error: 'Ошибка загрузки' + err.code})
    }

    console.error(err)
    res.status(500).json({error: 'Внутренняя ошибка сервера'})
})

app.listen(3000, () => console.log('Server started on port http://localhost:3000'));

module.exports = app;
