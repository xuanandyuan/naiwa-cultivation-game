(() => {
  'use strict';

  const el = id => document.getElementById(id);
  const key = 'naiwa-rank-player-v1';
  const valid = /^[\u3400-\u4dbf\u4e00-\u9fffA-Za-z0-9_· -]{1,12}$/u;
  const required = /[\u3400-\u4dbf\u4e00-\u9fffA-Za-z0-9]/u;
  let anonymousId;

  // A separate random browser ID keeps two players with the same display name independent.
  function playerId() {
    if (anonymousId) return anonymousId;
    try { anonymousId = localStorage.getItem(key); } catch {}
    if (!/^[0-9a-f]{32}$/.test(anonymousId)) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      anonymousId = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
      try { localStorage.setItem(key, anonymousId); } catch {}
    }
    return anonymousId;
  }

  async function request(action, data) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch('/api/endless/' + action, {
        method: data ? 'POST' : 'GET',
        headers: data ? { 'Content-Type': 'application/json' } : {},
        body: data ? JSON.stringify(data) : undefined,
        signal: controller.signal, cache: 'no-store', redirect: 'error', credentials: 'omit',
      });
      if (!response.ok) throw Object.assign(new Error(), { status: response.status });
      const result = await response.json();
      if (action === 'start' ? (!result.seed || !result.ticket) : !Array.isArray(result.top)) throw new Error();
      return result;
    } finally {
      clearTimeout(timer);
    }
  }

  function rows(list, players) {
    list.replaceChildren(...players.map(({ rank, name, bestPoints, me }) => {
      const row = document.createElement('li');
      row.style.setProperty('--i', rank);
      const number = document.createElement('span');
      number.textContent = rank;
      const nickname = document.createElement('span');
      nickname.textContent = name;
      if (me) {
        row.classList.add('is-me');
        nickname.append(Object.assign(document.createElement('small'), { textContent: '我' }));
      }
      const value = document.createElement('b');
      value.textContent = bestPoints;
      row.append(number, nickname, value);
      return row;
    }));
    list.scrollTop = 0;
    const mine = list.querySelector('.is-me');
    if (mine) list.scrollTop = Math.max(0, mine.offsetTop + mine.offsetHeight - list.clientHeight);
  }

  function celebrate(rank) {
    if (rank > 10 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const sparks = el('rank-sparks');
    const count = rank === 1 ? 104 : rank <= 3 ? 72 : 32;
    for (let i = 0; i < count; i++) {
      const fleck = document.createElement('i');
      const angle = Math.random() * Math.PI * 2;
      const distance = 14 + Math.random() * 58;
      fleck.style.setProperty('--x', Math.cos(angle) * distance + 'vmax');
      fleck.style.setProperty('--y', Math.sin(angle) * distance + 'vmax');
      fleck.style.setProperty('--delay', Math.random() * .62 + 's');
      fleck.addEventListener('animationend', () => fleck.remove(), { once: true });
      sparks.append(fleck);
    }
  }

  class EndlessRanks {
    constructor(show, restart) {
      this.show = show;
      this.restart = restart;
      this.epoch = 0;
      this.entry = el('name-dialog');
      this.sheet = el('endless-dialog');
      this.input = el('rank-name');
      this.entry.addEventListener('cancel', event => {
        event.preventDefault();
        location.hash = 'home';
      });
      this.input.addEventListener('input', () => {
        el('name-feedback').textContent = '';
        el('rank-practice').hidden = true;
      });
      el('name-form').addEventListener('submit', event => {
        event.preventDefault();
        if (!event.isComposing) this.start();
      });
      el('rank-practice').addEventListener('click', () => this.start(true));
      el('rank-rename').addEventListener('click', () => this.enter());
      el('endless-retry').addEventListener('click', () => this.start(!this.run.ticket));
      el('rank-resend').addEventListener('click', () => this.submit());
    }

    leave() {
      this.epoch++;
      this.run = null;
      this.busy = false;
      el('rank-sparks').replaceChildren();
    }

    async enter(name = '') {
      this.leave();
      this.sheet.close();
      this.input.value = name;
      this.wait(false);
      el('name-feedback').textContent = '';
      el('rank-practice').hidden = true;
      const epoch = this.epoch;
      const note = el('preview-note');
      note.textContent = '正在读取榜单…';
      rows(el('rank-preview'), []);
      this.show(this.entry);
      this.entry.scrollTop = 0;
      this.input.focus({ preventScroll: true });
      try {
        const { top } = await request('board');
        if (epoch !== this.epoch) return;
        rows(el('rank-preview'), top.slice(0, 3));
        note.textContent = top.length ? '' : '还没有人上榜，第一跳交给你了。';
      } catch {
        if (epoch === this.epoch) note.textContent = '暂时无法读取排行榜';
      }
    }

    wait(busy) {
      this.busy = busy;
      this.input.readOnly = busy;
      for (const id of ['rank-play', 'rank-practice', 'rank-rename', 'endless-retry']) {
        el(id).disabled = busy;
      }
      el('rank-play').textContent = busy ? '准备荷叶中…' : '开始挑战';
      el('endless-retry').textContent = busy ? '准备中…' : '再跳一次';
    }

    async start(practice = false) {
      if (this.busy) return;
      const name = this.input.value.normalize('NFKC').trim();
      if (!valid.test(name) || !required.test(name)) {
        el('name-feedback').textContent = '请包含汉字、字母或数字，可搭配空格、下划线、短横线和间隔号。';
        this.input.focus();
        return;
      }
      this.wait(true);
      const epoch = ++this.epoch;
      try {
        const run = practice ? { name } : await request('start', { name, player: playerId(), rules: 2 });
        if (epoch !== this.epoch) return;
        this.run = { ...run, powers: [] };
        this.seed = run.seed;
        this.label = practice ? name + ' · 本机练习' : name;
        this.wait(false);
        this.entry.close();
        this.sheet.close();
        el('rank-sparks').replaceChildren();
        this.restart();
      } catch (error) {
        if (epoch !== this.epoch) return;
        if (!this.entry.open) this.enter(name);
        this.wait(false);
        el('name-feedback').textContent = error.status === 429
          ? '开局太频繁，请稍后再试。'
          : '暂时连不上排行榜，请重试或选择本机练习。练习成绩不上榜。';
        el('rank-practice').hidden = false;
      }
    }

    random() {
      if (!this.run.ticket) return Math.random();
      let n = this.seed;
      n ^= n << 13;
      n ^= n >>> 17;
      n ^= n << 5;
      this.seed = n >>> 0;
      return this.seed / 4294967296;
    }

    landing(power, hit) {
      if (!this.run.ticket) return;
      this.run.powers.push(power);
      // Start scoring as soon as the splash begins, even if the player navigates away.
      if (!hit) this.run.pending = this.send();
    }

    send() {
      const { ticket, powers } = this.run;
      return request('finish', { ticket, powers }).catch(error => ({ error }));
    }

    result(hits, localBest) {
      delete this.sheet.dataset.place;
      const score = window.FrogJump.endlessPoints(hits);
      el('endless-score').textContent = score;
      el('endless-best').textContent = this.run.ticket ? '…' : window.FrogJump.endlessPoints(localBest);
      el('run-breakdown').textContent = '跳中 ' + hits + ' 片 · 基础 ' + hits + ' 分 · 连击加成 +' + (score - hits) + ' 分';
      el('best-label').textContent = this.run.ticket ? '个人最高' : '本机最高';
      el('my-rank').textContent = '—';
      el('rank-resend').hidden = true;
      el('rank-note').textContent = '';
      el('rank-summary').textContent = this.run.name + ' · 本机练习，本局不上榜';
      el('endless-title').textContent = this.run.ticket ? '荷塘排行榜' : '练习结束';
      rows(el('rank-rows'), []);
      this.sheet.querySelector('.rank-table').hidden = true;
      this.show(this.sheet);
      this.sheet.scrollTop = 0;
      el('endless-title').focus({ preventScroll: true });
      if (this.run.ticket) this.submit(this.run.pending);
    }

    async submit(pending = this.send()) {
      const epoch = this.epoch;
      el('rank-resend').hidden = true;
      el('rank-summary').textContent = '正在核对落点…';
      const data = await pending;
      if (this.epoch !== epoch || !this.sheet.open) return;
      if (data.error) {
        const fail = [400, 410].includes(data.error.status);
        el('rank-summary').textContent = fail ? '本局已过期或落点校验失败，成绩未上榜。' : '暂时无法确认名次，请重试提交。';
        el('rank-resend').hidden = fail;
        el('endless-best').textContent = '—';
        return;
      }
      const { top, name, bestPoints: best, rank, total, points: score, improved } = data;
      el('my-rank').textContent = '#' + rank;
      el('endless-score').textContent = score;
      el('endless-best').textContent = best;
      const won = score > 0 && score === best && rank <= 10;
      const title = ['荷塘榜首', '闪耀亚军', '跃上季军'];
      const message = won ? title[rank - 1] || '跻身前十' :
        score === 0 ? '下一跳，稳住！' : improved ? '刷新个人纪录' : '挑战结束';
      el('rank-summary').textContent = name + ' · ' + message;
      el('rank-note').textContent = '共 ' + total + ' 人 · 最高分前十 · 同分先到优先';
      this.sheet.querySelector('.rank-table').hidden = false;
      rows(el('rank-rows'), top);
      if (won) {
        this.sheet.dataset.place = rank <= 3 ? String(rank) : 'top';
        celebrate(rank);
      }
    }
  }

  window.EndlessRanks = EndlessRanks;
})();
