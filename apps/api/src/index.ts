import { pino } from 'pino';
import { createApp } from './app';
import { checkHealth, createDb } from './db';
import { loadEnv } from './env';
import { createFolderStore } from './notes/audio-store';
import { createElevenLabsTranscriber } from './notes/elevenlabs';
import { createFakeTranscriber, createFakeWriter } from './notes/fake';
import { createGroqTranscriber, createGroqWriter } from './notes/groq';
import { startNoteQueue } from './notes/queue';

const env = loadEnv();
const logger = pino();
const db = createDb(env.DATABASE_URL);

const audio = createFolderStore(env.AUDIO_DIR);
// The settings choose the services. Nothing else in the code knows which one is in use.
const transcribers = {
  fake: createFakeTranscriber,
  elevenlabs: () => createElevenLabsTranscriber(env.ELEVENLABS_API_KEY),
  groq: () => createGroqTranscriber(env.GROQ_API_KEY),
};
const writers = { fake: createFakeWriter, groq: () => createGroqWriter(env.GROQ_API_KEY) };
const queue = await startNoteQueue(
  env.DATABASE_URL,
  db,
  {
    audio,
    transcriber: transcribers[env.TRANSCRIBE_PROVIDER](),
    writer: writers[env.NOTE_PROVIDER](),
  },
  logger,
);

const app = createApp({
  logger,
  webOrigins: env.WEB_ORIGINS,
  db,
  jwtSecret: env.JWT_SECRET,
  demoSignIn: env.DEMO_SIGN_IN,
  notes: { audio, addToQueue: queue.add },
  checkHealth: () => checkHealth(db),
});

const server = app.listen(env.API_PORT, (error) => {
  if (error) {
    logger.error({ err: error }, 'API could not start');
    process.exit(1);
  }
  logger.info(`API ready on http://localhost:${env.API_PORT}`);
});

function stop() {
  server.close(() => {
    void queue
      .stop()
      .then(() => db.$disconnect())
      .then(() => process.exit(0));
  });
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
