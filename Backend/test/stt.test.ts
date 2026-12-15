import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, describe, it, mock } from 'node:test';
import express from 'express';
import { globalErrorHandler } from '@/middleware/errorMiddleware.js';
import routes from '@/routes/routes.js';

const API_KEY = 'kunci-uji-rahasia';
const STT_RESULT = {
   text: 'Sarimi laku tiga bungkus',
   durasi_s: 3.26,
   waktu_s: 3.1,
   ditolak: null,
};

type Recorded = { url?: string; key?: string; type?: string; body: Buffer };

const recorded: Recorded[] = [];
let reply: (res: ServerResponse) => void;
let sttServer: Server;
let apiServer: Server;
let apiUrl: string;
let sttUrl: string;

const listen = async (server: Server) => {
   server.listen(0, '127.0.0.1');
   await once(server, 'listening');
   return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};

const replyJson = (status: number, body: unknown) => (res: ServerResponse) => {
   res.writeHead(status, { 'Content-Type': 'application/json' });
   res.end(typeof body === 'string' ? body : JSON.stringify(body));
};

const send = async (
   options: {
      bytes?: Uint8Array<ArrayBuffer>;
      type?: string;
      name?: string;
      field?: string;
   } = {},
) => {
   const {
      bytes = new Uint8Array([1, 2, 3, 4]),
      type = 'audio/webm;codecs=opus',
      name = 'rekaman.webm',
      field = 'audio',
   } = options;
   const form = new FormData();
   form.append(field, new Blob([bytes], { type }), name);
   const response = await fetch(`${apiUrl}/api/stt/transcribe`, {
      method: 'POST',
      body: form,
   });
   const text = await response.text();
   return { status: response.status, text, json: JSON.parse(text) };
};

describe('POST /api/stt/transcribe', () => {
   before(async () => {
      sttServer = createServer((req, res) => {
         const chunks: Buffer[] = [];
         req.on('data', (chunk) => chunks.push(chunk));
         req.on('end', () => {
            recorded.push({
               url: req.url,
               key: req.headers['x-api-key'] as string,
               type: req.headers['content-type'],
               body: Buffer.concat(chunks),
            });
            reply(res);
         });
      });
      sttUrl = await listen(sttServer);

      const app = express();
      app.use('/api', routes);
      app.use(globalErrorHandler);
      apiServer = createServer(app);
      apiUrl = await listen(apiServer);
   });

   after(() => {
      for (const server of [apiServer, sttServer]) {
         server.closeAllConnections();
         server.close();
      }
   });

   beforeEach(() => {
      recorded.length = 0;
      reply = replyJson(200, STT_RESULT);
      process.env.STT_URL = sttUrl;
      process.env.STT_API_KEY = API_KEY;
      mock.restoreAll();
   });

   it('meneruskan audio dengan kunci dan mengembalikan JSON STT apa adanya', async () => {
      const result = await send({
         bytes: new TextEncoder().encode('ISI-AUDIO'),
      });

      assert.equal(result.status, 200);
      assert.deepEqual(result.json, STT_RESULT);
      assert.equal(recorded.length, 1);
      assert.equal(recorded[0].url, '/transcribe');
      assert.equal(recorded[0].key, API_KEY);
      assert.match(recorded[0].type ?? '', /^multipart\/form-data/);
      const body = recorded[0].body.toString('latin1');
      assert.match(body, /name="audio"; filename="rekaman\.webm"/);
      assert.ok(body.includes('ISI-AUDIO'));
   });

   it('meneruskan hasil penolakan STT sebagai 200', async () => {
      const rejected = {
         ...STT_RESULT,
         text: '',
         waktu_s: 0,
         ditolak: 'senyap',
      };
      reply = replyJson(200, rejected);

      const result = await send({ type: 'audio/mp4', name: 'rekaman.m4a' });

      assert.equal(result.status, 200);
      assert.deepEqual(result.json, rejected);
   });

   it('400 jika tidak ada berkas', async () => {
      const response = await fetch(`${apiUrl}/api/stt/transcribe`, {
         method: 'POST',
      });

      assert.equal(response.status, 400);
      assert.equal(recorded.length, 0);
   });

   it('400 jika nama field salah', async () => {
      const result = await send({ field: 'file' });

      assert.equal(result.status, 400);
      assert.equal(recorded.length, 0);
   });

   it('415 jika tipe bukan audio', async () => {
      const result = await send({ type: 'text/plain', name: 'a.txt' });

      assert.equal(result.status, 415);
      assert.equal(recorded.length, 0);
   });

   it('413 jika berkas lebih dari 5 MB', async () => {
      const result = await send({ bytes: new Uint8Array(5 * 1024 * 1024 + 1) });

      assert.equal(result.status, 413);
      assert.equal(recorded.length, 0);
   });

   it('500 yang jelas jika STT_API_KEY kosong', async () => {
      process.env.STT_API_KEY = '';

      const result = await send();

      assert.equal(result.status, 500);
      assert.match(result.json.msg, /STT_API_KEY/);
      assert.equal(recorded.length, 0);
   });

   it('503 jika STT mati', async () => {
      const closed = createServer();
      const closedUrl = await listen(closed);
      closed.close();
      await once(closed, 'close');
      process.env.STT_URL = closedUrl;

      const result = await send();

      assert.equal(result.status, 503);
   });

   it('503 jika STT melewati batas waktu 30 detik', async () => {
      const originalTimeout = AbortSignal.timeout.bind(AbortSignal);
      const timeout = mock.method(AbortSignal, 'timeout', () =>
         originalTimeout(50),
      );
      reply = () => {};

      const result = await send();

      assert.equal(result.status, 503);
      assert.deepEqual(timeout.mock.calls[0].arguments, [30_000]);
   });

   for (const sttStatus of [401, 403]) {
      it(`502 tanpa membocorkan kunci jika STT menjawab ${sttStatus}`, async () => {
         const errorLog = mock.method(console, 'error', () => {});
         reply = replyJson(sttStatus, { detail: `kunci ${API_KEY} salah` });

         const result = await send();

         assert.equal(result.status, 502);
         assert.ok(!result.text.includes(API_KEY));
         assert.equal(errorLog.mock.callCount(), 0);
      });
   }

   it('tidak membocorkan kunci yang tidak sah sebagai header', async () => {
      const errorLog = mock.method(console, 'error', () => {});
      process.env.STT_API_KEY = 'rahasia\nbaris-dua';

      const result = await send();

      assert.equal(result.status, 503);
      assert.ok(!result.text.includes('rahasia'));
      assert.equal(errorLog.mock.callCount(), 0);
   });

   for (const [sttStatus, expected] of [
      [400, 400],
      [413, 413],
      [500, 502],
   ]) {
      it(`${expected} jika STT menjawab ${sttStatus}`, async () => {
         reply = replyJson(sttStatus, { detail: 'x' });

         const result = await send();

         assert.equal(result.status, expected);
      });
   }

   it('502 jika respons STT bukan JSON', async () => {
      reply = replyJson(200, '<html>');

      const result = await send();

      assert.equal(result.status, 502);
   });
});
