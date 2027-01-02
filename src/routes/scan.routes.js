import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { calculateNutrition } from '../services/nutrition.service.js';

const foodsPath = path.resolve('src/data/foods.json');
const historyPath = path.resolve('src/data/history.json');
const growthPath = path.resolve('src/data/growth.json');

const DEFAULT_GROWTH = {
  anak: [
    { tanggal: '2026-08-14', beratKg: 24, tinggiCm: 110 },
    { tanggal: '2026-09-14', beratKg: 25.2, tinggiCm: 113 },
    { tanggal: '2026-10-14', beratKg: 27, tinggiCm: 115.5 },
    { tanggal: '2026-11-14', beratKg: 28.8, tinggiCm: 118 },
    { tanggal: '2026-12-14', beratKg: 30, tinggiCm: 120 },
  ],
  'ibu-hamil': [
    { tanggal: '2026-08-14', beratKg: 53, tinggiCm: 158 },
    { tanggal: '2026-09-14', beratKg: 54.5, tinggiCm: 158 },
    { tanggal: '2026-10-14', beratKg: 56, tinggiCm: 158 },
    { tanggal: '2026-11-14', beratKg: 57, tinggiCm: 158 },
    { tanggal: '2026-12-14', beratKg: 58, tinggiCm: 158 },
  ],
};

async function readJsonFile(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    const cleaned = raw.replace(/^\uFEFF/, '').trim();
    return cleaned ? JSON.parse(cleaned) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJsonFile(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

async function loadFoods() {
  const parsed = await readJsonFile(foodsPath, []);
  if (Array.isArray(parsed)) return parsed;
  if (Array.isArray(parsed?.items)) return parsed.items;
  return [];
}

function normalizeScanResult(data, fallbackName = 'Makanan Terdeteksi') {
  const grams = Number(data?.grams) || 200;
  const carbs = Number(data?.nutrition?.carbs) || 0;
  const protein = Number(data?.nutrition?.protein) || 0;
  const fat = Number(data?.nutrition?.fat) || 0;
  const calories =
    Number(data?.calories) || Math.round(carbs * 4 + protein * 4 + fat * 9);

  return {
    foodName: String(data?.foodName || fallbackName).trim(),
    grams,
    calories,
    nutrition: { carbs, protein, fat },
    evaluation: {
      isSuitable: Boolean(data?.evaluation?.isSuitable ?? true),
      title: String(data?.evaluation?.title || 'Perlu diperhatikan'),
      description: String(
        data?.evaluation?.description ||
          'Estimasi gizi berdasarkan foto piring; sesuaikan porsi dengan usia anak.'
      ),
    },
    suggestion: {
      emoji: String(data?.suggestion?.emoji || '🥦'),
      title: String(data?.suggestion?.title || 'Tambahkan Sayur & Buah'),
      description: String(
        data?.suggestion?.description ||
          'Lengkapi piring anak dengan serat dan vitamin.'
      ),
    },
  };
}

async function analyzePhotoWithGemini(buffer, mimeType) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        inlineData: {
          data: buffer.toString('base64'),
          mimeType: mimeType || 'image/jpeg',
        },
      },
      `Identifikasi makanan pada foto piring ini (bahasa Indonesia), perkirakan berat total porsi dalam gram, lalu hitung estimasi kalori dan makronutriennya.
Balas HANYA dengan JSON valid tanpa markdown backtick dengan struktur:
{
  "foodName": "nama makanan yang terlihat",
  "grams": 250,
  "calories": 400,
  "nutrition": { "carbs": 45, "protein": 15, "fat": 16 },
  "evaluation": { "isSuitable": true, "title": "ringkasan", "description": "catatan untuk anak" },
  "suggestion": { "emoji": "🍎", "title": "saran singkat", "description": "alasan singkat" }
}`,
    ],
    config: {
      responseMimeType: 'application/json',
    },
  });

  const text = response.text?.trim();
  if (!text) return null;
  return normalizeScanResult(JSON.parse(text));
}

function normalizeKategori(value) {
  return value === 'ibu-hamil' ? 'ibu-hamil' : 'anak';
}

export default async function scanRoutes(fastify) {
  fastify.post('/api/scan', async (request, reply) => {
    let foods = [];
    try {
      foods = await loadFoods();
    } catch (err) {
      request.log.error(err, 'Gagal membaca src/data/foods.json');
      return reply.code(500).send({
        message: 'Format database makanan (foods.json) tidak valid',
      });
    }

    if (request.isMultipart?.()) {
      const part = await request.file();
      if (!part) {
        return reply.code(400).send({ message: 'File foto tidak ditemukan' });
      }

      const buffer = await part.toBuffer();

      try {
        const visionResult = await analyzePhotoWithGemini(buffer, part.mimetype);
        if (visionResult) {
          return visionResult;
        }
      } catch (err) {
        request.log.warn(err, 'Gemini Vision gagal, memakai fallback lokal');
      }

      const fallbackFood = foods[0];
      if (!fallbackFood?.per100g) {
        return reply.code(500).send({ message: 'Data makanan fallback kosong' });
      }
      const grams = fallbackFood.name === 'Mie Kuah Keluarga' ? 350 : 150;
      return calculateNutrition(fallbackFood, grams, 'anak');
    }

    const { foodName, grams = 100, target = 'anak' } = request.body || {};
    if (!foodName || !String(foodName).trim()) {
      return reply.code(400).send({ message: 'Nama makanan wajib diisi' });
    }

    const keyword = String(foodName).trim().toLowerCase();
    const matched = foods.find(
      (item) =>
        typeof item?.name === 'string' &&
        item.name.toLowerCase().includes(keyword)
    );

    if (!matched) {
      return reply.code(404).send({
        message: `Data gizi untuk "${foodName}" belum tersedia`,
      });
    }

    return calculateNutrition(matched, grams, target);
  });

  fastify.post('/api/history', async (request, reply) => {
    const items = await readJsonFile(historyPath, []);
    const entry = {
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
      ...request.body,
    };
    items.unshift(entry);
    await writeJsonFile(historyPath, items);
    return reply.code(201).send({ status: 'saved', data: entry });
  });

  fastify.get('/api/history', async () => {
    const items = await readJsonFile(historyPath, []);
    return { items };
  });

  fastify.get('/api/growth', async (request) => {
    const kategori = normalizeKategori(request.query?.kategori);
    const store = await readJsonFile(growthPath, DEFAULT_GROWTH);
    return {
      kategori,
      items: Array.isArray(store?.[kategori]) ? store[kategori] : DEFAULT_GROWTH[kategori],
    };
  });

  fastify.post('/api/growth', async (request, reply) => {
    const { kategori, tanggal, beratKg, tinggiCm } = request.body || {};
    const key = normalizeKategori(kategori);
    const berat = Number(beratKg);
    const tinggi = Number(tinggiCm);

    if (!Number.isFinite(berat) || berat <= 0 || !Number.isFinite(tinggi) || tinggi <= 0) {
      return reply.code(400).send({
        message: 'beratKg dan tinggiCm wajib diisi dengan angka lebih dari 0',
      });
    }

    const store = await readJsonFile(growthPath, DEFAULT_GROWTH);
    const entry = {
      tanggal: tanggal || new Date().toISOString().slice(0, 10),
      beratKg: berat,
      tinggiCm: tinggi,
    };

    const current = Array.isArray(store?.[key]) ? store[key] : DEFAULT_GROWTH[key];
    store[key] = [...current, entry];
    await writeJsonFile(growthPath, store);
    return reply.code(201).send({ status: 'saved', data: entry });
  });
}
