import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { buildSystemPrompt, clamp } from './director.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');

// 简易 .env 读取（零依赖）
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim();
    if (k && !(k in process.env)) process.env[k] = v;
  }
}
loadEnv();

const PORT = Number(process.env.PORT || 3456);
const DEFAULT_API_KEY = process.env.DEEPSEEK_API_KEY || '';
const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 200_000) {
        reject(new Error('Body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function handleTurn(req, res) {
  try {
    const body = await readBody(req);
    const {
      nextRound = 2,
      state = { escape: 0, suspicion: 10, dignity: 100, sobCount: 0, probedBoss: false },
      history = [],
      trumpUsedNow = null,
      customApiKey = ''
    } = body;

    const apiKey = (customApiKey && customApiKey.trim()) || DEFAULT_API_KEY;
    if (!apiKey) {
      return sendJson(res, 400, { error: '未配置 DeepSeek API Key，请在设置中填入或检查 .env 文件。' });
    }

    const systemPrompt = buildSystemPrompt({ nextRound, state, trumpUsedNow });

    // 把对话历史整理成带说话人标记的剧本上下文，放进单条 user 消息，
    // 避免 DeepSeek 在 json_object 模式下被非 JSON 的 assistant 历史消息干扰
    const transcript = history
      .slice(-14)
      .map(item => `${item.role === 'boss' ? '张总' : '小王'}：${item.text}`)
      .join('\n');

    const messages = [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `【至今为止的对话记录】\n${transcript}\n\n请严格按照系统提示中的导演节拍与去AI味要求，输出合法 JSON。`
      }
    ];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 28000);

    let apiRes;
    try {
      apiRes = await fetch(DEEPSEEK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages,
          temperature: 0.85,
          max_tokens: 1000,
          response_format: { type: 'json_object' }
        }),
        signal: controller.signal
      });
    } finally {
      clearTimeout(timer);
    }

    if (!apiRes.ok) {
      const errText = await apiRes.text().catch(() => '');
      return sendJson(res, apiRes.status, {
        error: `DeepSeek 接口返回错误 (${apiRes.status})`,
        detail: errText.slice(0, 300)
      });
    }

    const payload = await apiRes.json();
    const content = payload?.choices?.[0]?.message?.content;
    if (!content) {
      return sendJson(res, 502, { error: 'DeepSeek 返回内容为空' });
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      const match = content.match(/\{[\s\S]*\}/);
      if (!match) {
        console.error('[Raw AI content]', content);
        return sendJson(res, 502, { error: 'AI 返回格式异常，未能解析 JSON', raw: content.slice(0, 200) });
      }
      parsed = JSON.parse(match[0]);
    }

    // 程序侧数值护栏与字段清洗
    const allowedStyles = new Set(['太极', '卖惨', '发疯', '试探', '硬刚', '画饼']);
    const rawChoices = Array.isArray(parsed.next_choices) ? parsed.next_choices : [];
    const cleanChoices = rawChoices
      .filter(c => c && typeof c.text === 'string' && c.text.trim().length > 0)
      .slice(0, 3)
      .map((c, idx) => ({
        style: allowedStyles.has(c.style) ? c.style : ['太极', '卖惨', '发疯'][idx % 3],
        text: c.text.trim()
      }));

    const allowedSpecial = new Set(['moved_china', 'mystic_master', 'fishing_buddy']);
    let specialEnding = allowedSpecial.has(parsed.special_ending) ? parsed.special_ending : null;

    // 后端二次校验特殊结局条件，防止 AI 乱触发
    if (specialEnding === 'moved_china' && state.sobCount < 2) specialEnding = null;
    if (specialEnding === 'mystic_master' && state.suspicion >= 55) specialEnding = null;
    if (specialEnding === 'fishing_buddy' && (!state.probedBoss || state.suspicion >= 65)) specialEnding = null;

    const cleanResult = {
      boss_reply: typeof parsed.boss_reply === 'string' && parsed.boss_reply.trim()
        ? parsed.boss_reply.trim()
        : '行吧，你先别急着收拾包，话还没说完呢。',
      delta: {
        escape: clamp(parsed?.delta?.escape, -15, 32),
        suspicion: clamp(parsed?.delta?.suspicion, -15, 38),
        dignity: clamp(parsed?.delta?.dignity, -38, 12)
      },
      tags: {
        is_sob: Boolean(parsed?.tags?.is_sob),
        probed_boss: Boolean(parsed?.tags?.probed_boss)
      },
      special_ending: specialEnding,
      verdict: typeof parsed.verdict === 'string' ? parsed.verdict.trim() : '',
      next_choices: cleanChoices
    };

    return sendJson(res, 200, cleanResult);
  } catch (err) {
    console.error('[handleTurn error]', err);
    return sendJson(res, 500, {
      error: err.name === 'AbortError' ? '张总思考太久超时了，请点一下重试' : (err.message || '服务器内部错误')
    });
  }
}

function serveStatic(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  const relPath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const fullPath = path.resolve(PUBLIC_DIR, relPath);
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const ext = path.extname(fullPath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (req.method === 'GET' && urlPath === '/api/health') {
    return sendJson(res, 200, { ok: true, hasKey: Boolean(DEFAULT_API_KEY) });
  }
  if (req.method === 'POST' && urlPath === '/api/turn') {
    return handleTurn(req, res);
  }
  return serveStatic(req, res);
});

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) return net.address;
    }
  }
  return null;
}

server.listen(PORT, '0.0.0.0', () => {
  const lan = getLanIp();
  console.log(`\n  《体面撤退指南》本地服务已启动`);
  console.log(`  电脑访问：http://localhost:${PORT}`);
  if (lan) {
    console.log(`  手机同WiFi访问：http://${lan}:${PORT}`);
  }
  console.log('');
});
