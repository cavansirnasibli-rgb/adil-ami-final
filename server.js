const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const path = require('path');
const fs = require('fs'); // Fayl sistemi üçün

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

// Məlumatların saxlanılacağı fayl
const dataFile = path.join(__dirname, 'data.json');

// Başlanğıc dəyərlər
let mesajlar = [];
let gulSayi = 0;

// Əgər data.json faylı varsa, köhnə məlumatları oxu
if (fs.existsSync(dataFile)) {
    try {
        const fileData = fs.readFileSync(dataFile, 'utf8');
        const parsedData = JSON.parse(fileData);
        mesajlar = parsedData.mesajlar || [];
        gulSayi = parsedData.gulSayi || 0;
        console.log(`Yaddaşdan yükləndi: ${mesajlar.length} mesaj, ${gulSayi} gül.`);
    } catch (error) {
        console.error("Yaddaş faylı oxunarkən xəta:", error);
    }
}

// Məlumatları fayla yazan funksiya
function yaddaSaxla() {
    const data = { mesajlar, gulSayi };
    fs.writeFileSync(dataFile, JSON.stringify(data, null, 2), 'utf8');
}

io.on('connection', (socket) => {
    // İstifadəçi qoşulanda yaddaşdakı məlumatları göndəririk
    socket.emit('ilkinMelumat', { mesajlar, gulSayi });

    // Yeni mesaj gələndə
    socket.on('mesajGonder', (data) => {
        const yeniMesaj = { 
            id: Date.now(), 
            ad: data.ad, 
            metn: data.metn 
        };
        mesajlar.unshift(yeniMesaj); 
        yaddaSaxla(); // Dərhal fayla yaz
        io.emit('yeniMesaj', yeniMesaj);
    });

    // Gül göndəriləndə
    socket.on('gulGonder', () => {
        gulSayi++;
        yaddaSaxla(); // Dərhal fayla yaz
        io.emit('gulYenilendi', gulSayi);
    });
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`Uğurlu! Sayt işləyir: http://localhost:${PORT}`);
});