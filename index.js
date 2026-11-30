import makeWASocket, { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } from '@whiskeysockets/baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import http from 'http';

const port = process.env.PORT || 7860;
http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Bot WA Toko Aktif 24/7!\n');
}).listen(port, () => {
  console.log(`Server health-check berjalan di port ${port}`);
});

// ==========================================
// DAFTAR SINTAKS & VARIASI KATA KUNCI TOKO
// ==========================================
const ATURAN_BALASAN = [
    {
        // Salam pembuka
        kataKunci: ['assalamualaikum', 'assalamu\'alaikum', 'asalamualaikum', 'assalammualaikum', 'asslm', 'slm'],
        balasan: 'iya kakk walaikumsalam, ada yg bisa kami bantu?'
    },
    {
        // Sapaan admin
        kataKunci: ['halo min', 'haloo min', 'hallo min', 'hai min', 'halo kak', 'p min', 'permisi min'],
        balasan: 'iya halo kakk'
    },
    {
        // Pertanyaan pengertian keep
        kataKunci: ['keep itu apa', 'apa itu keep', 'maksudnya keep', 'keep maksudnya', 'sistem keep'],
        balasan: 'keep = menyimpan. kalau mau keep boleh dp kak, setelah dp nanti kami akan keep size kakanya'
    },
    {
        // Pertanyaan ketersediaan slot keep
        kataKunci: ['masih bisa keep', 'masi bisa keep', 'bisa keep', 'slot keep', 'open keep'],
        balasan: 'gasssss kakkkk. masih proses keep'
    },
    {
        // Pertanyaan jadwal kirim jika DP hari ini
        kataKunci: ['dp hari ini kapan dikirim', 'kalau dp kapan dikirim', 'kalo dp kapan dikirim', 'dp kapan kirim'],
        balasan: 'gamau langsung dilunasin aja kak? nanti kalau udah kelar langsung dikirim barangnya'
    },
    {
        // Keinginan melakukan keep
        kataKunci: ['mau keep', 'ikutan keep', 'ikut keep', 'cara keep', 'keep kak', 'keep min'],
        balasan: 'gass kak, dp minimal 100k yah, batas pelunasan 7 hari setelah rilis, lewat dari itu dp akan hangus!'
    },
    {
        // Nomor rekening / pembayaran
        kataKunci: ['norek', 'no rek', 'rek kak', 'rekening', 'tf kemana', 'transfer kemana', 'nomor dana', 'no dana', 'bca', 'bri'],
        balasan: `BRI 490301012566503\nAN : ARI SAPUTRA AMIR\n\nBCA : 8463015307\nAN : ARI SAPUTRA AMIR\n\nDANA : 089601627101\nARI SAPUTRA AMIR`
    },
    {
        // Konfirmasi transfer masuk
        kataKunci: ['masukk', 'masuk kak', 'udah tf', 'sudah tf', 'udah transfer', 'sudah transfer', 'udah dp', 'sudah dp', 'bukti tf'],
        balasan: 'oke siap kak. ss alamat shopeenya yah, nanti kami proses'
    },
    {
        // Minta resi pengiriman
        kataKunci: ['resi', 'no resi', 'nomor resi', 'resinya'],
        balasan: 'wait kakk, nanti setelah dikirim dari pihak kantor baru kami kirim ya resinya'
    },
    {
        // Pendaftaran reseller / grosir
        kataKunci: ['open seller', 'open reseller', 'reseller', 'dropship', 'harga grosir', 'pembelian grosir'],
        balasan: 'openn kakkk. minimal pembelian 15pcs keatas yah.. harga cuma 250k'
    },
    {
        // Lama durasi pengiriman
        kataKunci: ['berapa hari pengiriman', 'berapa hari kirim', 'estimasi pengiriman', 'estimasi kirim', 'berapa lama sampai', 'brp hari sampai'],
        balasan: '2-3 hari kakk. semoga ga overload ya.'
    },
    {
        // Jadwal rilis produk
        kataKunci: ['kapan rilis', 'rilis kapan', 'jadwal rilis', 'tanggal rilis'],
        balasan: 'insyaallah bulan depan kak, stay tuned aja.'
    },
    {
        // Jadwal pengiriman barang
        kataKunci: ['kapan pengiriman', 'kapan dikirim', 'pengiriman kapan', 'dikirim kapan', 'kapan kirim'],
        balasan: 'sabar kakkk, dikit lagi pengiriman'
    },
    {
        // Pihak yang menanggung ongkir
        kataKunci: ['ongkir tanggung sendiri', 'tanggung ongkir', 'siapa yang tanggung ongkir', 'gratis ongkir', 'free ongkir'],
        balasan: 'disetiap pembelian yang tanggung ongkirnya itu pembeli kak'
    },
    {
        // Estimasi biaya ongkir
        kataKunci: ['ongkir', 'ongkos kirim', 'berapa ongkir', 'ongkirnya'],
        balasan: '20k kurang lebih kakk'
    },
    {
        // Permintaan share lokasi
        kataKunci: ['kirim lokasi', 'shareloc', 'share loc', 'share lokasi', 'minta lokasi', 'lokasinya kak'],
        balasan: 'chat wa kak. 089601627101'
    },
    {
        // Alamat toko fisik
        kataKunci: ['tokonya dimana', 'toko dimana', 'alamat toko', 'alamat store', 'storenya dimana', 'dimana tokonya'],
        balasan: 'jl tun abd razak 1 pao pao permai'
    },
    {
        // Cek ketersediaan stok
        kataKunci: ['ready stok', 'ready stock', 'stoknya ready', 'barang ready', 'ready kak', 'masih ready', 'masi ready'],
        balasan: 'wait kakk di cek dulu barangnya'
    },
    {
        // Layanan COD
        kataKunci: ['bisa cod', 'cod kak', 'cod min', 'sistem cod', 'bayar ditempat', 'bayar di tempat'],
        balasan: 'bisa kak. lok mana?'
    }
];

