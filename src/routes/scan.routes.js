import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { calculateNutrition } from '../services/nutrition.service.js';

const foodsPath = path.resolve('src/data/foods.json');
const history = [];

async function loadFoods() {
  const raw = await fs.readFile(foodsPath, 'utf-8');
  const cleaned = raw.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];
  const parsed = JSON.parse(cleaned);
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
    const entry = {
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
      ...request.body,
    };
    history.unshift(entry);
    return reply.code(201).send({ status: 'saved', data: entry });
  });

  fastify.get('/api/history', async () => {
    return { items: history };
  });
}
