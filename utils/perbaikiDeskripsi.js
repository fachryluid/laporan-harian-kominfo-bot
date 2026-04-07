const axios = require('axios');
const { GoogleGenAI } = require('@google/genai');

function getGeminiClient() {
  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!geminiApiKey) return null;
  return new GoogleGenAI({ apiKey: geminiApiKey });
}

async function callGeminiAPI(prompt) {
  const ai = getGeminiClient();
  if (!ai) return null;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: {
      thinkingConfig: {
        thinkingBudget: 0,
      },
      temperature: 0.25,
    },
  });

  const text = response.text;
  return text || null;
}

async function callOllamaAPI(prompt) {
  const url = 'https://api-chat.buolkab.go.id/v1/chat';
  const payload = {
    model: 'hf.co/QuantFactory/gemma2-9b-cpt-sahabatai-v1-instruct-GGUF',
    prompt,
    stream: false,
  };
  const res = await axios.post(url, payload);
  return res.data?.response || null;
}

function buildPrompt(desk, unitKerja, jabatan) {
  return `
Anda adalah asisten penyusun laporan harian ASN.

Tugas Anda: ubah input singkat menjadi SATU kalimat laporan harian yang formal, jelas, dan proporsional.

Aturan wajib:
1. Gunakan bahasa Indonesia baku gaya administrasi pemerintahan.
2. Tetap berdasarkan fakta pada input; jangan menambah detail teknis fiktif.
3. Cerminkan konteks jabatan dan unit kerja secara alami (implisit), tidak berlebihan.
4. Hindari hiperbola dan frasa bombastis (contoh: "sangat luar biasa", "secara masif", dll).
5. Panjang ideal 12-28 kata, satu kalimat utuh, aktif, dan mudah dipahami.
6. Jangan gunakan label/pembuka seperti "Hasil:", "Perbaikan:", atau bullet list.

Input:
- Teks asli: "${desk}"
- Unit kerja: "${unitKerja}"
- Jabatan: "${jabatan}"

Keluarkan hanya 1 kalimat final.
`;
}

/**
 * Fungsi utama untuk memperbaiki deskripsi kegiatan.
 * Prioritas: Gemini API -> fallback Ollama API.
 */
exports.perbaikiDeskripsi = async function (desk, unitKerja = '', jabatan = '') {
  const prompt = buildPrompt(desk, unitKerja, jabatan);
  const hasGeminiKey = !!process.env.GEMINI_API_KEY;

  if (hasGeminiKey) {
    const startTime = Date.now();
    try {
      console.log('⏳ Mencoba perbaikan dengan Gemini API...');
      const result = await callGeminiAPI(prompt);
      const duration = Date.now() - startTime;
      console.log(`⏱️ Waktu respons Gemini API: ${duration}ms`);
      if (result) {
        console.log('✅ Berhasil menggunakan Gemini API.');
        return { text: result, duration };
      }
      console.warn('⚠️ Gemini API tidak memberikan hasil, mencoba fallback ke API lokal.');
    } catch (err) {
      const duration = Date.now() - startTime;
      const errorMessage = err.message || 'Terjadi kesalahan tidak diketahui';
      console.warn(`⚠️ Gagal menggunakan Gemini API: ${errorMessage}. Waktu: ${duration}ms. Mencoba fallback.`);
    }
  } else {
    console.log('ℹ️ GEMINI_API_KEY tidak diatur, langsung menggunakan API lokal.');
  }

  const startTime = Date.now();
  try {
    console.log('⏳ Mencoba perbaikan dengan API lokal...');
    const result = await callOllamaAPI(prompt);
    const duration = Date.now() - startTime;
    console.log(`⏱️ Waktu respons API lokal: ${duration}ms`);
    if (result) {
      console.log('✅ Berhasil menggunakan API lokal.');
      return { text: result, duration };
    }
    console.warn('⚠️ API lokal tidak memberikan hasil, mengembalikan teks asli.');
    return { text: desk, duration: 0 };
  } catch (err) {
    const duration = Date.now() - startTime;
    console.error(`❌ Gagal generate dengan semua provider: ${err.message}. Waktu: ${duration}ms. Mengembalikan teks asli.`);
    return { text: desk, duration: 0 };
  }
};

