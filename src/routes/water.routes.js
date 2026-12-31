import fs from 'node:fs/promises';
import path from 'node:path';

const waterPath = path.resolve('src/data/water.json');
const reminderPath = path.resolve('src/data/water-reminder.json');

const TARGET_BY_CATEGORY = {
  anak: 1600,
  dewasa: 2000,
  'ibu-hamil': 2300,
};

const DEFAULT_REMINDER = {
  enabled: true,
  intervalHours: 2,
  startTime: '07:00',
  endTime: '21:00',
  slots: ['07:00', '09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00'],
  soundEnabled: true,
};

function normalizeKategori(value) {
  if (value === 'anak' || value === 'ibu-hamil') return value;
  return 'dewasa';
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function timeNow() {
  return new Date().toTimeString().slice(0, 5);
}

function parseTimeToMinutes(hhmm, fallback) {
  if (typeof hhmm !== 'string' || !/^\d{2}:\d{2}$/.test(hhmm)) return fallback;
  const [h, m] = hhmm.split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return fallback;
  return h * 60 + m;
}

function buildSlots(startTime, endTime, intervalHours) {
  const start = parseTimeToMinutes(startTime, 7 * 60);
  const end = parseTimeToMinutes(endTime, 21 * 60);
  const step = Math.max(1, Number(intervalHours) || 2) * 60;
  const slots = [];

  for (let mins = start; mins <= end; mins += step) {
    const h = String(Math.floor(mins / 60)).padStart(2, '0');
    const m = String(mins % 60).padStart(2, '0');
    slots.push(`${h}:${m}`);
  }
  return slots;
}

async function readJson(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    const cleaned = raw.replace(/^\uFEFF/, '').trim();
    return cleaned ? JSON.parse(cleaned) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function createDayRecord(date, kategori) {
  const key = normalizeKategori(kategori);
  return {
    date,
    kategori: key,
    glassMl: 250,
    targetMl: TARGET_BY_CATEGORY[key],
    glasses: 0,
    logs: [],
  };
}

function serializeDay(record) {
  const glassMl = Number(record.glassMl) || 250;
  const glasses = Math.max(0, Number(record.glasses) || 0);
  return {
    ...record,
    glassMl,
    glasses,
    totalMl: glasses * glassMl,
  };
}

export default async function waterRoutes(fastify) {
  fastify.get('/api/water', async (request) => {
    const date = String(request.query?.tanggal || todayKey());
    const kategori = normalizeKategori(request.query?.kategori);
    const store = await readJson(waterPath, {});
    const record = store[date]
      ? { ...createDayRecord(date, kategori), ...store[date], kategori }
      : createDayRecord(date, kategori);

    return serializeDay(record);
  });

  fastify.post('/api/water/drink', async (request, reply) => {
    const body = request.body || {};
    const date = String(body.tanggal || todayKey());
    const kategori = normalizeKategori(body.kategori);
    const delta = Number.isFinite(Number(body.deltaGlasses))
      ? Number(body.deltaGlasses)
      : 1;

    const store = await readJson(waterPath, {});
    const current = store[date]
      ? { ...createDayRecord(date, kategori), ...store[date], kategori }
      : createDayRecord(date, kategori);

    const nextGlasses = Math.max(0, current.glasses + delta);
    const logs = Array.isArray(current.logs) ? [...current.logs] : [];

    if (delta > 0) {
      logs.unshift({
        id: Date.now().toString(),
        ml: Number(body.ml) || current.glassMl || 250,
        time: timeNow(),
      });
    }

    const updated = {
      ...current,
      kategori,
      targetMl: TARGET_BY_CATEGORY[kategori],
      glasses: nextGlasses,
      logs,
    };

    store[date] = updated;
    await writeJson(waterPath, store);

    return reply.code(200).send({ status: 'ok', data: serializeDay(updated) });
  });

  fastify.post('/api/water/reset', async (request) => {
    const body = request.body || {};
    const date = String(body.tanggal || todayKey());
    const kategori = normalizeKategori(body.kategori);

    const store = await readJson(waterPath, {});
    const resetRecord = createDayRecord(date, kategori);
    store[date] = resetRecord;
    await writeJson(waterPath, store);

    return { status: 'reset', data: serializeDay(resetRecord) };
  });

  fastify.get('/api/water/reminder', async () => {
    const saved = await readJson(reminderPath, DEFAULT_REMINDER);
    return { ...DEFAULT_REMINDER, ...saved };
  });

  fastify.put('/api/water/reminder', async (request, reply) => {
    const body = request.body || {};
    const current = await readJson(reminderPath, DEFAULT_REMINDER);

    const enabled =
      typeof body.enabled === 'boolean' ? body.enabled : current.enabled;
    const intervalHours = Math.min(
      12,
      Math.max(1, Number(body.intervalHours) || current.intervalHours || 2)
    );
    const startTime =
      typeof body.startTime === 'string' && /^\d{2}:\d{2}$/.test(body.startTime)
        ? body.startTime
        : current.startTime;
    const endTime =
      typeof body.endTime === 'string' && /^\d{2}:\d{2}$/.test(body.endTime)
        ? body.endTime
        : current.endTime;
    const soundEnabled =
      typeof body.soundEnabled === 'boolean'
        ? body.soundEnabled
        : current.soundEnabled;

    const slots = Array.isArray(body.slots) && body.slots.length > 0
      ? body.slots
      : buildSlots(startTime, endTime, intervalHours);

    const nextReminder = {
      enabled,
      intervalHours,
      startTime,
      endTime,
      slots,
      soundEnabled,
    };

    await writeJson(reminderPath, nextReminder);
    return reply.code(200).send({ status: 'saved', data: nextReminder });
  });
}
