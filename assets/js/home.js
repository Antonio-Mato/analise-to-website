/* The main page: the services tree, the "how we work" line, and the service links that
   preselect a subject in the contact form. */
(() => {
  const { root, $, $$, clamp, reduceMotion, trackScroll } = window.Site;

  /* Services: the tree of arrows. Lines and arrowheads are drawn together, to the real
     positions of the labels and cards, so a head can never sit off its line. Each card
     arrives as its own arrow lands. The line out of a stage then grows as the page
     scrolls, and the next stage starts as it lands. Phones use the plain arrows in
     home.css. */
  const flow = $('[data-flow]');
  const stages = $$('.phase', flow);
  const closing = $('.flow__end', flow);
  const wide = matchMedia('(min-width: 700px)');
  const landings = new Map();
  const exits = new Map();
  const growing = new Set();
  const WEIGHT = 3, CORNER = 18, ARROW = 9, CLEARANCE = 4.5, SPLIT = .66, SPEED = 900, SETTLE = .25, TIP = .7;
  let unit = 1; // sizes grow with the text on very wide screens

  const shape = (parent, name, attributes) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    parent.append(element);
    return element;
  };
  // Returns when the line lands, in seconds. A line can't take less than .24s to draw.
  const line = (svg, d, length, start) => {
    const time = Math.max(length / SPEED, .24);
    const path = shape(svg, 'path', { d, pathLength: 1 });
    path.style.setProperty('--start', `${start}s`);
    path.style.setProperty('--time', `${time}s`);
    return start + time;
  };
  // Both arms open from the tip, which is the exact end of the line.
  const arrowhead = (svg, x, y, start) => line(svg, `M${x} ${y}l${-ARROW * unit} ${-ARROW * unit}M${x} ${y}l${ARROW * unit} ${-ARROW * unit}`, 0, start);

  const trees = stages.map(stage => shape(stage, 'svg', { class: 'tree', 'aria-hidden': 'true', focusable: 'false' }));
  let scale = 0;
  const drawTree = () => {
    if (!wide.matches) return;
    scale = devicePixelRatio;
    unit = parseFloat(getComputedStyle(root).fontSize) / 16;
    const corner = CORNER * unit, clearance = CLEARANCE * unit;
    const weight = Math.round(WEIGHT * unit * scale);
    // Whole screen pixels keep the lines as crisp as a border at any display scale.
    const snap = value => (Math.round(value * scale - weight / 2) + weight / 2) / scale;
    const { paddingTop, rowGap } = getComputedStyle(flow);
    flow.style.setProperty('--tree-weight', `${weight / scale}px`);

    let landed = 0; // when the line into a stage lands, once it's that stage's turn
    stages.forEach((stage, index) => {
      const svg = trees[index];
      svg.replaceChildren();
      const box = stage.getBoundingClientRect();
      const label = $('.phase__head', stage);
      const row = $('.phase__cards', stage);
      const middle = snap(box.width / 2);
      const split = snap(row.offsetTop - (row.offsetTop - label.offsetHeight) * SPLIT);

      if (index === 0) {
        const top = snap(-parseFloat(paddingTop));
        shape(svg, 'circle', { cx: middle, cy: top, r: 6 * unit });
        landed = line(svg, `M${middle} ${top}V${-clearance}`, -top, 0);
        arrowhead(svg, middle, -clearance, landed);
      }
      label.style.setProperty('--pill', `${landed}s`);
      const begin = landed + SETTLE;

      // The trunk starts behind the label. It stops at a card in its way, so the line ends
      // at that arrow's tip, and carries on from behind the card's bottom edge.
      const stem = label.offsetHeight - 2;
      let from = stem;
      let start = begin;
      let settled = begin;

      $$('.svc', stage).forEach(card => {
        const rect = card.getBoundingClientRect();
        const centre = snap(rect.left - box.left + rect.width / 2);
        const offset = Math.abs(centre - middle);
        const onTrunk = offset < corner;
        const x = onTrunk ? middle : centre;
        const top = snap(row.offsetTop + card.offsetTop);
        const tip = top - clearance;
        let arrival;
        if (onTrunk) {
          arrival = line(svg, `M${x} ${from}V${tip}`, tip - from, start);
          from = top + card.offsetHeight - 2;
          start = arrival + (from - tip) / SPEED;
        } else {
          const side = Math.sign(x - middle);
          const arm = `M${middle} ${stem}V${split}H${x - side * corner}A${corner} ${corner} 0 0 ${side > 0 ? 1 : 0} ${x} ${split + corner}V${tip}`;
          arrival = line(svg, arm, offset + tip - stem - corner * .43, begin);
        }
        settled = Math.max(settled, arrowhead(svg, x, tip, arrival));
        card.style.setProperty('--d', `${arrival}s`);
      });

      // The rest of the trunk follows the scroll, so it takes the shortest time to catch up.
      const exit = Math.max(from, split);
      const end = snap(box.height + parseFloat(rowGap)) - clearance;
      const out = shape(svg, 'g', { class: 'tree__out' });
      landed = line(out, `M${middle} ${exit}V${end}`, 0, 0);
      arrowhead(out, middle, end, landed);
      landings.set(stage, settled);
      exits.set(stage, [exit, end]);
    });
  };
  const sizes = new ResizeObserver(drawTree);
  stages.forEach(stage => sizes.observe(stage));

  // A line's tip stays at the same height on the screen, and never goes back up.
  const grow = () => {
    if (!wide.matches || !exits.size) return;
    growing.forEach(stage => {
      const [from, to] = exits.get(stage);
      const reach = clamp((innerHeight * TIP - stage.getBoundingClientRect().top - from) / (to - from), 0, 1);
      if (reach <= (parseFloat(stage.style.getPropertyValue('--reach')) || 0)) return;
      stage.style.setProperty('--reach', reach.toFixed(4));
      if (reach < 1) return;
      growing.delete(stage);
      stage.classList.add('is-through');
      if (stage === stages.at(-1)) closing.classList.add('is-visible');
    });
  };

  if (root.classList.contains('reveal-ready')) {
    let free = 0; // when the arrows already on their way will have landed
    const arrive = new IntersectionObserver((entries, self) => {
      entries.filter(entry => entry.isIntersecting).forEach(({ target }) => {
        self.unobserve(target);
        const now = performance.now();
        const wait = Math.max(0, free - now);
        const drawing = (landings.get(target) || 0) * 1000;
        free = now + wait + drawing;
        setTimeout(() => {
          target.classList.add('is-drawn');
          if (wide.matches) $$('.svc', target).forEach(card => card.classList.add('is-visible')); // on phones each card follows its own arrow
        }, wait);
        setTimeout(() => {
          growing.add(target);
          request();
        }, wait + drawing);
      });
    }, { rootMargin: '0px 0px -30% 0px' });
    stages.forEach(stage => arrive.observe(stage));
  }

  /* "How we work": the line fills as the steps scroll past. It runs from the first
     circle's centre to the last one's, however long the text is. */
  const steps = $('[data-steps]');
  const items = $$('.step', steps);
  const firstCircle = $('.step__num', items[0]);
  const request = trackScroll(() => {
    if (scale && devicePixelRatio !== scale) drawTree(); // the window moved to a screen with another display scale
    grow();
    const centre = firstCircle.offsetTop + firstCircle.offsetHeight / 2;
    const length = items.at(-1).offsetTop;
    steps.style.setProperty('--line', `${length}px`);
    if (reduceMotion.matches) {
      steps.style.setProperty('--progress', '1');
      items.forEach(item => item.classList.add('is-active'));
      return;
    }
    const line = innerHeight * .6;
    const rect = steps.getBoundingClientRect();
    steps.style.setProperty('--progress', clamp((line - rect.top - centre) / length, 0, 1).toFixed(4));
    items.forEach(item => item.classList.toggle('is-active', item.getBoundingClientRect().top + centre <= line));
  });
  reduceMotion.addEventListener('change', request);

  /* The HR picture and the team photo load only as they come near the screen, and appear once
     they have, so neither is ever revealed half-way through loading. */
  $$('.hr__art img, .team__photo img').forEach(image => {
    if (image.complete) return;
    const holder = image.closest('.hr__art, .team');
    const loaded = () => holder.classList.remove('is-loading');
    holder.classList.add('is-loading');
    image.addEventListener('load', loaded, { once: true });
    image.addEventListener('error', loaded, { once: true });
  });

  /* The team photo stands under a √ like the logo's. Tick and bar are one drawing in real
     pixels, redrawn whenever the figure changes size, so they always meet exactly and the bar
     ends at the photo's right edge. The tick keeps the logo's proportions, in a box 100 high
     whose height home.css sets. */
  const team = $('.team');
  if (team) {
    const sign = $('.team__root', team);
    const [tick, bar] = $$('path', sign);
    const draw = () => {
      const { width, height } = sign.getBoundingClientRect();
      if (!width || !height) return;
      const unit = height / 100;
      const stroke = parseFloat(getComputedStyle(sign).strokeWidth) || 0;
      const at = (x, y) => `${(x * unit).toFixed(2)} ${(y * unit).toFixed(2)}`;
      sign.setAttribute('viewBox', `0 0 ${width.toFixed(2)} ${height.toFixed(2)}`);
      tick.setAttribute('d', `M${at(4, 55)} ${at(15, 86)} ${at(37, 9)}`);
      bar.setAttribute('d', `M${at(37, 9)}H${(width - stroke / 2).toFixed(2)}`);
    };
    draw();
    if ('ResizeObserver' in window) new ResizeObserver(draw).observe(team);
    else addEventListener('resize', draw);
  }

  /* Service links preselect the matching subject in the contact form */
  const subject = $('#f-subject');
  $$('[data-service]').forEach(link => {
    link.addEventListener('click', () => {
      const option = [...subject.options].find(item => item.text === link.dataset.service);
      if (option) subject.value = option.value;
    });
  });
})();
