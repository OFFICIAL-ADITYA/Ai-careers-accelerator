import { existsSync } from 'node:fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ALL_MODELS,
  Assessment,
  CareerRole,
  Job,
  Skill,
  User,
  ensureAllIndexes,
} from '../src/models/index.js';
import { runSeed } from '../src/scripts/seed.js';

const LOCAL_SYSTEM_MONGOD_PATHS = [
  process.env.MONGO_SYSTEM_BINARY,
  'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
].filter(Boolean);

describe('Mongoose 26 Models, Indexes & Idempotent Seed (TASK-012 & TASK-014)', () => {
  let mongoServer;

  beforeAll(async () => {
    if (process.env.TEST_MONGODB_URI) {
      await mongoose.connect(process.env.TEST_MONGODB_URI, {
        dbName: 'careerpilot_integration_test',
      });
      return;
    }

    const systemBinary = LOCAL_SYSTEM_MONGOD_PATHS.find((p) => existsSync(p));
    mongoServer = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary } } : { binary: { version: '7.0.14' } }
    );
    await mongoose.connect(mongoServer.getUri(), { dbName: 'careerpilot_integration_test' });
  }, 120000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('registers all 26 collections and creates all indexes cleanly', async () => {
    expect(ALL_MODELS).toHaveLength(26);
    await ensureAllIndexes();

    const userIndexes = await User.collection.indexes();
    expect(userIndexes.some((idx) => idx.key.email === 1 && idx.unique === true)).toBe(true);
  });

  it('hides sensitive User fields via select: false by default', async () => {
    const created = await User.create({
      email: 'secure.check@example.com',
      passwordHash: '$2b$12$examplehashvalue12345678901234567890123456',
      fullName: 'Test User',
    });

    const fetched = await User.findById(created._id).lean();
    expect(fetched.passwordHash).toBeUndefined();
    expect(fetched.email).toBe('secure.check@example.com');
  });

  it('seeds >=120 skills, >=6 roles, >=15 demo jobs, and >=4 assessments idempotently', async () => {
    const first = await runSeed();
    const second = await runSeed();

    expect(first.skillsCount).toBeGreaterThanOrEqual(120);
    expect(first.careerRolesCount).toBeGreaterThanOrEqual(6);
    expect(first.jobsCount).toBeGreaterThanOrEqual(15);
    expect(first.assessmentsCount).toBeGreaterThanOrEqual(4);

    // Zero duplicate documents created when executed twice
    expect(second).toEqual(first);
    expect(await Skill.countDocuments()).toBe(first.skillsCount);
    expect(await CareerRole.countDocuments()).toBe(first.careerRolesCount);
    expect(await Job.countDocuments({ isDemoData: true })).toBe(first.jobsCount);
    expect(await Assessment.countDocuments({ validationStatus: 'human_verified' })).toBe(
      first.assessmentsCount
    );
  });
});
