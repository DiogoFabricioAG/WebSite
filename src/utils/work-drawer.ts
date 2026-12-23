import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export function setupDrawer(stage: HTMLElement) {
  const media = matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 580px)');
  gsap.registerPlugin(ScrollTrigger);
  function setup(progress?: number, navigateToHash = false) {
    if (!media.matches || !stage) return;
    const events = new AbortController();
    const grid = stage.querySelector<HTMLElement>('.projects-grid');
    const layout = stage.querySelector<HTMLElement>('.work-layout');
    const heading = stage.querySelector<HTMLElement>('.work-heading');
    const caption = stage.querySelector<HTMLElement>('.work-index-caption');
    const cards = [...stage.querySelectorAll<HTMLElement>('.project-card')];
    if (!grid || !layout || !heading || !caption || !cards.length) return;
    stage.classList.add('work-stage-active');
    const stacked = matchMedia('(max-width: 800px)').matches;
    if (stacked) layout.style.setProperty('--work-heading-space', `${heading.offsetHeight + 24}px`);
    gsap.set(heading, { width: heading.offsetWidth });
    const headingExit = layout.getBoundingClientRect().top - heading.getBoundingClientRect().bottom - 12;
    const initialGridTop = grid.getBoundingClientRect().top - stage.getBoundingClientRect().top;
    layout.classList.add('work-layout-measure');
    const panels = cards.map(card => card.querySelector<HTMLElement>('.record-reveal')!);
    const heights = panels.map(panel => panel.offsetHeight);
    const headers = cards.map(card => card.querySelector<HTMLElement>('.record-tab')!);
    const headerHeights = headers.map(header => header.offsetHeight);
    const headerHeight = headerHeights.reduce((sum, height) => sum + height, 0);
    const gap = parseFloat(getComputedStyle(grid).rowGap) || 0;
    const gridTop = grid.getBoundingClientRect().top - stage.getBoundingClientRect().top;
    const viewport = stage.clientHeight - gridTop;
    const indexHeight = headerHeight + gap * (cards.length - 1);
    const initialOffset = Math.max(0, (viewport - indexHeight) / 2);
    const startingOffset = Math.max(0, (stage.clientHeight - initialGridTop - indexHeight) / 2);
    layout.classList.remove('work-layout-measure');
    gsap.set(panels, { height: 0, overflow: 'hidden' });
    gsap.set(grid, { y: startingOffset });
    let previousY = initialOffset;
    let precedingHeight = 0;
    const bottomLimit = viewport - (headerHeights[1] ?? headerHeights[0]) - gap - 24;
    const destinations: number[] = [];
    const timeline = gsap.timeline({ onUpdate: updateCards, scrollTrigger: { trigger: stage, start: () => `top ${document.querySelector<HTMLElement>('.site-header')?.offsetHeight ?? 0}px`, end: () => `+=${heights.reduce((a, b) => a + b, 0) + innerHeight}`, pin: true, scrub: .35, invalidateOnRefresh: false } });
    function updateCards() {
      const time = timeline.time();
      let active = -1;
      cards.forEach((_, index) => { if (time > timeline.labels[`record-${index}`]) active = index; });
      const top = stage.getBoundingClientRect().top + gridTop;
      cards.forEach((card, index) => {
        const hidden = active !== -1 && index !== active;
        card.classList.toggle('record-away', hidden);
        card.classList.toggle('record-away-up', hidden && index < active);
        card.classList.toggle('record-away-down', hidden && index > active);
        card.inert = hidden;
        const header = headers[index];
        if (index !== active) { if (active === -1) header.style.transform = ''; return; }
        const transform = getComputedStyle(card).transform;
        const cardTop = card.getBoundingClientRect().top - (transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42);
        const distance = Math.max(0, Math.min(top - cardTop, card.offsetHeight - header.offsetHeight));
        header.style.transform = `translateY(${distance}px)`;
      });
    }
    timeline.to(heading, { y: headingExit, duration: 200, ease: 'power2.inOut' });
    timeline.fromTo(caption, { y: 8, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 150, ease: 'power2.out' });
    timeline.to(layout, stacked ? { '--work-heading-space': '0px', duration: 240, ease: 'power2.inOut' } : { '--work-left': '0%', '--work-gap': '0px', duration: 240, ease: 'power2.inOut' }, '<');
    timeline.to(grid, { y: initialOffset, duration: 240, ease: 'power2.inOut' }, '<');
    timeline.to({}, { duration: 120 });
    timeline.fromTo(grid, { '--drawer': 1 }, { '--drawer': 0, duration: 180, ease: 'power2.inOut' });
    panels.forEach((panel, index) => {
      timeline.addLabel(`record-${index}`);
      timeline.fromTo(headers[index], { '--lift': 0 }, {
        '--lift': 1, duration: 72, repeat: 1, yoyo: true, ease: 'sine.inOut',
      });
      let currentBottom = previousY + precedingHeight + headerHeights[index];
      const handoff = Math.max(0, currentBottom - bottomLimit);
      if (handoff > 0) {
        previousY -= handoff;
        currentBottom -= handoff;
        timeline.to(grid, { y: previousY, duration: handoff, ease: 'none' });
      }
      const freeSpace = Math.min(heights[index], Math.max(0, bottomLimit - currentBottom));
      const headerTop = previousY + precedingHeight;
      const visibleAmount = Math.min(heights[index], freeSpace + Math.max(0, headerTop));
      destinations.push(timeline.duration() + visibleAmount);
      const target = previousY - (heights[index] - freeSpace);
      if (freeSpace > 0) timeline.to(panel, { height: freeSpace, duration: freeSpace, ease: 'none' });
      const remaining = heights[index] - freeSpace;
      if (remaining > 0) {
        timeline.to(panel, { height: heights[index], duration: remaining, ease: 'none' });
        timeline.to(grid, { y: target, duration: remaining, ease: 'none' }, '<');
      }
      previousY = target;
      precedingHeight += headerHeights[index] + heights[index] + gap;
      timeline.to({}, { duration: 140 });
    });
    let cleared = false;
    function restore() {
      if (cleared) return;
      cleared = true;
      events.abort();
      timeline.scrollTrigger?.kill(); timeline.kill();
      gsap.set([...panels, ...headers, grid, heading, caption, layout], { clearProps: 'all' });
      cards.forEach(card => { card.classList.remove('record-away', 'record-away-up', 'record-away-down'); card.inert = false; });
      headers.forEach(header => { header.style.transform = ''; });
      stage.classList.remove('work-stage-active');
      ScrollTrigger.refresh();
    }
    function scrollToRecord(index: number, behavior: ScrollBehavior) {
      const trigger = timeline.scrollTrigger;
      if (index < 0 || !trigger || cleared) return false;
      const progress = destinations[index] / timeline.duration();
      window.scrollTo({ top: trigger.start + progress * (trigger.end - trigger.start), behavior });
      return true;
    }
    document.addEventListener('click', event => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href*="#"]');
      if (!link || link.origin !== location.origin || link.pathname !== location.pathname) return;
      const index = cards.findIndex(card => `#${card.id}` === link.hash);
      if (index < 0 || !timeline.scrollTrigger || cleared) return;
      event.preventDefault();
      history.pushState(null, '', link.hash);
      scrollToRecord(index, 'smooth');
    }, { signal: events.signal });
    window.addEventListener('hashchange', () => {
      const index = cards.findIndex(card => `#${card.id}` === location.hash);
      if (index >= 0) requestAnimationFrame(() => scrollToRecord(index, 'smooth'));
    }, { signal: events.signal });
    stage.addEventListener('focusin', event => { const target = event.target as Element; if (target.matches(':focus-visible') && target.closest('.record-reveal')) restore(); }, { signal: events.signal });
    ScrollTrigger.refresh();
    const trigger = timeline.scrollTrigger;
    if (trigger) {
      const index = navigateToHash ? cards.findIndex(card => `#${card.id}` === location.hash) : -1;
      const targetProgress = index >= 0 ? destinations[index] / timeline.duration() : progress;
      if (targetProgress !== undefined) window.scrollTo({ top: trigger.start + targetProgress * (trigger.end - trigger.start), behavior: 'instant' });
    }
    return { restore, timeline };
  }
  let instance = setup(undefined, true);
  let width = window.innerWidth;
  let height = window.innerHeight;
  let resizeTimer: number | undefined;
  function rebuild() {
    const trigger = instance?.timeline.scrollTrigger;
    const progress = trigger?.isActive ? trigger.progress : undefined;
    instance?.restore();
    instance = setup(progress);
  }
  window.addEventListener('resize', () => {
    if (window.innerWidth === width && Math.abs(window.innerHeight - height) < 80) return;
    width = window.innerWidth; height = window.innerHeight;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(rebuild, 180);
  });
  media.addEventListener('change', rebuild);
}
