(() => {
  const story = window.FrogStory;
  const courseName = '大学生思想文化素养';
  const aimLimit = 80;
  const directions = { left: '左侧', forward: '前方', right: '右侧' };
  const courseTopics = ['文以载道', '凝道成德', '修身为本', '家国情怀', '法者法之端', '科技与人文', '审美与境界', '道并行而不相悖'];
  const laneNames = ['共同主线', '策划支线', '程序支线', '易拉宝支线', '随机事件'];
  const laneStamps = ['主线', '策划', '程序', '易拉宝', '随机'];
  // Small drawn marks for the branch map, one per route.
  const mapIconShapes = {
    pad: [['ellipse', { cx: 8, cy: 9, rx: 7, ry: 4.7 }], ['path', { d: 'M8 9 13.6 5.4' }]],
    note: [['path', { d: 'M3.2 3.6h7.6l3 3v7.8H3.2Z' }], ['path', { d: 'M10.8 3.6v3h3' }], ['path', { d: 'M5.4 8.6h5.4M5.4 11.2h5.4' }]],
    code: [['path', { d: 'M6.2 3.4 3.4 8.2l2.8 4.8M9.8 3.4l2.8 4.8-2.8 4.8' }]],
    poster: [['rect', { x: 3.6, y: 2.6, width: 8.8, height: 8.6, rx: 1.4 }], ['path', { d: 'M8 11.2v3.4M4.8 14.6h6.4' }]],
    flag: [['path', { d: 'M4.6 2.4v13.2M4.6 3.4h8.4l-2.3 2.7 2.3 2.7H4.6' }]],
    spark: [['path', { d: 'M8 2.4l1.3 4.3 4.3 1.3-4.3 1.3L8 13.6l-1.3-4.3L2.4 8l4.3-1.3Z' }]],
  };
  const eggLines = ['经过你持续不断的努力', '你成功翘掉了所有课程', '不过我相信你只是“我没扫码”而已啦~'];
  const eggCueDurations = [4400, 5000, 5800];
  const lineFade = [
    { opacity: 0, transform: 'translateY(12px)', offset: 0, easing: 'ease-out' },
    { opacity: 1, transform: 'translateY(0)', offset: .19 },
    { opacity: 1, transform: 'translateY(0)', offset: .87, easing: 'ease-in' },
    { opacity: 0, transform: 'translateY(-5px)', offset: 1 },
  ];
  const precisionGrades = [
    {
      minimum: 92, grade: 'S',
      lines: ['沉默片刻之后', '荷叶决定聘你当落点质检员'],
      farewell: '愿你核对 AI 给的参考文献，也像踩荷叶中心一样有准头。',
    },
    {
      minimum: 80, grade: 'A',
      lines: ['荷塘把录像倒回去看了一遍', '好几跳都稳得让奶蛙想鼓掌'],
      farewell: '愿你在组里像跳荷叶一样，拿得准主意，也留得出余地。',
    },
    {
      minimum: 65, grade: 'B',
      lines: ['荷塘看了你的落点', '有几步差点滑走，好在你站稳了'],
      farewell: '愿你下次卡住时早点喊组员帮忙，省下的时间够再跳三片荷叶。',
    },
    {
      minimum: 0, grade: 'C',
      lines: ['不管怎么样', '你的跳一跳技术确实还得练'],
      farewell: '愿你下次大胆重来。小组作业可以改稿，奶蛙落水也有重跳键。',
    },
  ];
  const filmShots = {
    chat: ['chat-phone', 'campus-evening', 'group-chat-vote', 'dorm-night', 'poll-classroom'],
    vote: ['group-chat-vote', 'poll-classroom', 'team-table', 'chat-phone', 'campus-evening'],
    roles: ['team-table', 'branch-wall', 'coding-lab', 'print-lab', 'poster-board'],
    plan: ['branch-wall', 'planning-notes', 'team-table', 'group-chat-vote', 'dorm-night'],
    code: ['coding-lab', 'debug-projection', 'team-table', 'review-library', 'dorm-night'],
    poster: ['print-lab', 'poster-print', 'night-exhibition', 'poster-board', 'review-library', 'dorm-night'],
    egg: ['dorm-night', 'chat-phone', 'campus-evening'],
  };
  const gameHash = 'frog-jump';
  const endlessHash = 'endless';
  const storageKey = 'culture-hall-progress-v2';
  const byId = (id) => document.getElementById(id);
  const intro = byId('welcome-intro');
  const header = document.querySelector('.site-header');
  const home = byId('home-view');
  const homeCollection = byId('home-collection');
  const startGame = byId('start-game');
  const startEndless = byId('start-endless');
  const gamePage = byId('game-view');
  const canvas = byId('game-canvas');
  const jump = byId('jump');
  const soundSwitch = byId('sound-switch');
  const palettePicker = byId('palette-picker');
  const paletteToggle = palettePicker.querySelector('summary');
  const paletteButtons = palettePicker.querySelectorAll('[data-swatch]');
  const paletteKey = 'culture-hall-palette';
  const chargeAudio = new window.ChargeAudio();
  const announcement = byId('game-announcement');
  const aimTrack = byId('aim-track');
  const aimThumb = byId('aim-thumb');
  const aimLeft = byId('aim-left');
  const aimRight = byId('aim-right');
  const pondDock = document.querySelector('.pond-dock');
  const aimLens = aimThumb.querySelector('.aim-lens');
  const aimStatus = byId('aim-status');
  const chargeFill = byId('charge-fill');
  const chargeValue = byId('charge-value');
  const chargeMark = byId('charge-mark');
  const branchOptionsText = byId('branch-options-text');
  const storyDialog = byId('story-dialog');
  const endingDialog = byId('ending-dialog');
  const eggDialog = byId('egg-dialog');
  const endlessDialog = byId('endless-dialog');
  const endlessUnlockDialog = byId('endless-unlock-dialog');
  const endlessUnlockContinue = byId('endless-unlock-continue');
  const unlockDialog = byId('unlock-dialog');
  const collection = byId('frog-collection');
  const collectionButton = byId('open-collection');
  const achievementsDialog = byId('achievements-dialog');
  const attendanceWarning = byId('attendance-warning');
  const ddlOptions = byId('ddl-options');
  const eggArt = byId('egg-art');
  const branchMapButton = byId('open-branch-map');
  const branchMapDialog = byId('branch-map-dialog');
  const branchMapClose = byId('close-branch-map');
  const branchMapViewport = byId('branch-map-viewport');
  const branchMapSvg = byId('branch-map-svg');
  const branchMapRoutes = byId('branch-map-routes');
  const branchMapZoomIn = byId('branch-map-zoom-in');
  const branchMapZoomOut = byId('branch-map-zoom-out');
  const branchMapRecenter = byId('branch-map-recenter');
  const rareEventDialog = byId('rare-event-dialog');
  const rareEventTitle = byId('rare-event-title');
  const rareEventChance = byId('rare-event-chance');
  const rareEventContinue = byId('rare-event-continue');
  const dialogs = [storyDialog, endingDialog, collection, achievementsDialog, eggDialog, endlessDialog, endlessUnlockDialog, unlockDialog, branchMapDialog, rareEventDialog, byId('name-dialog')];
  const ranks = new window.EndlessRanks(showModal, restart);
  const unlockEffects = new window.CollectibleFX(byId('unlock-particles'));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const shotPositions = new Map();
  const percentage = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 });

  let game;
  let gameOpen = false;
  let mode = 'story';
  let runScore = 0;
  let activeInput = null;
  let introTimer;
  let cutTimer = null;
  let currentNode = story.start;
  let stance;
  let choices = [];
  let selectedChoice = null;
  let aimAngle = null;
  let lastAttempt = null;
  let aimDrag = null;
  let storyFlight = false;
  let completed = false;
  let retrying = false;
  let narration = null;
  let lastShot;
  let storyExit = null;
  let unlockAccepted;
  let endlessUnlockNext;
  let reportTimer;
  let attendanceTimer;
  let detourSeen = false;
  let inDetour = false;
  let rareEventAction = null;
  let mapZoom = 1;
  const mapZoomLimits = { minimum: .5, maximum: 1.8, step: 1.22 };
  const mapFrame = { width: 0, height: 0, current: { x: 0, y: 0 }, focus: { x: 0, y: 0 }, keep: null };

  const branchKey = (source, choice, target) => `${source}|${choice}|${target}`;
  const branchEdges = Object.entries(story.nodes).flatMap(([source, node]) => node.choices.flatMap((choice) => {
    const destinations = [choice.to, ...(choice.variants || []).map(({ to }) => to)];
    const edges = [...new Set(destinations)].map((target) => ({
      source, target, choice: choice.id, label: choice.label,
      chance: target === choice.to ? null : choice.variants?.find((variant) => variant.to === target)?.chance,
      key: branchKey(source, choice.id, target),
    }));
    if (Object.hasOwn(story.endings, choice.to) && story.ddlDetour) {
      edges.push({
        source, target: 'ddlDetour', choice: choice.id,
        label: `${choice.label} · 临时支线`, chance: story.ddlDetour.chance,
        key: branchKey(source, choice.id, 'ddlDetour'),
      });
    }
    return edges;
  }));
  const mapNodeIds = new Set([...Object.keys(story.nodes), ...Object.keys(story.endings), ...(story.ddlDetour ? ['ddlDetour'] : [])]);
  const branchByKey = new Map(branchEdges.map((edge) => [edge.key, edge]));
  const incomingCounts = new Map();
  for (const { target } of branchEdges) incomingCounts.set(target, (incomingCounts.get(target) || 0) + 1);
  const progress = readProgress();

  function readProgress() {
    try {
      const record = JSON.parse(localStorage.getItem(storageKey));
      const endings = new Set(Array.isArray(record?.endings) ? record.endings.filter((id) => Object.hasOwn(story.endings, id)) : []);
      const achievements = new Set(Array.isArray(record?.achievements)
        ? record.achievements.filter((id) => Object.hasOwn(story.achievements, id)) : []);
      for (const id of endings) for (const earned of story.endings[id].achievements) achievements.add(earned);
      const visitedNodes = new Set(Array.isArray(record?.visitedNodes)
        ? record.visitedNodes.filter((id) => mapNodeIds.has(id)) : []);
      const savedBranches = Array.isArray(record?.unlockedBranches)
        ? record.unlockedBranches.filter((key) => branchByKey.has(key)) : [];
      const hasSeenBranches = Array.isArray(record?.seenBranches);
      const seenBranches = new Set(hasSeenBranches
        ? record.seenBranches.filter((key) => branchByKey.has(key)) : savedBranches);
      const unlockedBranches = new Set(hasSeenBranches ? savedBranches : savedBranches.filter((key) => {
        const { target, chance } = branchByKey.get(key);
        // Old saves marked offered choices as unlocked. Only recover routes with a confirmed arrival.
        return chance !== null || (incomingCounts.get(target) === 1 && (visitedNodes.has(target) || endings.has(target)));
      }));
      for (const key of unlockedBranches) seenBranches.add(key);
      return {
        best: Number.isSafeInteger(record?.best) && record.best > 0 ? record.best : 0,
        endlessBest: Number.isSafeInteger(record?.endlessBest) && record.endlessBest > 0
          ? record.comboV3 ? record.endlessBest : window.FrogJump.endlessPoints(record.endlessBest) : 0,
        collectionScore: Number.isInteger(record?.collectionScore) && record.collectionScore >= 90 && record.collectionScore <= 100
          ? record.collectionScore : 0,
        endings,
        achievements,
        visitedNodes,
        seenBranches,
        unlockedBranches,
        endlessUnlockSeen: typeof record?.endlessUnlockSeen === 'boolean' ? record.endlessUnlockSeen : endings.size > 0,
        laugh: record?.laugh === true,
        soundEnabled: record?.soundEnabled !== false,
      };
    } catch {
      return { best: 0, endlessBest: 0, collectionScore: 0, endings: new Set(), achievements: new Set(), visitedNodes: new Set(), seenBranches: new Set(), unlockedBranches: new Set(), endlessUnlockSeen: false, laugh: false, soundEnabled: true };
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        ...progress,
        comboV3: true,
        endings: [...progress.endings],
        achievements: [...progress.achievements],
        visitedNodes: [...progress.visitedNodes],
        seenBranches: [...progress.seenBranches],
        unlockedBranches: [...progress.unlockedBranches],
      }));
    } catch {
      // The current page still retains progress if browser storage is unavailable.
    }
  }

  function unlockBranch(source, choice, target) {
    const key = branchKey(source, choice, target);
    if (!branchByKey.has(key) || progress.unlockedBranches.has(key)) return false;
    progress.seenBranches.add(key);
    progress.unlockedBranches.add(key);
    return true;
  }

  function markVisitedNode(id) {
    if (!mapNodeIds.has(id) || progress.visitedNodes.has(id)) return false;
    progress.visitedNodes.add(id);
    return true;
  }

  function mapLane(id, seen = new Set()) {
    if (id === 'ddlDetour') return 4;
    if (id.startsWith('planning')) return 1;
    if (id.startsWith('coding')) return 2;
    if (id.startsWith('poster')) return 3;
    if (['start', 'vote', 'roles'].includes(id) || seen.has(id)) return 0;
    seen.add(id);
    const parents = branchEdges.filter((edge) => edge.target === id).map((edge) => mapLane(edge.source, new Set(seen)));
    const lanes = [...new Set(parents)];
    return lanes.length === 1 ? lanes[0] : 0;
  }

  function wrapMapCaption(text, measure, limit) {
    const lines = [];
    let line = '';
    for (const character of text) {
      if (line && measure(line + character) > limit) {
        const punctuation = /[，。、！？；：…）]/.test(character);
        const previous = punctuation && Array.from(line).length > 1 ? Array.from(line).at(-1) : '';
        lines.push((previous ? line.slice(0, -previous.length) : line).trimEnd());
        line = previous;
      }
      if (line || character !== ' ') line += character;
    }
    if (line.trim()) lines.push(line.trimEnd());
    return lines;
  }

  function mapNodeIcon(id) {
    if (Object.hasOwn(story.endings, id)) return 'flag';
    if (id === 'ddlDetour') return 'spark';
    return ['pad', 'note', 'code', 'poster'][mapLane(id)] || 'pad';
  }

  function mapNodeIconGroup(icon) {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.setAttribute('class', 'map-node-icon');
    group.setAttribute('data-icon', icon);
    group.setAttribute('transform', 'translate(10 15)');
    group.setAttribute('aria-hidden', 'true');
    for (const [tag, attributes] of mapIconShapes[icon] || []) {
      const shape = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, String(value));
      group.append(shape);
    }
    return group;
  }

  function renderBranchMap() {
    const knownNodes = new Set([story.start, ...progress.visitedNodes, ...progress.endings]);
    const nodeTitle = (id) => knownNodes.has(id)
      ? story.nodes[id]?.title || story.endings[id]?.title || story.ddlDetour.title
      : '？？？';
    const visibleNodes = new Set(knownNodes);
    const visibleEdges = branchEdges.filter(({ key }) => progress.seenBranches.has(key));
    const vertical = branchMapViewport.clientWidth < 580 && branchMapViewport.clientHeight > branchMapViewport.clientWidth;
    const nodeWidth = 180;
    const nodeHeight = 46;
    const columnGap = vertical ? 108 : 192;
    const rowGap = 18;
    const captionGap = 8;
    const lineHeight = 17;
    const margin = 24;
    const context = document.createElement('canvas').getContext('2d');
    if (context) context.font = '13px "PingFang SC", "Microsoft YaHei", sans-serif';
    const measure = (text) => context ? context.measureText(text).width : Array.from(text).length * 13;
    const routesBySource = new Map();
    for (const edge of visibleEdges) {
      visibleNodes.add(edge.source);
      visibleNodes.add(edge.target);
      const lines = wrapMapCaption(edge.label, measure, 148);
      if (edge.chance !== null) lines.push(`概率 ${percentage.format(edge.chance)}`);
      const width = Math.ceil(Math.max(...lines.map(measure))) + 22;
      const height = lines.length * lineHeight + 12;
      if (!routesBySource.has(edge.source)) routesBySource.set(edge.source, []);
      routesBySource.get(edge.source).push({ edge, lines, width, height });
    }

    const ranks = new Map([[story.start, 0]]);
    for (let pass = 0; pass < mapNodeIds.size; pass += 1) {
      for (const edge of branchEdges) {
        if (!ranks.has(edge.source)) continue;
        ranks.set(edge.target, Math.max(ranks.get(edge.target) || 0, ranks.get(edge.source) + 1));
      }
    }
    const columns = new Map();
    for (const id of visibleNodes) {
      const rank = ranks.get(id) || 0;
      if (!columns.has(rank)) columns.set(rank, []);
      columns.get(rank).push(id);
    }
    for (const column of columns.values()) column.sort((a, b) => mapLane(a) - mapLane(b) || [...mapNodeIds].indexOf(a) - [...mapNodeIds].indexOf(b));
    const maxRank = Math.max(...columns.keys());
    // In portrait, ranks run down the page and sibling choices sit side by side.
    // Measure siblings across that axis before placing any of the connectors.
    const pitch = (vertical ? nodeHeight : nodeWidth) + columnGap;
    // Compact unknown destinations so three choices fit across a phone.
    const cardWidth = id => vertical && !knownNodes.has(id) ? 78 : nodeWidth;
    const labelSpan = (label) => vertical ? label.width : label.height;
    const project = (along, across) => vertical ? { x: across, y: along } : { x: along, y: across };
    const rankLayouts = [...columns].map(([rank, nodes]) => {
      const rows = nodes.map((id) => {
        const labels = routesBySource.get(id) || [];
        const labelSpace = labels.reduce((sum, label) => sum + labelSpan(label), 0)
          + Math.max(0, labels.length - 1) * captionGap;
        const span = vertical ? cardWidth(id) : nodeHeight;
        return { id, labels, labelSpace, span, size: Math.max(span, labelSpace) };
      });
      return { rank, rows, size: rows.reduce((sum, row) => sum + row.size, 0) + (rows.length - 1) * rowGap };
    });
    const across = Math.max(...rankLayouts.map(layout => layout.size)) + margin * 2;
    const along = margin * 2 + maxRank * pitch + (vertical ? nodeHeight : nodeWidth);
    const { x: width, y: height } = project(along, across);
    const positions = new Map();
    const captions = [];
    for (const layout of rankLayouts) {
      const start = margin + layout.rank * pitch;
      let offset = (across - layout.size) / 2;
      for (const row of layout.rows) {
        positions.set(row.id, project(start, offset + (row.size - row.span) / 2));
        let cursor = offset + (row.size - row.labelSpace) / 2;
        for (const label of row.labels) {
          const center = project(start + pitch - columnGap / 2, cursor + labelSpan(label) / 2);
          captions.push({ ...label, ...center });
          cursor += labelSpan(label) + captionGap;
        }
        offset += row.size + rowGap;
      }
    }

    branchMapSvg.replaceChildren();
    branchMapSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    mapFrame.width = width;
    mapFrame.height = height;
    const neighbours = new Set();
    if (gameOpen && mode === 'story') {
      for (const edge of visibleEdges) {
        if (edge.source === currentNode) neighbours.add(edge.target);
        else if (edge.target === currentNode) neighbours.add(edge.source);
      }
    }

    const labels = [];
    for (const { edge, lines, x, y, width: labelWidth, height: labelHeight } of captions) {
      const from = positions.get(edge.source);
      const to = positions.get(edge.target);
      const unlocked = progress.unlockedBranches.has(edge.key);
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const x1 = from.x + (vertical ? cardWidth(edge.source) / 2 : nodeWidth);
      const y1 = from.y + (vertical ? nodeHeight : nodeHeight / 2);
      const x2 = to.x + (vertical ? cardWidth(edge.target) / 2 : 0);
      const y2 = to.y + (vertical ? 0 : nodeHeight / 2);
      const curve = (ax, ay, bx, by) => {
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2;
        return vertical ? `C ${ax} ${my}, ${bx} ${my}, ${bx} ${by}`
          : `C ${mx} ${ay}, ${mx} ${by}, ${bx} ${by}`;
      };
      path.setAttribute('d', `M ${x1} ${y1} ${curve(x1, y1, x, y)} ${curve(x, y, x2, y2)}`);
      path.setAttribute('class', 'map-edge');
      path.dataset[unlocked ? 'unlocked' : 'seen'] = '';
      if (edge.chance !== null) path.dataset.rare = '';
      if (edge.source === currentNode || edge.target === currentNode) path.dataset.near = '';
      branchMapSvg.append(path);
      const label = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      label.setAttribute('class', 'map-edge-label');
      label.setAttribute('transform', `translate(${x} ${y})`);
      if (!unlocked) label.dataset.seen = '';
      const box = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      box.setAttribute('x', String(-labelWidth / 2));
      box.setAttribute('y', String(-labelHeight / 2));
      box.setAttribute('width', String(labelWidth));
      box.setAttribute('height', String(labelHeight));
      box.setAttribute('rx', '8');
      label.append(box);
      lines.forEach((line, index) => {
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('y', String((index - (lines.length - 1) / 2) * lineHeight));
        text.textContent = line;
        if (edge.chance !== null && index === lines.length - 1) text.dataset.chance = '';
        label.append(text);
      });
      labels.push(label);
    }
    branchMapSvg.append(...labels);

    for (const [id, point] of positions) {
      const known = knownNodes.has(id);
      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      group.setAttribute('class', 'map-node');
      if (progress.visitedNodes.has(id) || progress.endings.has(id)) group.dataset.visited = '';
      else group.dataset.locked = '';
      if (gameOpen && mode === 'story' && currentNode === id) group.dataset.current = '';
      else if (neighbours.has(id)) group.dataset.near = '';
      group.setAttribute('transform', `translate(${point.x} ${point.y})`);
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('width', String(cardWidth(id)));
      rect.setAttribute('height', String(nodeHeight));
      rect.setAttribute('rx', '11');
      const icon = known ? mapNodeIcon(id) : null;
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      text.setAttribute('x', String(cardWidth(id) / 2 + (icon ? 11 : 0)));
      text.setAttribute('y', String(nodeHeight / 2));
      const title = nodeTitle(id);
      text.textContent = title;
      const tooltip = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      tooltip.textContent = known ? `${laneNames[mapLane(id)]} · ${title}` : '尚未到达的故事节点';
      group.append(rect, text, tooltip);
      if (icon) group.append(mapNodeIconGroup(icon));
      branchMapSvg.append(group);
    }

    branchMapRoutes.replaceChildren(...visibleEdges.map((edge) => {
      const item = document.createElement('li');
      const status = progress.unlockedBranches.has(edge.key) ? '已走过' : '已看到，未解锁';
      const chance = edge.chance === null ? '' : `，触发概率 ${percentage.format(edge.chance)}`;
      item.textContent = `${status}。${nodeTitle(edge.source)}：${edge.label} → ${nodeTitle(edge.target)}${chance}`;
      return item;
    }));
    const unlockedCount = progress.unlockedBranches.size;
    byId('branch-map-summary').textContent = `已到达 ${progress.visitedNodes.size} 个故事节点，走过 ${unlockedCount} 条路线，另有 ${visibleEdges.length - unlockedCount} 条已看到，完成 ${progress.endings.size} 个结局。`;
    const current = positions.get(currentNode) || positions.get(story.start);
    mapFrame.current = { x: current.x + nodeWidth / 2, y: current.y + nodeHeight / 2 };
    mapFrame.keep = {
      start: current.x - 10, end: current.x + nodeWidth + 10,
      top: current.y - 10, bottom: current.y + nodeHeight + 10,
    };
    // Leave the outgoing options in view, even when a distant branch is known.
    const advance = routesBySource.has(currentNode) ? pitch / 2 : 0;
    mapFrame.focus = {
      x: mapFrame.current.x + (vertical ? 0 : advance),
      y: mapFrame.current.y + (vertical ? advance : 0),
    };
  }

  function mapScroll(focus, zoom, size, box) {
    const view = size / 2;
    const target = focus * zoom - view;
    if (!box) return target;
    // Keep the current leaf fully inside the window when the neighbours pull
    // the centre away from it.
    const lower = box.end * zoom - size + 6;
    const upper = box.start * zoom - 6;
    if (lower > upper) return box.start * zoom - 6;
    return Math.min(Math.max(target, lower), upper);
  }

  function applyMapZoom(zoom, focus = mapFrame.focus, keep = null) {
    const { width, height } = mapFrame;
    if (!width || !height) return;
    mapZoom = Math.min(mapZoomLimits.maximum, Math.max(mapZoomLimits.minimum, zoom));
    const layoutWidth = Math.round(width * mapZoom);
    const layoutHeight = Math.round(height * mapZoom);
    branchMapSvg.setAttribute('width', String(layoutWidth));
    branchMapSvg.setAttribute('height', String(layoutHeight));
    branchMapSvg.style.width = `${layoutWidth}px`;
    branchMapSvg.style.height = `${layoutHeight}px`;
    const vertical = keep ? { start: keep.top, end: keep.bottom } : null;
    branchMapViewport.scrollTo({
      left: mapScroll(focus.x, mapZoom, branchMapViewport.clientWidth, keep),
      top: mapScroll(focus.y, mapZoom, branchMapViewport.clientHeight, vertical),
      behavior: 'instant',
    });
    branchMapZoomOut.disabled = mapZoom <= mapZoomLimits.minimum + 1e-6;
    branchMapZoomIn.disabled = mapZoom >= mapZoomLimits.maximum - 1e-6;
  }

  function zoomMapBy(factor) {
    if (!branchMapDialog.open) return;
    // Zoom around the middle of what is on screen right now.
    const center = (scroll, size, extent) => extent * mapZoom <= size ? extent / 2 : (scroll + size / 2) / mapZoom;
    const focus = {
      x: center(branchMapViewport.scrollLeft, branchMapViewport.clientWidth, mapFrame.width),
      y: center(branchMapViewport.scrollTop, branchMapViewport.clientHeight, mapFrame.height),
    };
    applyMapZoom(mapZoom * factor, focus);
  }

  function openBranchMap() {
    if (!gameOpen || mode !== 'story' || branchMapDialog.open || cutTimer !== null || modalOpen()) return;
    showModal(branchMapDialog);
    branchMapClose.focus({ preventScroll: true });
    fitBranchMap();
  }

  function fitBranchMap() {
    if (!branchMapDialog.open) return;
    renderBranchMap();
    // Few known nodes: fill the frame. Large map: keep the local routes readable.
    const fit = Math.min(
      branchMapViewport.clientWidth / mapFrame.width,
      branchMapViewport.clientHeight / mapFrame.height,
    );
    applyMapZoom(Math.max(.9, fit), mapFrame.focus, mapFrame.keep);
  }

  function showRareEvent({ chance, description = '命运的支线悄悄打开了。', onContinue }) {
    rareEventAction = onContinue;
    rareEventTitle.textContent = '小概率事件触发！';
    byId('rare-event-description').textContent = description;
    rareEventChance.textContent = `触发概率 ${percentage.format(chance)}`;
    showModal(rareEventDialog);
    rareEventContinue.focus({ preventScroll: true });
  }

  function dismissRareEvent() {
    if (!rareEventDialog.open) return;
    const next = rareEventAction;
    rareEventAction = null;
    rareEventDialog.close();
    if (gameOpen && mode === 'story') next?.();
  }

  function updateScore(hits, best, points = 0, streak = 0) {
    runScore = hits;
    const score = mode === 'endless' ? points : hits;
    const record = mode === 'endless' ? 'endlessBest' : 'best';
    if (score > progress[record]) {
      progress[record] = score;
      saveProgress();
    }
    const counter = byId('score');
    const endless = mode === 'endless';
    counter.textContent = score;
    if (endless) {
      const guide = hits < 3 ? '引导 ' + (hits + 1) + '/3' : '自由跳跃';
      byId('endless-hint').textContent = guide + ' · ' + streak + ' 连击 · 下跳居中 +' + Math.min(5, streak + 1) + ' 分';
    }
    if (score > 0 && !reducedMotion.matches) {
      counter.animate([
        { transform: 'scale(1)' },
        { transform: 'scale(1.17)', offset: .34 },
        { transform: 'scale(1)' },
      ], { duration: 330, easing: 'ease-out' });
    }
    byId('best').textContent = progress[record];
  }

  function modalOpen() {
    return dialogs.some((dialog) => dialog.open);
  }

  function showModal(dialog) {
    cancelInput();
    if (gameOpen) game.pause();
    dialog.showModal();
  }

  function showUnlock({ title, mark, theme, description, image, achievementCount, replay = false, actionLabel, onAccept }) {
    const achievement = achievementCount !== undefined;
    unlockAccepted = onAccept;
    unlockDialog.dataset.theme = theme;
    unlockDialog.dataset.kind = achievement ? 'achievement' : 'collectible';
    byId('unlock-kicker').textContent = achievement ? `成就解锁${achievementCount}` : replay ? '图鉴重播' : '图鉴解锁';
    byId('unlock-close').textContent = actionLabel || (replay ? '返回' : '收下图鉴');
    byId('unlock-title').textContent = title;
    byId('unlock-mark').textContent = mark;
    byId('unlock-description').textContent = description;
    const portrait = byId('unlock-art');
    portrait.hidden = achievement;
    byId('unlock-achievement-art').hidden = !achievement;
    if (achievement) byId('unlock-achievement-mark').textContent = mark;
    else portrait.src = image;
    showModal(unlockDialog);
    unlockEffects.play(theme);
  }

  function storyBeats(text) {
    return text.split(/\n\s*\n/).flatMap((block) => {
      const sentences = block.match(/[^。！？!?]+(?:[。！？!?]+[”’」』》）)]*|$)/g) || [block];
      return sentences.map((sentence) => sentence.trim()).filter(Boolean);
    });
  }

  // Keep the author's sentences intact, including punctuation and Latin words.
  function storyLines(text) {
    const scenes = [];
    for (const block of text.split(/\n\s*\n/)) {
      let scene = '';
      for (const sentence of block.match(/[^。！？!?]*[。！？!?]+[”’」』》）)]*|[^。！？!?]+$/g) || []) {
        if (scene && Array.from(scene + sentence).length > 45) {
          scenes.push(scene);
          scene = '';
        }
        scene += sentence;
      }
      if (scene) scenes.push(scene);
    }
    return scenes;
  }

  function sceneMood() {
    if (currentNode.startsWith('planning')) return 'plan';
    if (currentNode.startsWith('coding')) return 'code';
    if (currentNode.startsWith('poster')) return 'poster';
    if (currentNode === 'roles' || currentNode === 'vote') return currentNode;
    return 'chat';
  }

  function prepareFrame(shot) {
    const frame = new Image();
    frame.className = 'film-image';
    frame.alt = '';
    frame.decoding = 'async';
    frame.dataset.shot = shot;
    frame.src = window.StoryArtwork?.[shot] || `assets/scenes/${shot}.webp`;
    return frame;
  }

  function changeFilmShot(current) {
    const mood = current.dialog.dataset.scene;
    if (mood === 'egg' && current.index === 1) return;
    const pool = filmShots[mood];
    let position = shotPositions.get(mood) || 0;
    if (pool[position % pool.length] === lastShot) position += 1;
    const shot = pool[position % pool.length];
    shotPositions.set(mood, position + 1);
    lastShot = shot;

    // Reuse the actual prefetched image, even when the network response forbids caching.
    const incoming = current.nextFrame?.dataset.shot === shot ? current.nextFrame : prepareFrame(shot);
    const beat = current.index;
    current.nextFrame = beat < current.lines.length ? prepareFrame(pool[(position + 1) % pool.length]) : null;
    function showFrame() {
      if (narration !== current || !current.dialog.open || current.index !== beat || !incoming.naturalWidth) return;
      // Keep the outgoing shot opaque under the dissolve to avoid a dark flash.
      const stage = current.stage;
      if (stage.childElementCount === 2) stage.firstElementChild.remove();
      if (stage.lastElementChild) stage.lastElementChild.dataset.visible = 'back';
      incoming.dataset.visible = 'front';
      incoming.dataset.pan = beat % 2 ? 'left' : 'right';
      stage.append(incoming);
      current.dialog.dataset.shot = shot;
    }
    incoming.decode().then(showFrame, showFrame);
  }

  function paintStoryProgress(current) {
    const bar = current.progress;
    if (!bar) return;
    const total = current.lines.length;
    if (bar.childElementCount !== total) {
      bar.replaceChildren(...Array.from({ length: total }, () => document.createElement('i')));
    }
    const beat = Math.min(current.index, total);
    [...bar.children].forEach((dot, index) => {
      dot.toggleAttribute('data-past', index < beat - 1);
      dot.toggleAttribute('data-now', index === beat - 1);
    });
  }

  function stopNarration(dialog) {
    if (!narration || (dialog && narration.dialog !== dialog)) return;
    clearTimeout(narration.timer);
    narration.skip.hidden = true;
    narration.dialog.classList.remove('is-narrating');
    narration.progress?.replaceChildren();
    narration = null;
  }

  function finishNarration() {
    const current = narration;
    if (!current?.dialog.open) return;
    current.content.replaceChildren();
    stopNarration();
    current.done();
  }

  function skipNarration() {
    const current = narration;
    if (!current?.dialog.open) return;
    if (current.dialog === storyDialog && !inDetour) continueJumping();
    else finishNarration();
  }

  function revealBeat() {
    const current = narration;
    if (!current?.dialog.open) return;
    clearTimeout(current.timer);
    if (current.index === current.lines.length) {
      finishNarration();
      return;
    }
    const line = current.lines[current.index];
    const paragraph = document.createElement('p');
    const characters = Array.from(line).length;
    paragraph.className = 'story-line';
    paragraph.style.setProperty('--characters', characters);
    paragraph.classList.toggle('story-line-latin', /^[\x20-\x7e]+$/.test(line));
    paragraph.textContent = line;
    current.content.replaceChildren(paragraph);
    current.index += 1;
    current.dialog.dataset.beat = current.index;
    paintStoryProgress(current);
    const egg = current.dialog === eggDialog;
    changeFilmShot(current);
    const interval = egg
      ? eggCueDurations[current.index - 1]
      : Math.min(5100, Math.max(1900, 1110 + characters * 78));
    if (!reducedMotion.matches) {
      const entry = egg && current.index === 1 ? [
        { opacity: 0, transform: 'scale(1.19)', offset: 0 },
        { opacity: 0, transform: 'scale(1.19)', offset: .105, easing: 'cubic-bezier(.16,.76,.28,1)' },
        { opacity: 1, transform: 'scale(.982)', offset: .184 },
        { opacity: 1, transform: 'scale(1)', offset: .22 },
        { opacity: 1, transform: 'scale(1)', offset: .87, easing: 'ease-in' },
        { opacity: 0, transform: 'translateY(-9px) scale(1.015)', offset: 1 },
      ] : lineFade;
      paragraph.animate(entry, { duration: interval, fill: 'both' });
    }
    current.timer = setTimeout(revealBeat, interval);
  }

  function narrate(dialog, prefix, text, done) {
    stopNarration();
    const content = byId(`${prefix}-text`);
    const skip = byId(`${prefix}-skip`);
    const stage = dialog.querySelector('.film-stage');
    content.replaceChildren();
    stage.replaceChildren();
    dialog.dataset.scene = prefix === 'egg' ? 'egg' : sceneMood();
    dialog.dataset.beat = '0';
    delete dialog.dataset.shot;
    const lines = Array.isArray(text) ? text : storyLines(text);
    skip.hidden = !lines.length;
    dialog.classList.add('is-narrating');
    if (!dialog.open) showModal(dialog);
    narration = { dialog, content, skip, stage, lines, index: 0, done, progress: byId(`${prefix}-progress`) };
    if (lines.length) revealBeat();
    else {
      stopNarration();
      done();
    }
  }

  // One beat per tap. Buttons, links, the slider and the branch options keep
  // their own clicks: only a tap on the scene itself moves the story forward.
  function advanceNarration(event) {
    const current = narration;
    if (!current?.dialog.open || current.dialog !== event.currentTarget || event.defaultPrevented) return false;
    if (event.target?.closest?.('button, a, summary, input, textarea, select, [role="slider"]')) return false;
    if (typeof event.button === 'number' && event.button !== 0) return false;
    if (!event.repeat) revealBeat();
    return true;
  }

  const advanceKeys = ['Space', 'Enter', 'NumpadEnter', 'ArrowRight', 'ArrowDown', 'PageDown'];
  for (const dialog of [storyDialog, endingDialog, eggDialog]) {
    dialog.addEventListener('click', (event) => {
      if (advanceNarration(event)) event.preventDefault();
    });
    dialog.addEventListener('keydown', (event) => {
      if (!advanceKeys.includes(event.code) && !advanceKeys.includes(event.key)) return;
      if (advanceNarration(event)) event.preventDefault();
    });
  }

  function aimLocked() {
    return mode !== 'story' || !choices.length || storyFlight || retrying || cutTimer !== null || completed || activeInput !== null;
  }

  function setGoal() {
    const ready = mode === 'endless' ? Boolean(game?.selectedBranch) : aimAngle !== null && !storyFlight;
    jump.disabled = !ready || cutTimer !== null || completed || retrying;
    aimThumb.setAttribute('aria-disabled', String(aimLocked()));
    aimLeft.disabled = aimLocked() || aimAngle === -aimLimit;
    aimRight.disabled = aimLocked() || aimAngle === aimLimit;
    if (mode !== 'story') {
      delete pondDock.dataset.step;
      pondDock.removeAttribute('data-aligned');
      return;
    }
    const status = selectedChoice ? `已对准：${selectedChoice.label}`
      : aimAngle === null ? '点击滑轨或拖动滑钮' : '方向未对准';
    if (aimStatus.textContent !== status) aimStatus.textContent = status;
    aimStatus.parentElement.toggleAttribute('data-aligned', Boolean(selectedChoice));
    // Guide one jump at a time: find the rail, nudge with the edge buttons,
    // then hold to charge. The jump button turns gold with the arrow and leaf.
    const step = selectedChoice ? 'aimed' : aimAngle === null ? 'seek' : 'tune';
    if (pondDock.dataset.step !== step) pondDock.dataset.step = step;
    pondDock.toggleAttribute('data-aligned', Boolean(selectedChoice));
    const angleText = aimAngle === 0 ? '正前方' : `向${aimAngle < 0 ? '左' : '右'} ${Math.abs(aimAngle)} 度`;
    aimThumb.setAttribute('aria-valuetext', aimAngle === null ? status : `${angleText}，${status}`);
  }

  function showAimPosition(angle) {
    aimTrack.style.setProperty('--aim-position', `${50 + angle * 50 / aimLimit}%`);
    aimTrack.style.setProperty('--aim-angle', angle + 'deg');
    aimTrack.toggleAttribute('data-aligned', Boolean(selectedChoice));
    aimLens.style.setProperty('--glint-x', `${42 - angle * 28 / aimLimit}%`);
    aimThumb.setAttribute('aria-valuenow', String(angle));
  }

  function resetAim() {
    delete aimTrack.dataset.seek;
    aimAngle = null;
    selectedChoice = null;
    lastAttempt = null;
    syncChargeMark();
    showAimPosition(0);
  }

  function setStoryAim(value) {
    const angle = Math.max(-aimLimit, Math.min(aimLimit, Math.round(value)));
    if (aimAngle === angle) return;
    aimAngle = angle;
    const branchId = game.setAim(angle);
    selectedChoice = choices.find(({ id }) => id === branchId) || null;
    showAimPosition(angle);
    syncChargeMark();
    setGoal();
  }

  function renderNode() {
    const node = story.nodes[currentNode];
    byId('story-location').textContent = node.title;
    const question = node.prompt || storyBeats(node.text).at(-1);
    // Prefer a line break between clauses without changing the question.
    byId('story-question').replaceChildren(...question.split(/(?<=，)/).map(clause => {
      const span = document.createElement('span');
      span.textContent = clause;
      return span;
    }));
    const available = node.choices.filter((choice) => !choice.when || choice.when === stance);
    for (let i = available.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [available[i], available[j]] = [available[j], available[i]];
    }
    const layout = available.length === 3 ? ['left', 'forward', 'right']
      : available.length === 2 ? ['left', 'right'] : ['forward'];
    choices = available.map((choice, index) => ({ ...choice, direction: layout[index] }));
    // Reserve room for every possible readout before measuring the canvas.
    // A long choice wrapping while the slider moves must not resize the pond.
    const messages = ['点击滑轨或拖动滑钮', ...choices.map(choice => '已对准：' + choice.label)];
    document.querySelector('.aim-reserve').replaceChildren(...messages.map(message => {
      const span = document.createElement('span');
      span.textContent = message;
      return span;
    }));
    const nodeChanged = markVisitedNode(currentNode);
    const previouslySeen = progress.seenBranches.size;
    for (const choice of choices) progress.seenBranches.add(branchKey(currentNode, choice.id, choice.to));
    if (nodeChanged || progress.seenBranches.size !== previouslySeen) saveProgress();
    resetAim();
    branchOptionsText.textContent = choices.map(({ direction, label }) => `${directions[direction]}：${label}`).join('。');
    game.setBranches(choices, { clearLandingFeedback: true });
    setGoal();
  }

  function showScene(node, scene, opening = false) {
    const nodeChanged = markVisitedNode(currentNode);
    if (nodeChanged) saveProgress();
    byId('story-kicker').textContent = `${courseName} · ${opening ? '故事开始' : '故事片段'}`;
    byId('story-title').textContent = node.title;
    narrate(storyDialog, 'story', scene ? `${scene}\n\n${node.text}` : node.text, continueJumping);
  }

  function showDdlDetour() {
    const detour = story.ddlDetour;
    const nodeChanged = markVisitedNode('ddlDetour');
    if (nodeChanged) saveProgress();
    inDetour = true;
    byId('story-kicker').textContent = `${courseName} · 支线`;
    byId('story-title').textContent = detour.title;
    narrate(storyDialog, 'story', detour.text, () => {
      const buttons = detour.choices.map(({ label, response }) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'button button-scene-outline';
        button.textContent = label;
        button.addEventListener('click', () => {
          if (ddlOptions.hidden) return;
          ddlOptions.hidden = true;
          narrate(storyDialog, 'story', response, continueJumping);
        });
        return button;
      });
      ddlOptions.replaceChildren(...buttons);
      ddlOptions.hidden = false;
      buttons[0]?.focus({ preventScroll: true });
    });
  }

  function continueJumping() {
    if (storyExit || !storyDialog.open || !gameOpen || mode !== 'story') return;
    stopNarration(storyDialog);
    ddlOptions.hidden = true;
    if (!inDetour) renderNode();
    inDetour = false;

    function returnToPond() {
      storyDialog.close();
      game.resume();
      aimThumb.focus({ preventScroll: true });
    }

    if (reducedMotion.matches) {
      returnToPond();
      return;
    }

    const exit = storyDialog.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: 520, easing: 'cubic-bezier(.46,.06,.23,1)', fill: 'forwards' },
    );
    storyExit = exit;
    exit.finished.then(() => {
      if (storyExit !== exit) return;
      storyExit = null;
      returnToPond();
      exit.cancel();
    }, () => {});
  }

  function showEgg(endsRun = false, newlyEarned = []) {
    narrate(eggDialog, 'egg', eggLines, () => {
      showAchievementUnlocks(newlyEarned, () => showUnlock({
        title: '奶蛙大笑', mark: '笑', theme: 'amber',
        description: '八次签到失败 · 彩蛋图鉴', image: eggArt.src,
        replay: !endsRun || progress.laugh,
        actionLabel: endsRun && progress.laugh ? '结束本局' : undefined,
        onAccept: () => {
          eggDialog.close();
          if (!endsRun) return;
          progress.laugh = true;
          saveProgress();
          location.hash = 'home';
        },
      }));
    });
  }

  function endingPortrait(id) {
    return window.CollectibleArtwork?.[id] || `assets/collectibles/${id}.webp`;
  }

  function collectionCard(title, mark, theme, detail, { image, replay, lane, badge } = {}) {
    const card = document.createElement(replay ? 'button' : 'article');
    card.className = 'catalog-card';
    card.dataset.theme = theme;
    if (lane !== undefined) {
      // The route a card came from is written on its back, like a stamp.
      card.dataset.lane = String(lane);
      const seal = document.createElement('span');
      seal.className = 'catalog-lane';
      seal.textContent = laneStamps[lane] ?? laneStamps[0];
      seal.title = laneNames[lane] ?? laneNames[0];
      card.append(seal);
    }
    if (image) {
      const portrait = document.createElement('img');
      portrait.src = image;
      portrait.className = 'catalog-portrait';
      portrait.alt = '';
      portrait.loading = 'lazy';
      portrait.decoding = 'async';
      card.append(portrait);
    }
    for (const [name, value] of [['mark', mark], ['title', title], ['detail', detail]]) {
      const text = document.createElement('span');
      text.className = `catalog-${name}`;
      text.textContent = value;
      card.append(text);
    }
    if (badge) {
      const tag = document.createElement('span');
      tag.className = 'catalog-badge';
      tag.textContent = badge;
      card.append(tag);
    }
    if (replay) {
      card.type = 'button';
      card.addEventListener('click', replay);
    }
    return card;
  }

  function renderCollection(prefix = 'collection') {
    const items = byId(`${prefix}-items`);
    items.replaceChildren();
    for (const [index, [id, ending]] of Object.entries(story.endings).entries()) {
      const unlocked = progress.endings.has(id);
      if (unlocked) {
        const image = endingPortrait(id);
        items.append(collectionCard(ending.collectible, ending.mark, ending.theme, ending.title, {
          image, lane: mapLane(id), badge: '重播',
          replay: () => showUnlock({
            title: ending.collectible, mark: ending.mark, theme: ending.theme,
            description: ending.title, image, replay: true,
          }),
        }));
      } else {
        const card = collectionCard('未解锁', '？', 'locked', `结局图鉴 ${String(index + 1).padStart(2, '0')}`, { lane: mapLane(id) });
        card.dataset.locked = '';
        items.append(card);
      }
    }
    if (progress.collectionScore) {
      const description = `已收藏 · 落点 ${progress.collectionScore} 分`;
      const image = window.CollectibleArtwork?.scholar || 'assets/scholar-frog.webp';
      items.append(collectionCard('知行蛙', '书', 'plum', description, {
        image, lane: 0, badge: '重播',
        replay: () => showUnlock({ title: '知行蛙', mark: '书', theme: 'plum', description, image, replay: true }),
      }));
    }
    const eggCard = progress.laugh
      ? collectionCard('奶蛙大笑', '笑', 'amber', '落水彩蛋 · 重播', {
        image: eggArt.src, lane: 4, replay: () => showEgg(),
      })
      : collectionCard('未解锁', '？', 'locked', '彩蛋图鉴', { lane: 4 });
    eggCard.toggleAttribute('data-locked', !progress.laugh);
    items.append(eggCard);
    const extra = progress.collectionScore ? 1 : 0;
    const count = progress.endings.size + Number(progress.laugh) + extra;
    const total = Object.keys(story.endings).length + 1 + extra;
    byId(`${prefix}-summary`).textContent = `已解锁 ${count} 张 · 未解锁 ${total - count} 张`;
    const bar = byId(`${prefix}-progress`);
    if (bar) bar.style.setProperty('--progress', `${total ? Math.round(count / total * 100) : 0}%`);
  }

  function openCollection() {
    if (!gameOpen || collection.open || cutTimer !== null) return;
    renderCollection();
    showModal(collection);
  }

  function awardAchievements(ids) {
    const newlyEarned = [];
    for (const id of ids) {
      if (progress.achievements.has(id)) continue;
      progress.achievements.add(id);
      newlyEarned.push(story.achievements[id]);
    }
    return newlyEarned;
  }

  function showAchievementUnlocks(achievements, onDone, index = 0) {
    if (index === achievements.length) {
      onDone();
      return;
    }
    showUnlock({
      ...achievements[index],
      achievementCount: achievements.length > 1 ? ` · ${index + 1} / ${achievements.length}` : '',
      actionLabel: index + 1 < achievements.length ? '下一枚成就' : '收下成就',
      onAccept: () => showAchievementUnlocks(achievements, onDone, index + 1),
    });
  }

  function openAchievements() {
    if (gameOpen || modalOpen()) return;
    const items = byId('achievement-items');
    const title = byId('achievement-detail-title');
    const body = byId('achievement-detail-body');
    let selected;
    const achievements = Object.entries(story.achievements);
    const cards = achievements.map(([id, achievement]) => {
      const earned = progress.achievements.has(id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'achievement-card';
      card.dataset.theme = achievement.theme;
      card.toggleAttribute('data-locked', !earned);
      card.setAttribute('aria-pressed', 'false');
      card.setAttribute('aria-controls', 'achievement-detail');
      for (const [name, text] of [['mark', achievement.mark], ['title', achievement.title], ['status', earned ? '已达成' : '未达成']]) {
        const label = document.createElement('span');
        label.className = `achievement-${name}`;
        label.textContent = text;
        card.append(label);
      }
      card.addEventListener('click', () => {
        selected?.setAttribute('aria-pressed', 'false');
        selected = card;
        card.setAttribute('aria-pressed', 'true');
        title.textContent = achievement.title;
        body.textContent = achievement.hidden
          ? (earned ? achievement.description : '隐藏成就，达成条件保密。')
          : `${achievement.description}\n${achievement.condition}`;
      });
      return card;
    });
    items.replaceChildren(...cards);
    byId('achievements-summary').textContent = `已达成 ${progress.achievements.size} / ${achievements.length}`;
    cards[0]?.click();
    showModal(achievementsDialog);
  }

  function showEnding(id, isNew, newlyEarned) {
    const ending = story.endings[id];
    endingDialog.dataset.phase = 'ending';
    endingDialog.setAttribute('aria-labelledby', 'ending-title');
    endingDialog.scrollTop = 0;
    byId('precision-report').hidden = true;
    const kind = ending.hidden ? '隐藏结局' : '故事结局';
    byId('ending-kicker').textContent = newlyEarned.length ? `${kind} · 新成就 ${newlyEarned.length} 项` : kind;
    byId('ending-title').textContent = ending.title;

    const { attempts, hits, misses, centerHits, edgeHits, precisionTotal, peakPrecision } = game.getStats();
    const average = precisionTotal / attempts;
    const feedback = precisionGrades.find(({ minimum }) => average >= minimum);
    endingDialog.dataset.grade = feedback.grade;
    byId('result-percent').textContent = percentage.format(hits / attempts);
    byId('result-attempts').textContent = `${hits} 次命中 / ${attempts} 次起跳`;
    byId('result-peak').textContent = `${peakPrecision} 分`;
    byId('result-misses').textContent = misses;
    byId('result-grade').textContent = feedback.grade;
    byId('result-average').textContent = `中心 ${centerHits} 次，擦边 ${edgeHits} 次。平均落点 ${average.toFixed(1)} 分，含落水 0 分。`;

    narrate(endingDialog, 'ending', ending.text, () => {
      const awards = newlyEarned.map(({ title }) => title).join('、');
      const achievements = awards ? `新成就：${awards}。` : '';
      announcement.textContent = `已达成结局「${ending.title}」。${achievements}`;
      const afterCollectible = () => showEndingFollowup(feedback, newlyEarned);
      if (!isNew) {
        afterCollectible();
        return;
      }

      endingDialog.dataset.phase = 'interlude';
      showUnlock({
        title: ending.collectible, mark: ending.mark, theme: ending.theme,
        description: ending.title, image: endingPortrait(id),
        onAccept: afterCollectible,
      });
    });
  }

  function showEndingFollowup(feedback, newlyEarned) {
    endingDialog.dataset.phase = 'interlude';
    const continueToReport = () => showAchievementUnlocks(newlyEarned, () => {
      showPrecisionReport(feedback);
      byId('report-title').focus({ preventScroll: true });
    });
    if (progress.endlessUnlockSeen) {
      continueToReport();
      return;
    }
    endlessUnlockNext = continueToReport;
    endlessUnlockContinue.textContent = newlyEarned.length ? '继续领奖' : '查看本局报告';
    showModal(endlessUnlockDialog);
    progress.endlessUnlockSeen = true;
    saveProgress();
    endlessUnlockContinue.focus({ preventScroll: true });
  }

  function finishEndlessUnlock() {
    if (!endlessUnlockDialog.open) return;
    const next = endlessUnlockNext;
    endlessUnlockNext = undefined;
    endlessUnlockDialog.close();
    if (endingDialog.open) next?.();
  }

  function showPrecisionReport({ lines, farewell }) {
    const content = byId('report-text');
    const stats = byId('result-stats');
    const actions = byId('report-actions');
    clearTimeout(reportTimer);
    stats.hidden = true;
    actions.hidden = true;
    endingDialog.setAttribute('aria-labelledby', 'report-title');
    endingDialog.dataset.phase = 'report';
    byId('precision-report').hidden = false;
    endingDialog.scrollTop = 0;

    function showLine(text, duration) {
      const line = document.createElement('p');
      line.className = 'report-line';
      line.textContent = text;
      line.style.setProperty('--characters', Array.from(text).length);
      content.replaceChildren(line);
      if (!reducedMotion.matches) line.animate(lineFade, { duration, fill: 'both' });
    }

    showLine(lines[0], 2750);
    reportTimer = setTimeout(() => {
      stats.hidden = false;
      showLine(lines[1], 3550);
      reportTimer = setTimeout(() => {
        const quip = document.createElement('p');
        quip.className = 'report-quip';
        quip.textContent = farewell;
        content.replaceChildren(quip);
        actions.hidden = false;
      }, 3550);
    }, 2750);
  }

  function dismissUnlock() {
    const advance = unlockAccepted;
    unlockAccepted = undefined;
    unlockDialog.close();
    if (advance) {
      // Resolve the closed layout so a following award starts the flip from the beginning.
      void unlockDialog.offsetWidth;
      advance();
    }
  }

  function showEndlessResult() {
    ranks.result(runScore, progress.endlessBest, game.points);
  }

  function afterLanding(action, delay = reducedMotion.matches ? 0 : 490) {
    cutTimer = setTimeout(() => {
      cutTimer = null;
      if (!gameOpen) return;
      setGoal();
      action();
    }, delay);
    setGoal();
  }

  function showAttendanceFailure(misses) {
    const count = Math.min(misses, courseTopics.length);
    const topic = courseTopics[count - 1];
    byId('game-title').textContent = topic;
    byId('attendance-text').textContent = '你没扫码，签到失败';
    byId('attendance-progress').textContent = `${count} / ${courseTopics.length}`;
    attendanceWarning.hidden = false;
    clearTimeout(attendanceTimer);
    attendanceTimer = setTimeout(() => { attendanceWarning.hidden = true; }, 2550);
  }

  function announceLanding({ hit, branchId, precision, power, rawPower, correction, quality, streak }) {
    storyFlight = false;
    if (mode === 'endless') ranks.landing(rawPower, hit);
    if (progress.soundEnabled && !document.hidden) chargeAudio.landing(quality, streak);
    if (!hit) {
      if (mode === 'endless') {
        announcement.textContent = `落水，本局跳中 ${runScore} 片，共 ${game.points} 分。`;
        completed = true;
        afterLanding(showEndlessResult);
        return;
      }

      const { misses } = game.getStats();
      announcement.textContent = `落水，${correction}。这次蓄力 ${power}%。`;
      lastAttempt = selectedChoice ? { angle: aimAngle, power } : null;
      syncChargeMark();
      showAttendanceFailure(misses);
      if (misses >= courseTopics.length) {
        completed = true;
        const newlyEarned = awardAchievements(['missedScan', 'perfectAbsence']);
        saveProgress();
        afterLanding(() => showEgg(true, newlyEarned), 1250);
        return;
      }

      const missedChoice = choices.find(({ id }) => id === branchId);
      if (!detourSeen && missedChoice && Object.hasOwn(story.endings, missedChoice.to)
          && Math.random() < story.ddlDetour.chance) {
        detourSeen = true;
        const branchChanged = unlockBranch(currentNode, missedChoice.id, 'ddlDetour');
        if (branchChanged) saveProgress();
        afterLanding(() => showRareEvent({
          chance: story.ddlDetour.chance,
          description: '落水后，一条赶专业课 DDL 的隐藏支线出现了。',
          onContinue: showDdlDetour,
        }), 1100);
      }
      return;
    }
    if (precision >= 90 && precision <= 100 && precision > progress.collectionScore) {
      progress.collectionScore = precision;
      saveProgress();
    }
    if (mode === 'endless') {
      announcement.textContent = streak ? `${streak} 连击，准度 ${precision}%，本跳加 ${Math.min(5, streak)} 分。` : '擦边落地，连击清零，加 1 分。';
      setGoal();
      return;
    }
    const choice = choices.find(({ id }) => id === branchId);
    announcement.textContent = `${choice.label}，落点 ${precision} 分。`;
    if (choice.stance) stance = choice.stance;
    let destination = choice.to;
    let roll = Math.random();
    let triggeredVariant = null;
    for (const variant of choice.variants || []) {
      roll -= variant.chance;
      if (roll < 0) {
        destination = variant.to;
        triggeredVariant = variant;
        break;
      }
    }
    const mapBranchChanged = unlockBranch(currentNode, choice.id, destination);
    if (mapBranchChanged) saveProgress();
    resetAim();
    branchOptionsText.textContent = '';
    completed = Object.hasOwn(story.endings, destination);
    if (completed) {
      const endingChanged = markVisitedNode(destination);
      if (endingChanged) saveProgress();
    }
    if (completed) {
      const isNew = !progress.endings.has(destination);
      progress.endings.add(destination);
      const earned = [...story.endings[destination].achievements];
      if (game.getStats().misses > 0) earned.push('missedScan');
      const newlyEarned = awardAchievements(earned);
      saveProgress();
      const finishEnding = () => showEnding(destination, isNew, newlyEarned);
      const presentEnding = () => {
        if (triggeredVariant && triggeredVariant.chance <= 0.1) {
          showRareEvent({ chance: triggeredVariant.chance, onContinue: finishEnding });
        } else finishEnding();
      };
      afterLanding(presentEnding);
    } else {
      currentNode = destination;
      const presentScene = () => {
        if (triggeredVariant && triggeredVariant.chance <= 0.1) {
          showRareEvent({ chance: triggeredVariant.chance, onContinue: () => showScene(story.nodes[destination], choice.scene) });
        } else showScene(story.nodes[destination], choice.scene);
      };
      afterLanding(presentScene);
    }
  }

  function syncChargeMark() {
    // The old release point is useful only for a retry at the same angle.
    const show = lastAttempt && lastAttempt.angle === aimAngle && mode === 'story';
    chargeMark.hidden = !show;
    if (show) chargeMark.style.left = lastAttempt.power + '%';
    if (activeInput === null) chargeValue.textContent = show ? '上次 ' + lastAttempt.power + '%' : '0%';
  }

  function updateCharge(percent) {
    chargeValue.textContent = percent + '%';
    chargeFill.style.transform = `scaleX(${percent / 100})`;
    jump.style.setProperty('--charge-shine', `${percent * 2.4 - 120}%`);
    if (activeInput !== null && progress.soundEnabled) chargeAudio.setCharge(percent);
  }

  function restart() {
    cancelInput();
    clearTimeout(cutTimer);
    cutTimer = null;
    currentNode = story.start;
    stance = undefined;
    choices = [];
    resetAim();
    storyFlight = false;
    detourSeen = false;
    inDetour = false;
    ddlOptions.hidden = true;
    clearTimeout(attendanceTimer);
    attendanceWarning.hidden = true;
    byId('game-title').textContent = mode === 'endless' ? '无尽模式' : '奶蛙修身记';
    completed = false;
    retrying = false;
    branchOptionsText.textContent = '';
    announcement.textContent = '';
    game.setEndless(mode === 'endless');
    game.reset();
    if (mode === 'endless') {
      gamePage.querySelector('.game-lesson').textContent = ranks.label;
      game.startTrail(() => ranks.random());
      setGoal();
      byId('game-title').focus({ preventScroll: true });
      return;
    }
    setGoal();
    byId('story-location').textContent = story.nodes[currentNode].title;
    byId('story-question').textContent = '';
    showScene(story.nodes[currentNode], '', true);
  }

  function endWelcome() {
    clearTimeout(introTimer);
    intro.hidden = true;
    header.inert = false;
    home.inert = false;
  }

  function startWelcome() {
    if (location.hash || reducedMotion.matches) return;
    home.style.setProperty('--reveal-delay', '1.67s');
    home.classList.add('home-reveal');
    intro.hidden = false;
    header.inert = true;
    home.inert = true;
    introTimer = setTimeout(endWelcome, 2850);
  }

  function route() {
    const destination = location.hash.slice(1);
    if (destination === endlessHash && progress.endings.size === 0) {
      location.hash = 'home';
      return;
    }
    if (destination && !intro.hidden) endWelcome();
    const wasOpen = gameOpen;
    const lastMode = mode;
    gameOpen = destination === gameHash || destination === endlessHash;
    mode = destination === endlessHash ? 'endless' : 'story';
    if (gameOpen) {
      home.classList.remove('home-reveal');
      home.style.removeProperty('--reveal-delay');
    } else if (wasOpen) {
      home.classList.add('home-reveal');
    }
    header.hidden = gameOpen;
    home.hidden = gameOpen;
    gamePage.hidden = !gameOpen;
    palettePicker.open = false;
    const nav = document.querySelector(gameOpen ? '.game-nav' : '.header-content');
    if (palettePicker.parentElement !== nav) nav.append(palettePicker);

    if (wasOpen !== gameOpen || lastMode !== mode) {
      ranks.leave();
      clearTimeout(cutTimer);
      cutTimer = null;
      clearTimeout(reportTimer);
      clearTimeout(attendanceTimer);
      attendanceWarning.hidden = true;
      storyExit?.cancel();
      storyExit = null;
      rareEventAction = null;
      unlockAccepted = undefined;
      endlessUnlockNext = undefined;
      stopNarration();
      cancelInput();
      for (const dialog of dialogs) if (dialog.open) dialog.close();
      if (wasOpen) {
        chargeAudio.stop();
        game.setActive(false);
      }
    }

    if (gameOpen) {
      const endless = mode === 'endless';
      gamePage.dataset.mode = mode;
      byId('score-label').textContent = endless ? '得分' : '本次命中';
      byId('best-label-game').textContent = endless ? '最高分' : '最高命中';
      gamePage.querySelector('.game-lesson').textContent = endless ? '奶蛙跳一跳' : courseName;
      if (!game) {
        game = new window.FrogJump(canvas, {
          palette: document.documentElement.dataset.palette,
          onScore: updateScore,
          onState: (state) => {
            retrying = state === 'retrying';
            pondDock.dataset.state = state;
            setGoal();
          },
          onCharge: updateCharge,
          onLanding: announceLanding,
        });
      }
      game.setActive(true);
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (!wasOpen || lastMode !== mode) {
        if (endless) ranks.enter();
        else restart();
      }
      return;
    }

    startEndless.hidden = progress.endings.size === 0;
    if (!modalOpen()) renderCollection('home-collection');
    if (destination === 'home-collection') {
      homeCollection.scrollIntoView();
      byId('home-collection-title').focus({ preventScroll: true });
    } else if (wasOpen || destination === 'courses') {
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (wasOpen) (lastMode === 'endless' ? startEndless : startGame).focus({ preventScroll: true });
    }
  }

  function startInput(input) {
    if (activeInput !== null || aimDrag || !gameOpen || jump.disabled || modalOpen()) return false;
    if (game.press() === false) return false;
    activeInput = input;
    chargeValue.textContent = '0%';
    jump.dataset.charging = '';
    if (mode === 'story') setGoal();
    if (progress.soundEnabled) chargeAudio.start();
    return true;
  }

  function finishInput(input) {
    if (input !== activeInput) return;
    activeInput = null;
    delete jump.dataset.charging;
    chargeAudio.stop();
    const released = game.release();
    if (mode === 'story') {
      storyFlight = released;
      setGoal();
    }
  }

  function cancelInput() {
    if (aimDrag) endAimDrag(aimDrag.id);
    if (activeInput === null) return;
    activeInput = null;
    delete jump.dataset.charging;
    chargeAudio.stop();
    game.cancel();
    syncChargeMark();
    if (mode === 'story') setGoal();
  }

  function endAimDrag(id) {
    if (aimDrag?.id !== id) return;
    settleLens();
    aimDrag = null;
    delete aimThumb.dataset.dragging;
    if (aimTrack.hasPointerCapture(id)) aimTrack.releasePointerCapture(id);
  }

  function pointerAimAngle(clientX) {
    return aimDrag.angle + (clientX - aimDrag.startX) * aimDrag.degreesPerPixel;
  }

  function settleLens() {
    clearTimeout(aimDrag?.settleTimer);
    aimLens.style.removeProperty('--stretch');
  }

  function stretchLens(event) {
    if (reducedMotion.matches) return;
    const elapsed = Math.max(1, event.timeStamp - aimDrag.time);
    const speed = Math.abs(event.clientX - aimDrag.x) / elapsed;
    aimDrag.x = event.clientX;
    aimDrag.time = event.timeStamp;
    aimLens.style.setProperty('--stretch', Math.min(.17, speed * .095));
    clearTimeout(aimDrag.settleTimer);
    aimDrag.settleTimer = setTimeout(settleLens, 70);
  }

  function paintRailLens() {
    // The rail always meets its thumb at the same point. Refract it once at
    // double resolution, then move the small glass layer with the pointer.
    const lens = aimLens.querySelector('canvas');
    const context = lens.getContext('2d');
    const { width, height } = lens;
    const pixels = context.createImageData(width, height);
    const tint = getComputedStyle(aimTrack).getPropertyValue('--rail-light').trim() || '#b3ffda';
    const [red, green, blue] = tint.match(/[a-f\d]{2}/gi).map(hex => parseInt(hex, 16));
    const radius = height / 2;
    const straight = width / 2 - radius;
    const trackRadius = radius * 4 / 17;
    for (let row = 0; row < height; row++) {
      const y = row + .5 - radius;
      for (let column = 0; column < width; column++) {
        const x = column + .5 - width / 2;
        const dx = Math.max(0, Math.abs(x) - straight);
        const distance = Math.hypot(dx, y);
        if (distance >= radius) continue;
        const normal = distance / radius;
        const bend = Math.asin(normal) - Math.asin(normal / 1.5);
        const offset = Math.tan(bend) * radius * (.26 + .42 * (1 - normal));
        const sampleY = Math.abs(y) * (1 - offset / distance);
        const band = Math.max(0, Math.min(1, (trackRadius + 1.5 - sampleY) / 3));
        const rim = normal ** 12;
        const index = 4 * (row * width + column);
        pixels.data[index] = (x < 0 ? red : 215) + 90 * rim;
        pixels.data[index + 1] = (x < 0 ? green : 255) + 40 * rim;
        pixels.data[index + 2] = (x < 0 ? blue : 249) + 30 * rim;
        pixels.data[index + 3] = 255 * (band * (x < 0 ? .72 : .24) + rim * .58);
      }
    }
    context.putImageData(pixels, 0, 0);
  }

  function paintSwatch(element, name) {
    const { water, label, leaf } = window.FrogJump.palettes[name];
    element.style.setProperty('--sky', water[0]);
    element.style.setProperty('--wave', water[2]);
    element.style.setProperty('--hill', label);
    element.style.setProperty('--lily', leaf[1]);
  }

  function choosePalette(name, save = false) {
    if (!Object.hasOwn(window.FrogJump.palettes, name)) name = 'lotus';
    const root = document.documentElement;
    if (name === root.dataset.palette) return;
    root.dataset.palette = name;
    for (const btn of paletteButtons) {
      const selected = btn.dataset.swatch === name;
      btn.setAttribute('aria-pressed', String(selected));
      if (selected) paletteToggle.setAttribute('aria-label', '游戏配色，当前为' + btn.textContent.trim());
    }
    paintSwatch(paletteToggle, name);
    paintRailLens();
    game?.setPalette(name);
    if (save) {
      try { localStorage.setItem(paletteKey, name); } catch { /* Session only. */ }
      if (!reducedMotion.matches) {
        const art = gameOpen ? canvas : home.querySelector('.hero-art');
        art.animate([{ opacity: .7 }, { opacity: 1 }], { duration: 340, easing: 'ease-out' });
      }
    }
  }

  for (const btn of paletteButtons) {
    paintSwatch(btn, btn.dataset.swatch);
    btn.addEventListener('click', () => {
      choosePalette(btn.dataset.swatch, true);
      palettePicker.open = false;
      paletteToggle.focus({ preventScroll: true });
    });
  }
  let savedPalette;
  try { savedPalette = localStorage.getItem(paletteKey); } catch { /* Storage disabled. */ }
  choosePalette(savedPalette);
  document.addEventListener('pointerdown', event => {
    if (palettePicker.open && !palettePicker.contains(event.target)) palettePicker.open = false;
  });
  document.addEventListener('focusin', event => {
    if (palettePicker.open && !palettePicker.contains(event.target)) palettePicker.open = false;
  });
  palettePicker.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !palettePicker.open) return;
    event.preventDefault();
    palettePicker.open = false;
    paletteToggle.focus({ preventScroll: true });
  });

  function moveHighlight(event) {
    if (reducedMotion.matches) return;
    const button = event.target.closest('.button, .game-nav-actions button');
    if (!button || button.disabled) return;
    const rect = button.getBoundingClientRect();
    button.style.setProperty('--glint-x', `${100 * (event.clientX - rect.left) / rect.width}%`);
    button.style.setProperty('--glint-y', `${100 * (event.clientY - rect.top) / rect.height}%`);
  }

  document.addEventListener('pointerdown', moveHighlight, { passive: true });
  document.addEventListener('pointermove', moveHighlight, { passive: true });
  document.addEventListener('pointerout', (event) => {
    const button = event.target.closest('.button, .game-nav-actions button');
    if (!button || button.contains(event.relatedTarget)) return;
    button.style.removeProperty('--glint-x');
    button.style.removeProperty('--glint-y');
  });

  aimTrack.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || aimDrag || !gameOpen || aimLocked() || modalOpen()) return;
    const { left, width } = aimTrack.getBoundingClientRect();
    if (!width) return;
    const degreesPerPixel = 2 * aimLimit / width;
    const fromThumb = aimThumb.contains(event.target);
    const angle = fromThumb
      ? aimAngle ?? 0 : (event.clientX - left) * degreesPerPixel - aimLimit;
    event.preventDefault();
    aimThumb.focus({ preventScroll: true });
    aimDrag = {
      id: event.pointerId, startX: event.clientX, angle, degreesPerPixel, moved: false,
      x: event.clientX, time: event.timeStamp,
    };
    aimThumb.dataset.dragging = '';
    aimTrack.toggleAttribute('data-seek', !fromThumb);
    if (!fromThumb) setStoryAim(angle);
    aimTrack.setPointerCapture(event.pointerId);
  });
  aimTrack.addEventListener('pointermove', (event) => {
    if (aimDrag?.id !== event.pointerId) return;
    if (!aimDrag.moved && Math.abs(event.clientX - aimDrag.startX) < 2) return;
    if (!aimDrag.moved) {
      aimDrag.moved = true;
      delete aimTrack.dataset.seek;
    }
    stretchLens(event);
    setStoryAim(pointerAimAngle(event.clientX));
  });
  aimTrack.addEventListener('pointerup', (event) => {
    if (aimDrag?.id !== event.pointerId) return;
    setStoryAim(pointerAimAngle(event.clientX));
    endAimDrag(event.pointerId);
  });
  for (const name of ['pointercancel', 'lostpointercapture']) {
    aimTrack.addEventListener(name, (event) => endAimDrag(event.pointerId));
  }
  for (const [control, step] of [[aimLeft, -1], [aimRight, 1]]) {
    control.addEventListener('click', event => {
      if (aimDrag || !gameOpen || aimLocked() || modalOpen()) return;
      aimTrack.dataset.seek = '';
      setStoryAim((aimAngle ?? 0) + step);
      if (event.detail) aimThumb.focus({ preventScroll: true });
    });
  }
  aimThumb.addEventListener('keydown', (event) => {
    const step = event.shiftKey ? 1 : 2;
    const changes = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step };
    if (!Object.hasOwn(changes, event.key) && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    if (!gameOpen || aimLocked() || modalOpen()) return;
    aimTrack.dataset.seek = '';
    if (event.key === 'Home') setStoryAim(-aimLimit);
    else if (event.key === 'End') setStoryAim(aimLimit);
    else setStoryAim((aimAngle ?? 0) + changes[event.key]);
  });

  for (const control of [canvas, jump]) {
    control.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || !startInput(event.pointerId)) return;
      event.preventDefault();
      control.setPointerCapture(event.pointerId);
    });
    control.addEventListener('pointerup', (event) => finishInput(event.pointerId));
    control.addEventListener('pointercancel', (event) => {
      if (event.pointerId === activeInput) cancelInput();
    });
    control.addEventListener('lostpointercapture', (event) => {
      if (event.pointerId === activeInput) cancelInput();
    });
    control.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  window.addEventListener('keydown', (event) => {
    const enterOnJump = event.code === 'Enter' && event.target === jump;
    const spaceInGame = event.code === 'Space' && !event.target.closest?.('a, summary, button:not(#jump), input, textarea');
    if (event.defaultPrevented || !gameOpen || modalOpen() || !(enterOnJump || spaceInGame)) return;
    event.preventDefault();
    if (!event.repeat) startInput(event.code);
  });
  window.addEventListener('keyup', (event) => {
    if (event.code !== activeInput) return;
    event.preventDefault();
    finishInput(event.code);
  });
  window.addEventListener('blur', cancelInput);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelInput();
      chargeAudio.stop();
    }
  });
  soundSwitch.setAttribute('aria-checked', String(progress.soundEnabled));
  soundSwitch.addEventListener('click', () => {
    progress.soundEnabled = !progress.soundEnabled;
    soundSwitch.setAttribute('aria-checked', String(progress.soundEnabled));
    if (!progress.soundEnabled) chargeAudio.stop();
    else if (activeInput !== null) chargeAudio.start();
    else chargeAudio.prepare();
    saveProgress();
  });
  byId('restart-story').addEventListener('click', () => {
    endingDialog.close();
    restart();
  });
  collectionButton.addEventListener('click', openCollection);
  branchMapButton.addEventListener('click', openBranchMap);
  rareEventContinue.addEventListener('click', dismissRareEvent);
  endlessUnlockContinue.addEventListener('click', finishEndlessUnlock);
  byId('open-achievements').addEventListener('click', openAchievements);
  for (const prefix of ['story', 'ending', 'egg']) {
    const dialog = byId(`${prefix}-dialog`);
    dialog.prepend(byId('film-backdrop').content.cloneNode(true));
    byId(`${prefix}-skip`).addEventListener('click', skipNarration);
  }
  endingDialog.addEventListener('cancel', (event) => event.preventDefault());
  rareEventDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    dismissRareEvent();
  });
  branchMapDialog.addEventListener('close', () => {
    if (!gameOpen || mode !== 'story' || modalOpen() || completed) return;
    game.resume();
    branchMapButton.focus({ preventScroll: true });
  });
  window.addEventListener('resize', fitBranchMap);
  branchMapZoomIn.addEventListener('click', () => zoomMapBy(mapZoomLimits.step));
  branchMapZoomOut.addEventListener('click', () => zoomMapBy(1 / mapZoomLimits.step));
  branchMapRecenter.addEventListener('click', () => applyMapZoom(mapZoom, mapFrame.current, mapFrame.keep));
  branchMapDialog.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const zoomIn = event.key === '+' || event.key === '=' || event.code === 'NumpadAdd';
    const zoomOut = event.key === '-' || event.key === '_' || event.code === 'NumpadSubtract';
    const recenter = event.key === '0' || event.key === 'Home';
    if (!zoomIn && !zoomOut && !recenter) return;
    event.preventDefault();
    if (recenter) applyMapZoom(mapZoom, mapFrame.current, mapFrame.keep);
    else zoomMapBy(zoomIn ? mapZoomLimits.step : 1 / mapZoomLimits.step);
  });
  branchMapViewport.addEventListener('wheel', (event) => {
    // A plain wheel keeps scrolling the map; Ctrl/Cmd + wheel zooms in place.
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    zoomMapBy(event.deltaY < 0 ? 1.12 : 1 / 1.12);
  }, { passive: false });
  endlessDialog.addEventListener('cancel', (event) => event.preventDefault());
  endlessUnlockDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    finishEndlessUnlock();
  });
  eggDialog.addEventListener('cancel', (event) => event.preventDefault());
  storyDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (inDetour && narration) finishNarration();
    else continueJumping();
  });
  collection.addEventListener('close', () => {
    if (gameOpen && !modalOpen() && !completed) game.resume();
  });
  eggDialog.addEventListener('close', () => {
    stopNarration(eggDialog);
  });
  unlockDialog.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    dismissUnlock();
  });
  unlockDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    dismissUnlock();
  });
  unlockDialog.addEventListener('close', () => {
    if (!unlockDialog.open) unlockEffects.stop();
  });

  for (const entrance of [startGame, startEndless]) {
    entrance.addEventListener('click', () => {
      if (progress.soundEnabled) chargeAudio.prepare();
    });
  }
  intro.addEventListener('animationend', (event) => {
    if (event.target === intro && event.animationName === 'welcome-scene') endWelcome();
  });
  window.addEventListener('hashchange', route);
  route();
  startWelcome();
})();
