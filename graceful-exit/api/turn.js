import { buildSystemPrompt, clamp } from '../director.mjs';

const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const {
      nextRound = 2,
      state = { escape: 0, suspicion: 10, dignity: 100, sobCount: 0, probedBoss: false },
      history = [],
      trumpUsedNow = null,
      customApiKey = ''
    } = body;

    const apiKey = (customApiKey && customApiKey.trim()) || process.env.DEEPSEEK_API_KEY || '';
    if (!apiKey) {
      return res.status(400).json({ error: '服务端未配置 DEEPSEEK_API_KEY 环境变量。' });
    }

    const systemPrompt = buildSystemPrompt({ nextRound, state, trumpUsedNow });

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
    const timer = setTimeout(() => controller.abort(), 26000);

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
      return res.status(apiRes.status).json({
        error: `DeepSeek 接口返回错误 (${apiRes.status})`,
        detail: errText.slice(0, 300)
      });
    }

    const payload = await apiRes.json();
    const content = payload?.choices?.[0]?.message?.content;
    if (!content) {
      return res.status(502).json({ error: 'DeepSeek 返回内容为空' });
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      const match = content.match(/\{[\s\S]*\}/);
      if (!match) {
        return res.status(502).json({ error: 'AI 返回格式异常，未能解析 JSON' });
      }
      parsed = JSON.parse(match[0]);
    }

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

    if (specialEnding === 'moved_china' && state.sobCount < 2) specialEnding = null;
    if (specialEnding === 'mystic_master' && state.suspicion >= 55) specialEnding = null;
    if (specialEnding === 'fishing_buddy' && (!state.probedBoss || state.suspicion >= 65)) specialEnding = null;

    return res.status(200).json({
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
    });
  } catch (err) {
    console.error('[api/turn error]', err);
    return res.status(500).json({
      error: err.name === 'AbortError' ? '张总思考太久超时了，请点一下重试' : (err.message || '服务器内部错误')
    });
  }
}