// Jeda waktu membalas (dalam milidetik: 1000 = 1 detik)
const JEDA_BALAS_MS = 1000;

async function jalankanBot() {
    const { state, saveCreds } = await useMultiFileAuthState('sesi_wa_toko');
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        browser: ['Bot Toko WA', 'Chrome', '1.0.0']
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
            console.log('\nSilakan pindai QR Code di bawah ini dengan WhatsApp Toko Anda:');
            qrcode.generate(qr, { small: true });
        }
        if (connection === 'close') {
            const statusCode = lastDisconnect?.error?.output?.statusCode;
            const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
            console.log(`Koneksi terputus (kode: ${statusCode}). Menyambung ulang:`, shouldReconnect);
            if (shouldReconnect) {
                setTimeout(jalankanBot, 3000);
            }
        } else if (connection === 'open') {
            console.log('✅ Bot WhatsApp Toko AKTIF dengan pencocokan kata kunci fleksibel!');
        }
    });

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;

        for (const msg of messages) {
            try {
                // Abaikan pesan dari diri sendiri, status, atau pesan grup (@g.us)
                if (!msg.message || msg.key.fromMe) continue;
                const pengirim = msg.key.remoteJid;
                if (!pengirim || pengirim.endsWith('@g.us') || pengirim === 'status@broadcast') continue;

                // Ambil isi teks pesan masuk & bersihkan tanda baca
                const teksAsli = (
                    msg.message.conversation ||
                    msg.message.extendedTextMessage?.text ||
                    ''
                ).trim();

                if (!teksAsli) continue;

                const teksBersih = teksAsli
                    .toLowerCase()
                    .replace(/[?!.,]/g, ' ')
                    .replace(/\s+/g, ' ')
                    .trim();

                // Cari aturan yang kata kuncinya terkandung di dalam pesan pembeli
                const cocok = ATURAN_BALASAN.find((item) =>
                    item.kataKunci.some((kunci) => teksBersih.includes(kunci.toLowerCase()))
                );

                if (cocok) {
                    console.log(`[MASUK] ${pengirim}: "${teksAsli}" -> Membalas...`);

                    await sock.sendPresenceUpdate('composing', pengirim).catch(() => {});
                    await new Promise((resolve) => setTimeout(resolve, JEDA_BALAS_MS));
                    await sock.sendPresenceUpdate('paused', pengirim).catch(() => {});

                    await sock.sendMessage(pengirim, { text: cocok.balasan });
                }
            } catch (err) {
                console.log('⚠️ Gagal memproses 1 pesan (koneksi sempat berkedip), bot tetap lanjut berjalan.');
            }
        }
    });
}

jalankanBot();
