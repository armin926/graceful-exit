(() => {
  const STORAGE_KEY = 'graceful_exit_unlocked_v1';
  const TOTAL_ROUNDS = 5;

  // 张总手绘极简墨线头像（保温杯+眼镜）
  const BOSS_AVATAR_SVG = `
    <svg viewBox="0 0 40 40" width="36" height="36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="40" height="40" fill="#F3EFE6"/>
      <circle cx="20" cy="17" r="8.5" fill="#FBF9F4" stroke="#1C1B19" stroke-width="1.6"/>
      <path d="M12.5 14.5C13.5 9.5 17 8.5 20.5 8.5C24.5 8.5 27.5 10.5 28 14.5" stroke="#1C1B19" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="14.2" y="14.8" width="4.8" height="3.2" rx="1.2" stroke="#1C1B19" stroke-width="1.3"/>
      <rect x="21" y="14.8" width="4.8" height="3.2" rx="1.2" stroke="#1C1B19" stroke-width="1.3"/>
      <line x1="19" y1="16.4" x2="21" y2="16.4" stroke="#1C1B19" stroke-width="1.3"/>
      <path d="M17.2 21C18.8 22.1 21.2 22.1 22.8 21" stroke="#1C1B19" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M10 36C10.8 29.8 14.8 27 20 27C25.2 27 29.2 29.8 30 36" fill="#E3DDD2" stroke="#1C1B19" stroke-width="1.6"/>
      <rect x="27.5" y="24.5" width="5.5" height="9" rx="1.5" fill="#B93A2B" stroke="#1C1B19" stroke-width="1.2"/>
    </svg>`;

  // 开局固定第 1 回合（零延迟秒开，精修真人口语）
  const OPENING_BOSS_LINE =
    '小王啊，刚刷到你的请假条，理由就写了俩字“私事”？离下班就剩俩小时了，怎么这会儿突然要走？看你脸色挺好的，不像生病啊。';

  const OPENING_CHOICES = [
    {
      style: '太极',
      text: '确实不是生病，家里突然有点急事得回去一趟。手头活儿我都收尾了，绝不耽误事。'
    },
    {
      style: '卖惨',
      text: '张总，我这哪是气色好，我是发低烧烧红的……撑到现在头晕得厉害，实在有点扛不住了。',
      isSob: true
    },
    {
      style: '发疯',
      text: '其实不是生病，是我魂儿已经先下班了，肉体申请跟上节奏。'
    },
    {
      style: '试探',
      text: '手头活儿我都清完了，确实有事得早走。话说张总，我看您刚才也在收拾包，您今天也挺赶时间的吧？',
      probedBoss: true
    }
  ];

  // 8 个结局图鉴配置
  const ENDINGS = {
    master: {
      code: 'END-01',
      category: '完美结局',
      title: '《摸鱼宗师》',
      stamp: '完美撤退',
      success: true,
      hint: '成功溜走，且保住体面、没让张总起大疑心',
      fallbackVerdict: '你走得云淡风轻，张总甚至叮嘱你路上小心，周一开会还夸你懂得劳逸结合。建议直接出书。'
    },
    narrow_escape: {
      code: 'END-02',
      category: '普通成功',
      title: '《狼狈逃生》',
      stamp: '惊险脱身',
      success: true,
      hint: '溜走进度达到 100%，但体面或信任有所折损',
      fallbackVerdict: '假是请到了，高铁也赶上了，唯一的代价是全公司现在都在传你今天的离谱借口。'
    },
    busted: {
      code: 'END-03',
      category: '失败结局',
      title: '《大型穿帮现场》',
      stamp: '当场抓包',
      success: false,
      hint: '老板怀疑度爆表（或高怀疑度下假装接电话翻车）',
      fallbackVerdict: '你的演技感动了自己，但没骗过混迹职场十五年的老狐狸。请坐回工位，顺便写一下本周复盘。'
    },
    social_death: {
      code: 'END-04',
      category: '社死结局',
      title: '《社交恐怖分子》',
      stamp: '颜面扫地',
      success: false,
      hint: '体面值归零，把张总整得一言难尽',
      fallbackVerdict: '张总被你整得彻底沉默，挥挥手让你赶紧滚。你赢了自由，但周一进办公室最好自带一个地缝。'
    },
    overtime_trap: {
      code: 'END-05',
      category: '超时失败',
      title: '《反向画饼》',
      stamp: '请假失败',
      success: false,
      hint: '5 回合结束仍未把溜走进度推到 100%',
      fallbackVerdict: '聊着聊着天黑了，高铁开走了。进去时想请两小时假，出来时喜提周末免费加班大礼包。'
    },
    moved_china: {
      code: 'END-06',
      category: '隐藏结局',
      title: '《感动中国》',
      stamp: '弄巧成拙',
      success: false,
      hint: '连续卖惨用力过猛，把张总彻底整破防了',
      fallbackVerdict: '你编得太惨，张总眼眶湿润，不仅坚持亲自送你去医院，还在大群发起了“关爱小王募捐”。'
    },
    mystic_master: {
      code: 'END-07',
      category: '隐藏结局',
      title: '《职场玄学大师》',
      stamp: '玄学通关',
      success: true,
      hint: '在低怀疑度下用风水玄学成功唬住张总',
      fallbackVerdict: '张总想起自己今天确实右眼皮狂跳，居然信了！不仅秒批假条，还转你两百块让你顺手求个平安符。'
    },
    fishing_buddy: {
      code: 'END-08',
      category: '隐藏彩蛋',
      title: '《老板也是同道中人》',
      stamp: '双向奔赴',
      success: true,
      hint: '察觉张总的小秘密，并在关键时刻精准戳破',
      fallbackVerdict: '张总四下看了一眼，压低声音：“咱俩一前一后走，别让行政看见。”——高端的摸鱼，往往以双向奔赴收尾。'
    }
  };

  // 游戏状态
  let game = null;
  let lastFailedRequest = null;

  // DOM 缓存
  const $ = id => document.getElementById(id);
  const screens = {
    cover: $('screen-cover'),
    game: $('screen-game'),
    ending: $('screen-ending')
  };

  function getUnlocked() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function unlockEnding(id) {
    const list = getUnlocked();
    if (!list.includes(id)) {
      list.push(id);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      } catch {}
    }
    updateCodexCounters();
  }

  function updateCodexCounters() {
    const count = getUnlocked().length;
    const total = Object.keys(ENDINGS).length;
    $('cover-codex-count').textContent = `${count}/${total}`;
    $('ending-codex-progress').textContent = `${count}/${total}`;
  }

  function showScreen(name) {
    Object.values(screens).forEach(el => el.classList.remove('active'));
    screens[name].classList.add('active');
  }

  function clamp0100(v) {
    return Math.max(0, Math.min(100, Math.round(v)));
  }

  function initGame() {
    game = {
      round: 1,
      escape: 0,
      suspicion: 10,
      dignity: 100,
      sobCount: 0,
      probedBoss: false,
      trumps: { fake_call: false, stomach_ache: false },
      history: [{ role: 'boss', text: OPENING_BOSS_LINE }],
      busy: false,
      currentEnding: null,
      lastBossLine: OPENING_BOSS_LINE,
      lastVerdict: ''
    };
    lastFailedRequest = null;

    $('chat-feed').innerHTML = '';
    $('error-banner').classList.add('hidden');
    updateHud();
    updateTrumpsUI();
    setBossStatus('在线 · 端着保温杯站在你旁边', false);

    appendSystemPill('周五 16:00 · 你刚在钉钉提交了 2 小时“私事”请假条');
    appendBossMessage(OPENING_BOSS_LINE);
    renderChoices(OPENING_CHOICES);
    showScreen('game');
  }

  function setBossStatus(text, isTyping) {
    const el = $('boss-status');
    el.textContent = text;
    el.classList.toggle('typing', Boolean(isTyping));
  }

  function updateHud(delta = null) {
    $('round-pill').textContent = `${Math.min(game.round, TOTAL_ROUNDS)}/${TOTAL_ROUNDS}`;

    $('val-escape').textContent = `${game.escape}%`;
    $('bar-escape').style.width = `${game.escape}%`;

    $('val-suspicion').textContent = `${game.suspicion}%`;
    $('bar-suspicion').style.width = `${game.suspicion}%`;

    $('val-dignity').textContent = `${game.dignity}%`;
    $('bar-dignity').style.width = `${game.dignity}%`;

    if (delta) {
      flashDelta('escape', delta.escape, true);
      flashDelta('suspicion', delta.suspicion, false);
      flashDelta('dignity', delta.dignity, true);
    }
  }

  function flashDelta(key, amount, higherIsGood) {
    if (!amount) return;
    const el = $(`delta-${key}`);
    el.textContent = amount > 0 ? `+${amount}` : `${amount}`;
    const isGood = higherIsGood ? amount > 0 : amount < 0;
    el.className = `stat-delta show ${isGood ? 'good' : 'bad'}`;
    clearTimeout(el._t);
    el._t = setTimeout(() => {
      el.classList.remove('show');
    }, 1100);
  }

  function updateTrumpsUI() {
    $('trump-call').disabled = game.busy || game.trumps.fake_call;
    $('trump-stomach').disabled = game.busy || game.trumps.stomach_ache;
  }

  function scrollChatToBottom() {
    const feed = $('chat-feed');
    requestAnimationFrame(() => {
      feed.scrollTop = feed.scrollHeight;
    });
  }

  function appendSystemPill(text) {
    const div = document.createElement('div');
    div.className = 'sys-pill';
    div.textContent = text;
    $('chat-feed').appendChild(div);
    scrollChatToBottom();
  }

  function appendBossMessage(text) {
    const row = document.createElement('div');
    row.className = 'msg-row boss';

    const av = document.createElement('div');
    av.className = 'avatar';
    av.innerHTML = BOSS_AVATAR_SVG;

    const stack = document.createElement('div');
    stack.className = 'msg-stack';

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = text;
    stack.appendChild(bubble);

    row.appendChild(av);
    row.appendChild(stack);
    $('chat-feed').appendChild(row);
    scrollChatToBottom();
  }

  function appendPlayerMessage(text, isTrump = false) {
    const row = document.createElement('div');
    row.className = 'msg-row player';

    const av = document.createElement('div');
    av.className = 'avatar player-av';
    av.textContent = '我';

    const stack = document.createElement('div');
    stack.className = 'msg-stack';

    const bubble = document.createElement('div');
    bubble.className = `bubble${isTrump ? ' trump-bubble' : ''}`;
    bubble.textContent = text;
    stack.appendChild(bubble);

    row.appendChild(av);
    row.appendChild(stack);
    $('chat-feed').appendChild(row);
    scrollChatToBottom();
  }

  function appendTypingIndicator() {
    removeTypingIndicator();
    const row = document.createElement('div');
    row.className = 'msg-row boss';
    row.id = 'typing-row';

    const av = document.createElement('div');
    av.className = 'avatar';
    av.innerHTML = BOSS_AVATAR_SVG;

    const stack = document.createElement('div');
    stack.className = 'msg-stack';

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.innerHTML = '<span class="typing-dots"><i></i><i></i><i></i></span>';
    stack.appendChild(bubble);

    row.appendChild(av);
    row.appendChild(stack);
    $('chat-feed').appendChild(row);
    scrollChatToBottom();
  }

  function removeTypingIndicator() {
    const el = $('typing-row');
    if (el) el.remove();
  }

  function renderChoices(choices) {
    const list = $('choice-list');
    list.innerHTML = '';
    if (!choices || choices.length === 0) return;

    choices.forEach(c => {
      const btn = document.createElement('button');
      btn.className = 'choice-card';
      btn.disabled = game.busy;

      const tag = document.createElement('span');
      tag.className = `style-tag tag-${c.style}`;
      tag.textContent = c.style;

      const txt = document.createElement('span');
      txt.className = 'choice-text';
      txt.textContent = c.text;

      btn.appendChild(tag);
      btn.appendChild(txt);
      btn.addEventListener('click', () => handlePlayerChoice(c));
      list.appendChild(btn);
    });
  }

  function renderLoadingChoices() {
    $('choice-list').innerHTML = '<div class="choice-loading-hint">张总正在盯着你思考怎么回复…</div>';
  }

  function handlePlayerChoice(choice) {
    if (game.busy) return;
    if (choice.isSob || choice.style === '卖惨') game.sobCount += 1;
    if (choice.probedBoss || choice.style === '试探') game.probedBoss = true;

    appendPlayerMessage(choice.text, false);
    game.history.push({ role: 'player', text: choice.text });

    const nextRound = game.round + 1;
    requestNextTurn({ nextRound, trumpUsedNow: null });
  }

  function handleTrumpCard(type) {
    if (game.busy || game.trumps[type]) return;
    game.trumps[type] = true;
    updateTrumpsUI();

    if (type === 'fake_call') {
      const actText = '（突然举起黑屏手机贴在耳边）“喂？什么？已经在楼下等着了？好好好我马上下来！”';
      appendPlayerMessage(actText, true);
      game.history.push({ role: 'player', text: actText });

      // 高怀疑度下假装接电话直接触发翻车彩蛋！
      if (game.suspicion >= 70) {
        game.suspicion = 100;
        updateHud({ escape: 0, suspicion: 30, dignity: -15 });
        game.dignity = clamp0100(game.dignity - 15);
        const bustLine = '（就在你演得正起劲时，你手里那台手机突然大声响起了真正的来电铃声……）张总面无表情地看着你：“小王，要不你先接一下这通真的？”';
        appendBossMessage(bustLine);
        game.lastBossLine = bustLine;
        setTimeout(() => {
          triggerEnding(
            'busted',
            '对着黑屏手机大喊“马上下来”时真铃声响了——这波属于职场社死与穿帮的双重暴击。'
          );
        }, 900);
        return;
      }

      const nextRound = game.round + 1;
      requestNextTurn({ nextRound, trumpUsedNow: '假装接电话（对着黑屏手机假装接了紧急电话）' });
      return;
    }

    if (type === 'stomach_ache') {
      game.sobCount += 1;
      const actText = '（突然倒吸一口凉气，单手死死捂住胃部）“嘶……张总不好意思，中午那份外卖好像有点不干净，我胃突然绞着疼……”';
      appendPlayerMessage(actText, true);
      game.history.push({ role: 'player', text: actText });

      const nextRound = game.round + 1;
      requestNextTurn({ nextRound, trumpUsedNow: '捂肚子皱眉（突然捂住胃部称中午外卖吃坏了）' });
    }
  }

  async function requestNextTurn({ nextRound, trumpUsedNow }) {
    game.busy = true;
    lastFailedRequest = { nextRound, trumpUsedNow };
    $('error-banner').classList.add('hidden');
    updateTrumpsUI();
    renderLoadingChoices();
    setBossStatus('对方正在输入中…', true);
    appendTypingIndicator();

    try {
      const res = await fetch('/api/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nextRound,
          trumpUsedNow,
          state: {
            escape: game.escape,
            suspicion: game.suspicion,
            dignity: game.dignity,
            sobCount: game.sobCount,
            probedBoss: game.probedBoss
          },
          history: game.history
        })
      });

      const rawText = await res.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new Error(`服务连接异常 (${res.status})，请稍后点重试`);
      }
      if (!res.ok) {
        throw new Error(data.error || `请求失败 (${res.status})`);
      }

      removeTypingIndicator();
      game.busy = false;
      lastFailedRequest = null;

      // 应用数值变化
      const delta = data.delta || { escape: 0, suspicion: 0, dignity: 0 };
      game.escape = clamp0100(game.escape + (delta.escape || 0));
      game.suspicion = clamp0100(game.suspicion + (delta.suspicion || 0));
      game.dignity = clamp0100(game.dignity + (delta.dignity || 0));
      if (data.tags?.is_sob) game.sobCount += 1;
      if (data.tags?.probed_boss) game.probedBoss = true;

      game.round = nextRound;
      game.lastBossLine = data.boss_reply;
      game.history.push({ role: 'boss', text: data.boss_reply });

      updateHud(delta);
      appendBossMessage(data.boss_reply);
      setBossStatus('在线 · 正等着你下一句', false);

      // 程序硬判定结局（优先级：特殊隐藏结局 > 爆表结局 > 成功结局 > 超时失败）
      const endedId = evaluateEnding(data.special_ending, nextRound);
      if (endedId) {
        updateTrumpsUI();
        $('choice-list').innerHTML = '<div class="choice-loading-hint">本局已定，正在生成结案报告…</div>';
        setTimeout(() => {
          triggerEnding(endedId, data.verdict);
        }, 950);
        return;
      }

      // 若未结束但 AI 没给够选项，兜底 3 个安全选项防止卡死
      const choices =
        Array.isArray(data.next_choices) && data.next_choices.length >= 2
          ? data.next_choices
          : [
              { style: '太极', text: '张总您放心，我手机一直开着，真有急事随时找我，我先撤一步！' },
              { style: '卖惨', text: '实在是不好意思张总，今天确实是赶巧了，下周我肯定加倍补回来。' },
              { style: '发疯', text: '张总，您再留我十分钟，我可能要当场表演一个工位晕倒了。' }
            ];

      updateTrumpsUI();
      renderChoices(choices);
    } catch (err) {
      removeTypingIndicator();
      game.busy = false;
      updateTrumpsUI();
      setBossStatus('信号好像有点卡顿', false);
      $('error-text').textContent = err.message || '连接张总失败，请重试';
      $('error-banner').classList.remove('hidden');
      $('choice-list').innerHTML = '';
    }
  }

  function evaluateEnding(specialEnding, nextRound) {
    if (specialEnding && ENDINGS[specialEnding]) return specialEnding;
    if (game.suspicion >= 100) return 'busted';
    if (game.dignity <= 0) return 'social_death';
    if (game.escape >= 100) {
      return game.dignity >= 60 && game.suspicion < 60 ? 'master' : 'narrow_escape';
    }
    if (nextRound > TOTAL_ROUNDS) {
      return 'overtime_trap';
    }
    return null;
  }

  function triggerEnding(endingId, aiVerdict) {
    const cfg = ENDINGS[endingId] || ENDINGS.overtime_trap;
    const verdict = (aiVerdict && aiVerdict.trim()) || cfg.fallbackVerdict;

    game.currentEnding = { id: endingId, cfg, verdict };
    unlockEnding(endingId);

    $('ending-code').textContent = cfg.code;
    $('ending-category').textContent = cfg.category;
    $('ending-title').textContent = cfg.title;

    const stampEl = $('ending-stamp');
    stampEl.textContent = cfg.stamp;
    stampEl.className = `ending-stamp${cfg.success ? ' success' : ''}`;

    $('ending-boss-last').textContent = `张总最后说：“${game.lastBossLine}”`;
    $('ending-verdict').textContent = verdict;

    $('end-val-escape').textContent = `${game.escape}%`;
    $('end-val-suspicion').textContent = `${game.suspicion}%`;
    $('end-val-dignity').textContent = `${game.dignity}%`;

    showScreen('ending');
  }

  // 渲染结局图鉴
  function openCodex() {
    const unlocked = getUnlocked();
    const entries = Object.entries(ENDINGS);
    $('codex-modal-sub').textContent = `已解锁 ${unlocked.length} / ${entries.length} 个结局`;

    const list = $('codex-list');
    list.innerHTML = '';

    entries.forEach(([id, cfg]) => {
      const isOpen = unlocked.includes(id);
      const card = document.createElement('div');
      card.className = `codex-item${isOpen ? '' : ' locked'}`;
      card.innerHTML = `
        <div class="codex-item-top">
          <span class="codex-item-title">${isOpen ? cfg.title : '？？？ 未解锁结局'}</span>
          <span class="codex-badge">${cfg.category}</span>
        </div>
        <p class="codex-item-desc">${isOpen ? cfg.fallbackVerdict : `解锁线索：${cfg.hint}`}</p>
      `;
      list.appendChild(card);
    });

    $('codex-modal').classList.remove('hidden');
  }

  function closeCodex() {
    $('codex-modal').classList.add('hidden');
  }

  // Canvas 导出高清复古档案战绩海报
  function exportPoster() {
    if (!game || !game.currentEnding) return;
    const { cfg, verdict } = game.currentEnding;
    const canvas = $('poster-canvas');
    const ctx = canvas.getContext('2d');
    const W = 750;
    const H = 1120;
    canvas.width = W;
    canvas.height = H;

    // 纸张底色
    ctx.fillStyle = '#EFEAE0';
    ctx.fillRect(0, 0, W, H);

    // 内层卡片
    const pad = 42;
    ctx.fillStyle = '#FCFBF8';
    ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);
    ctx.strokeStyle = 'rgba(28, 27, 25, 0.2)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

    // 顶部栏
    ctx.fillStyle = '#8C877E';
    ctx.font = '500 22px "PingFang SC", sans-serif';
    ctx.fillText('体面撤退指南 · 结案报告', pad + 42, pad + 62);
    ctx.textAlign = 'right';
    ctx.fillText(cfg.code, W - pad - 42, pad + 62);
    ctx.textAlign = 'left';

    ctx.strokeStyle = 'rgba(28, 27, 25, 0.12)';
    ctx.beginPath();
    ctx.moveTo(pad + 42, pad + 88);
    ctx.lineTo(W - pad - 42, pad + 88);
    ctx.stroke();

    // 类别与大标题
    ctx.fillStyle = '#8C877E';
    ctx.font = '500 24px "PingFang SC", sans-serif';
    ctx.fillText(cfg.category, pad + 42, pad + 150);

    ctx.fillStyle = '#1C1B19';
    ctx.font = '700 54px "Songti SC", "STSong", serif';
    ctx.fillText(cfg.title, pad + 36, pad + 224);

    // 印章
    ctx.save();
    ctx.translate(W - pad - 130, pad + 175);
    ctx.rotate(0.14);
    const stampColor = cfg.success ? '#2A7456' : '#B93A2B';
    ctx.strokeStyle = stampColor;
    ctx.lineWidth = 4;
    ctx.strokeRect(-78, -32, 156, 64);
    ctx.fillStyle = stampColor;
    ctx.font = '700 28px "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(cfg.stamp, 0, 10);
    ctx.restore();
    ctx.textAlign = 'left';

    // 张总最后一句话
    ctx.fillStyle = '#F4F0E8';
    ctx.fillRect(pad + 42, pad + 280, W - pad * 2 - 84, 150);
    ctx.fillStyle = '#8C877E';
    ctx.fillRect(pad + 42, pad + 280, 6, 150);

    ctx.fillStyle = '#5A5751';
    ctx.font = '400 25px "PingFang SC", sans-serif';
    drawWrappedText(ctx, `张总：“${game.lastBossLine}”`, pad + 68, pad + 328, W - pad * 2 - 130, 38, 3);

    // 复盘评语
    ctx.fillStyle = '#B93A2B';
    ctx.font = '600 22px "PingFang SC", sans-serif';
    ctx.fillText('本局复盘', pad + 42, pad + 492);

    ctx.fillStyle = '#1C1B19';
    ctx.font = '400 29px "PingFang SC", sans-serif';
    drawWrappedText(ctx, verdict, pad + 42, pad + 544, W - pad * 2 - 84, 46, 5);

    // 三项数值
    const statY = pad + 810;
    ctx.strokeStyle = 'rgba(28, 27, 25, 0.14)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(pad + 42, statY - 36);
    ctx.lineTo(W - pad - 42, statY - 36);
    ctx.moveTo(pad + 42, statY + 96);
    ctx.lineTo(W - pad - 42, statY + 96);
    ctx.stroke();
    ctx.setLineDash([]);

    const stats = [
      { label: '溜走进度', val: `${game.escape}%` },
      { label: '老板怀疑', val: `${game.suspicion}%` },
      { label: '剩余体面', val: `${game.dignity}%` }
    ];
    const colW = (W - pad * 2 - 84) / 3;
    stats.forEach((s, idx) => {
      const cx = pad + 42 + colW * idx + colW / 2;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1C1B19';
      ctx.font = '700 44px "PingFang SC", sans-serif';
      ctx.fillText(s.val, cx, statY + 24);
      ctx.fillStyle = '#8C877E';
      ctx.font = '400 22px "PingFang SC", sans-serif';
      ctx.fillText(s.label, cx, statY + 64);
    });

    // 底部落款
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8C877E';
    ctx.font = '400 22px "PingFang SC", sans-serif';
    const unlockedCount = getUnlocked().length;
    ctx.fillText(`已收集结局 ${unlockedCount} / ${Object.keys(ENDINGS).length}`, pad + 42, H - pad - 42);
    ctx.textAlign = 'right';
    ctx.fillText('周五 16:00 请假攻防战', W - pad - 42, H - pad - 42);
    ctx.textAlign = 'left';

    const link = document.createElement('a');
    link.download = `体面撤退指南-${cfg.code}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const chars = Array.from(text);
    let line = '';
    let lineCount = 0;
    for (let i = 0; i < chars.length; i++) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        lineCount++;
        if (lineCount >= maxLines) {
          ctx.fillText(line.slice(0, -1) + '…', x, y);
          return;
        }
        ctx.fillText(line, x, y);
        line = chars[i];
        y += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, y);
  }

  // 事件绑定
  $('btn-start').addEventListener('click', initGame);
  $('btn-back-cover').addEventListener('click', () => showScreen('cover'));
  $('btn-replay').addEventListener('click', initGame);
  $('btn-save-poster').addEventListener('click', exportPoster);

  $('btn-open-codex-cover').addEventListener('click', openCodex);
  $('btn-open-codex-game').addEventListener('click', openCodex);
  $('btn-open-codex-end').addEventListener('click', openCodex);
  $('btn-close-codex').addEventListener('click', closeCodex);
  $('codex-modal').addEventListener('click', e => {
    if (e.target === $('codex-modal')) closeCodex();
  });

  $('trump-call').addEventListener('click', () => handleTrumpCard('fake_call'));
  $('trump-stomach').addEventListener('click', () => handleTrumpCard('stomach_ache'));

  $('btn-retry').addEventListener('click', () => {
    if (lastFailedRequest && !game.busy) {
      requestNextTurn(lastFailedRequest);
    }
  });

  updateCodexCounters();
})();
