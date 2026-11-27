const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const path = require('path');
const mongoose = require('mongoose');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// --- 1. CLOUDINARY KONFİQURASİYASI ---
cloudinary.config({ 
  cloud_name: 'r6plw6um', 
  api_key: '577212223721255', 
  api_secret: 'P8oerN6DeEgEtW8gFDT4J9bO4GM' 
});

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: { folder: 'adil-ami', allowed_formats: ['jpg', 'png', 'jpeg'] },
});
const upload = multer({ storage: storage });

// --- 2. MONGODB KONFİQURASİYASI ---
mongoose.connect('SIZIN_MONGODB_LINKINIZ')
  .then(() => console.log('MongoDB-yə qoşuldu!'))
  .catch(err => console.error('MongoDB xətası:', err));

// Modellər
const Mesaj = mongoose.model('Mesaj', new mongoose.Schema({ ad: String, metn: String, tarix: { type: Date, default: Date.now } }));
const Stiker = mongoose.model('Stiker', new mongoose.Schema({ ad: String, sayi: { type: Number, default: 0 } }));
const Foto = mongoose.model('Foto', new mongoose.Schema({ ad: String, url: String, likes: { type: Number, default: 0 }, tarix: { type: Date, default: Date.now } }));

// --- 3. SOCKET.IO (Real-time) ---
io.on('connection', async (socket) => {
    const mesajlar = await Mesaj.find().sort({ tarix: -1 }).limit(100);
    const guller = await Stiker.findOne({ ad: 'gul' });
    const fotolar = await Foto.find().sort({ tarix: -1 });

    socket.emit('ilkinMelumat', { 
        mesajlar, 
        gulSayi: guller ? guller.sayi : 0,
        fotolar
    });

    socket.on('mesajGonder', async (data) => {
        const yeniMesaj = new Mesaj({ ad: data.ad, metn: data.metn });
        await yeniMesaj.save();
        io.emit('yeniMesaj', yeniMesaj);
    });

    socket.on('gulGonder', async () => {
        const gul = await Stiker.findOneAndUpdate({ ad: 'gul' }, { $inc: { sayi: 1 } }, { new: true, upsert: true });
        io.emit('gulYenilendi', gul.sayi);
    });

    socket.on('likeGonder', async (id) => {
        const foto = await Foto.findByIdAndUpdate(id, { $inc: { likes: 1 } }, { new: true });
        io.emit('likeYenilendi', { id: foto._id, likes: foto.likes });
    });
});

// --- 4. ŞƏKİL YÜKLƏMƏ API-Sİ ---
app.post('/upload', upload.single('foto'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ xeta: 'Şəkil seçilmədi' });
        
        const yeniFoto = new Foto({ 
            ad: req.body.ad || 'Anonim', 
            url: req.file.path 
        });
        await yeniFoto.save();
        
        io.emit('yeniFoto', yeniFoto);
        res.status(200).json({ success: true, foto: yeniFoto });
    } catch (error) {
        res.status(500).json({ xeta: 'Yükləmə xətası' });
    }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server işləyir. Port: ${PORT}`));
