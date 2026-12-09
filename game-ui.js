(() => {
  'use strict';

  const library = document.querySelector('#library');
  if (!library) return;
  const navItems = [
    ['home', 'HOME', 'LOBBY', '?'],
    ['tenders', 'TENDER LIBRARY', 'PUBLIC / TECH A�EB�EC', '?'],
    ['dna', 'CHARACTER ARCHIVE', 'PRIVATE / DNA', '?'],
    ['images', 'IMAGE LIBRARY', 'PRIVATE / ASSETS', '?'],
    ['world', 'WORLD ARCHIVE', 'PRIVATE / LORE', '��'],
    ['organization', 'ORGANIZATIONS', 'PRIVATE / TEAMS', '?'],
    ['groups', 'CHARACTER GROUPS', 'PRIVATE / PARTY', '?'],
    ['relations', 'RELATIONSHIPS', 'PRIVATE / LINKS', '?'],
    ['memory', 'CREATIVE MEMORY', 'PRIVATE / NOTES', '?'],
    ['link', 'AI LINK', 'EXPORT / IMPORT', '?'],
    ['backup', 'BACKUP VAULT', 'LOCAL / JSON', '?']
  ];
  let initialized = false;
  try {
    const directTender = /^\/tender\//.test(location.pathname);
    if (!directTender && !sessionStorage.getItem('aina-terminal-boot-seen')) {
      document.body.classList.add('boot-sequence');
      sessionStorage.setItem('aina-terminal-boot-seen', '1');
    }
  } catch {}

  function setup() {
    if (initialized) return;
    initialized = true;
    const top = library.querySelector('.top');
    const catalog = library.querySelector('.catalog');
    const hero = library.querySelector('.hero');
    if (!top || !catalog || !hero) return;
    const heading = hero.querySelector('.hero-copy h2');
    const summary = hero.querySelector('.hero-copy>p:not(.eyebrow)');
    const eyebrow = hero.querySelector('.hero-copy .eyebrow');
    if (heading) heading.innerHTML = '�n��̋N�_���A<em>��������B</em>';
    if (summary) summary.textContent = '�e���_�[�A�L�����N�^�[�A�摜�A���상�����B�l��AI�̋�������ɕK�v�Ȏ������A�ЂƂ̃^�[�~�i���ցB';
    if (eyebrow) eyebrow.textContent = 'EGANIS COMMAND LOBBY / CREATIVE WORKSPACE';

    const nav = document.createElement('nav');
    nav.className = 'terminal-sidebar';
    nav.setAttribute('aria-label', 'AINA TERMINAL pages');
    nav.innerHTML = `<div class="sidebar-brand"><span class="sigil">A</span><div class="sidebar-brand-copy"><b>TERMINAL</b><small>EGANIS / NODE 01</small></div><button id="sidebar-toggle" class="sidebar-collapse" type="button" aria-label="�T�C�h���j���[��܂肽����" aria-pressed="false">?</button></div>
      <div class="sidebar-label">COMMAND MENU</div>
      ${navItems.map(([id, title, sub, icon]) => `<button type="button" class="side-command" data-command="${id}" ${id === 'home' ? 'aria-current="page"' : ''}><span class="side-icon" aria-hidden="true">${icon}</span><span class="side-copy"><b>${title}</b><small>${sub}</small></span><span class="side-arrow" aria-hidden="true">?</span></button>`).join('')}
      <a class="side-discord" href="https://discord.gg/Bzdb4DJvk" target="_blank" rel="noopener"><span aria-hidden="true">?</span><span>DISCORD<small>COMMUNITY LINK</small></span>?</a>`;
    top.insertAdjacentElement('afterend', nav);
    const wipe = document.createElement('div');
    wipe.className = 'transition-wipe';
    wipe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(wipe);

    const commands = document.createElement('section');
    commands.id = 'home-commands';
    commands.className = 'home-commands';
    commands.setAttribute('aria-label', 'Creative workspace commands');
    commands.innerHTML = `<div class="command-section-head"><div><p class="eyebrow">00 / COMMAND LOBBY</p><h2>������A<em>��������B</em></h2></div><span class="section-code">EGANIS // TERMINAL</span></div>
      <div class="command-grid">
        <button class="command-tile command-feature" type="button" data-command="tenders"><span class="command-index">01 / PUBLIC</span><span class="command-glyph">?</span><b>�e���_�[���C�u����</b><small>���J���̐���e���_�[��T���E�R�s�[����</small><span class="command-meta"><strong id="lobby-tender-count">?</strong> TENDERS <i>OPEN ��</i></span></button>
        <button class="command-tile" type="button" data-command="dna"><span class="command-index">02 / PRIVATE</span><span class="command-glyph">?</span><b>�L�����N�^�[�}��</b><small>�����̃L�����N�^�[�ݒ�ƎQ�Ǝ���</small><span class="command-meta">CHARACTER DNA <i>OPEN ��</i></span></button>
        <button class="command-tile" type="button" data-command="images"><span class="command-index">03 / PRIVATE</span><span class="command-glyph">?</span><b>�摜���C�u����</b><small>�摜���{�𐮗�����AI�փh���b�O</small><span class="command-meta">IMAGE ARCHIVE <i>OPEN ��</i></span></button>
        <button class="command-tile" type="button" data-command="world"><span class="command-index">04 / PRIVATE</span><span class="command-glyph">��</span><b>���E�σA�[�J�C�u</b><small>����E�ݒ�E���쎑�����܂Ƃ߂�</small><span class="command-meta">WORLD ARCHIVE <i>OPEN ��</i></span></button>
        <button class="command-tile" type="button" data-command="memory"><span class="command-index">05 / PRIVATE</span><span class="command-glyph">?</span><b>�N���G�C�e�B�u������</b><small>�m�肵���ݒ�␧�샋�[����ۑ�</small><span class="command-meta">CREATIVE MEMORY <i>OPEN ��</i></span></button>
        <button class="command-tile command-accent" type="button" data-command="link"><span class="command-index">06 / EXPORT</span><span class="command-glyph">?</span><b>AI LINK</b><small>�I�񂾎�����AI�����p�b�P�[�W�ɂ���</small><span class="command-meta">COPY / IMPORT <i>OPEN ��</i></span></button>
      </div>
      <div class="lobby-foot"><span><i class="status-dot"></i>PUBLIC TENDER LIBRARY</span><span>�l�f�[�^�͂��̃u���E�U�̒��ɕۑ�����܂�</span><button type="button" data-command="backup">BACKUP VAULT ?</button></div>`;
    hero.insertAdjacentElement('afterend', commands);
    library.dataset.view = /^\/tender\//.test(location.pathname) ? 'tenders' : 'home';
    nav.querySelectorAll('.side-command').forEach(button => {
      if (button.dataset.command === library.dataset.view) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    nav.querySelector('#sidebar-toggle')?.addEventListener('click', event => {
      const compact = document.body.classList.toggle('sidebar-compact');
      event.currentTarget.setAttribute('aria-pressed', String(compact));
      event.currentTarget.setAttribute('aria-label', compact ? '�T�C�h���j���[��W�J' : '�T�C�h���j���[��܂肽����');
      event.currentTarget.textContent = compact ? '?' : '?';
      window.AinaTerminalSound?.('tap');
    });
    document.body.classList.add('game-ui-ready');
    updateCount();
  }

  function updateCount() {
    const count = document.querySelector('#count');
    const target = document.querySelector('#lobby-tender-count');
    if (count && target) target.textContent = count.textContent;
  }

  function view(viewName, syncHistory = true) {
    setup();
    if (viewName === 'home' || viewName === 'tenders') {
      if (syncHistory && !/^\/tender\//.test(location.pathname) && location.hash !== `#${viewName}`) history.pushState(null, '', `#${viewName}`);
      library.dataset.view = viewName;
      document.querySelector('#workspace')?.open && document.querySelector('#workspace').close();
      document.querySelectorAll('[data-command]').forEach(button => {
        const active = button.dataset.command === viewName;
        if (button.classList.contains('side-command')) {
          active ? button.setAttribute('aria-current', 'page') : button.removeAttribute('aria-current');
        }
      });
      const page = viewName === 'home' ? library.querySelector('.hero') : library.querySelector('.catalog');
      page?.classList.remove('screen-enter');
      void page?.offsetWidth;
      page?.classList.add('screen-enter');
      const wipe = document.querySelector('.transition-wipe');
      wipe?.classList.remove('run');
      void wipe?.offsetWidth;
      wipe?.classList.add('run');
      window.AinaTerminalSound?.(viewName === 'home' ? 'back' : 'transition');
      return;
    }
    if (syncHistory && navItems.some(([id]) => id === viewName) && !/^\/tender\//.test(location.pathname) && location.hash !== `#${viewName}`) history.pushState(null, '', `#${viewName}`);
    window.AinaTerminalSound?.('select');
    if (window.AinaWorkspaceOpen) window.AinaWorkspaceOpen(viewName);
    else {
      document.querySelector('#open-workspace')?.click();
      window.setTimeout(() => document.querySelector(`[data-workspace-tab="${viewName}"]`)?.click(), 0);
    }
  }

  window.AinaTerminalNavigate = view;
  document.addEventListener('click', event => {
    const command = event.target.closest('[data-command]');
    if (command) {
      event.preventDefault();
      view(command.dataset.command);
    }
    if (event.target.closest('#enter')) {
      try { sessionStorage.setItem('aina-terminal-boot-seen', '1'); } catch {}
      document.body.classList.remove('boot-sequence');
      window.setTimeout(setup, 0);
    }
    if (event.target.closest('#new-signal')) window.setTimeout(() => view('tenders'), 0);
    if (event.target.closest('.wordmark')) {
      event.preventDefault();
      view('home');
      window.scrollTo({top: 0, behavior: 'smooth'});
    }
  });
  document.querySelector('#query')?.addEventListener('input', () => window.setTimeout(updateCount, 0));
  document.addEventListener('visibilitychange', () => document.body.classList.toggle('tab-hidden', document.hidden));
  window.addEventListener('popstate', () => {
    if (/^\/tender\//.test(location.pathname)) { library.dataset.view = 'tenders'; return; }
    const route = location.hash.replace(/^#\/?/, '');
    view(navItems.some(([id]) => id === route) ? route : 'home', false);
  });
  const initialRoute = location.hash.replace(/^#\/?/, '');
  if (library.hidden && navItems.some(([id]) => id === initialRoute)) document.querySelector('#enter')?.click();
  if (!library.hidden) setup();
  if (!library.hidden && location.hash) window.setTimeout(() => view(location.hash.replace(/^#\/?/, ''), false), 0);
})();

