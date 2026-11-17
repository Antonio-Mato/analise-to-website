/* Analyse To — root reveal. No dependencies or network requests.
   Artwork: resolution-independent vector paths traced from the original logo
   (same 404×108 coordinates as assets/img/logo.svg), one group per piece.
   Website exit: with dock="<selector>" the finished logo flies into that element
   (the header logo) instead of fading. Events: intro-start, intro-dock,
   intro-docked (destination should now show its own logo), intro-complete
   (detail: { skipped, docked }). Optional skip-label / skip-aria-label, and
   speed (a multiplier for the whole sequence, e.g. speed="1.7"). */
(() => {
  if (customElements.get('logo-intro')) return;
  // HD vector artwork traced from the original logo, one group per animated piece.
  const taglineClip = "<clipPath id=\"tagline-band\"><rect x=\"30\" y=\"91.03\" width=\"340\" height=\"5.08\"/></clipPath>";
  const art = {
    "root": "<path fill=\"#00939d\" fill-rule=\"evenodd\" d=\"M109.43 11.08L109.92 11.04L289.85 11.04L289.85 18.4L114.56 18.4L113.25 20.37L112.76 21.75L112.25 22.66L111.75 24.02L111.2 24.92L110.8 26.08L110.21 27.08L109.75 28.37L109.25 29.16L108.75 30.56L108.25 31.42L107.78 32.75L107.21 33.75L106.75 35.05L106.16 36.08L105.75 37.26L105.15 38.25L104.75 39.43L104.22 40.25L103.77 41.58L103.25 42.44L102.75 43.84L102.25 44.69L101.75 46.07L101.18 47.08L100.75 48.34L100.17 49.25L99.71 50.58L99.25 51.26L98.8 52.58L98.28 53.42L97.75 54.85L97.25 55.7L96.77 57.08L96.2 58.08L95.75 59.37L95.19 60.25L94.75 61.57L94.25 62.31L93.75 63.73L93.25 64.51L92.82 65.75L92.25 66.78L91.75 68.18L91.21 69.08L90.75 70.42L90.23 71.25L89.68 72.75L89.31 73.25L89.03 73.75L88.75 74.08L88.42 74.29L87.42 74.74L86.25 74.92L82.75 74.92L82.08 74.81L81.42 74.5L80.92 74.02L80.47 73.25L67.78 44.75L67.67 44.42L67.62 43.92L67.68 42.92L67.79 42.42L68 42.08L68.21 41.92L68.42 41.82L68.75 41.77L75.25 41.79L75.75 41.91L76.18 42.25L76.75 43.09L77.25 44.54L77.78 45.42L78.2 46.75L78.75 47.67L79.23 49.08L79.75 49.94L80.18 51.25L80.75 52.33L81.25 53.8L81.78 54.75L82.25 56.14L82.79 57.08L83.25 58.49L83.75 59.25L84.24 60.75L84.75 61.46L85.25 62.58L85.42 62.7L85.58 62.71L85.75 62.6L85.92 62.3L86.25 61.26L86.71 60.42L87.12 59.25L87.61 58.42L88.1 57.08L88.65 56.08L89.15 54.75L89.69 53.75L90.16 52.42L90.68 51.42L91.19 50.08L91.65 49.25L92.14 47.92L92.75 46.78L93.19 45.58L93.75 44.58L94.15 43.42L94.61 42.58L95.11 41.25L95.71 40.08L96.19 38.75L96.73 37.75L97.21 36.42L97.7 35.58L98.18 34.25L98.7 33.42L99.08 32.26L99.64 31.25L100.12 29.92L100.72 28.75L101.21 27.42L101.67 26.58L102.15 25.25L102.62 24.42L103.13 23.08L103.75 21.92L104.1 20.92L104.72 19.75L105.08 18.73L105.67 17.58L106.15 16.25L106.74 15.08L107.11 14.08L108.11 12.25L108.92 11.37L109.08 11.23Z\"/>",
    "monogram": "<path fill=\"#000\" fill-rule=\"evenodd\" d=\"M40.7 15.92L45.42 15.86L45.92 16.02L46.17 16.25L46.25 16.42L46.25 16.75L45.89 17.92L45.25 19.03L44.75 20.42L44.2 21.42L43.75 22.75L43.08 23.93L42.64 25.42L42.7 25.58L42.9 25.75L43.25 25.87L43.75 25.93L45.08 25.89L46.25 25.92L46.58 26L46.98 26.25L47.12 26.42L47.22 26.75L47.18 29.42L47.23 30.25L47.15 30.58L46.9 30.92L46.42 31.29L45.58 31.68L44.75 31.97L44.08 32.05L40.75 32.02L40.25 32.11L39.75 32.32L39.42 32.57L39.17 32.92L38.75 33.88L38.25 34.7L37.75 35.97L37.08 36.63L36.58 36.96L35.58 37.21L34.75 37.3L32.08 37.29L31.42 37.19L31.08 36.97L30.87 36.58L30.87 35.92L31.08 35.08L31.73 33.92L32.22 32.58L32.74 31.58L33.14 30.42L33.69 29.42L34.1 28.25L34.59 27.42L35.15 25.92L35.7 24.92L36.08 23.84L36.73 22.58L37.15 21.42L37.66 20.42L38.24 18.92L38.75 18.01L39.02 17.42L39.25 17.08L40.08 16.16L40.42 15.98Z\"/><path fill=\"#000\" fill-rule=\"evenodd\" d=\"M49.38 15.92L49.75 15.87L54.25 15.88L54.75 15.93L55.25 16.05L55.58 16.2L55.75 16.34L56.08 16.84L56.65 17.42L57.42 18.48L57.92 18.78L58.42 18.88L58.58 18.84L58.75 18.72L59.15 18.08L59.64 17.58L60.18 16.92L60.91 16.25L61.25 16.04L61.58 15.94L62.08 15.9L64.42 15.89L65.25 15.93L65.75 16.11L66.01 16.42L66.3 17.08L66.8 17.92L67.25 19.22L67.78 20.08L68.25 21.47L68.75 22.27L69.19 23.58L69.75 24.5L70.23 25.92L70.78 26.92L71.25 28.27L71.82 29.25L72.25 30.56L72.78 31.42L73.23 32.75L73.75 33.54L74.16 34.75L74.66 35.42L74.69 35.92L74.5 36.42L74.25 36.64L73.58 36.92L72.58 37.21L71.92 37.29L69.75 37.31L68.92 37.26L68.28 37.08L67.8 36.75L67.42 36.24L66.67 34.75L65.28 31.58L62.58 25.71L62.19 25.08L61.92 24.92L61.75 24.9L61.42 24.96L61.25 25.08L60.75 25.64L60.25 26.07L59.75 26.86L59.34 27.25L58.85 27.92L58.58 28.09L58.25 28.18L57.42 28.19L56.92 28.03L56.42 27.66L55.75 26.74L55.25 26.28L54.92 26.03L54.75 25.99L54.58 26.05L54.39 26.42L54.23 27.58L54.26 34.42L54.32 35.42L54.2 35.92L54.05 36.25L53.75 36.66L53.42 36.86L52.58 37.13L51.75 37.27L49.42 37.3L48.75 37.16L48.32 36.92L48.17 36.75L48 36.42L47.86 35.42L47.83 31.75L48.07 30.92L48.14 30.42L48.15 26.92L48.1 26.25L47.83 25.25L47.87 24.42L47.86 18.58L48.04 17.58L48.5 16.58L48.75 16.25L48.92 16.12Z\"/>",
    "alpha-one": "<path fill=\"#00939d\" fill-rule=\"evenodd\" d=\"M48.09 40.42L49.42 40.32L50.58 40.39L54.37 41.08L55.01 41.25L55.97 41.75L57.37 42.25L58.07 42.75L59.07 43.25L59.67 43.75L60.58 44.37L61.08 44.89L61.59 45.25L62.12 45.92L62.68 46.42L63.13 47.08L63.75 47.8L64.26 48.75L64.8 49.42L65.25 50.6L65.72 51.42L65.92 52.01L66.25 53.43L66.58 54.45L66.73 55.08L66.89 56.92L66.92 73.2L66.84 73.58L66.63 73.92L65.58 74.51L64.92 74.77L64.25 74.9L61.75 74.93L60.58 74.88L60.08 74.7L59.75 74.42L59.42 73.99L59.08 73.38L58.92 73.2L58.75 73.11L58.42 73.08L57.42 73.36L56.58 73.91L55.42 74.29L54.25 74.82L53.25 75.06L50.75 75.49L49.42 75.61L47.92 75.58L45.58 75.3L44.42 75.08L42.25 74.35L40.58 73.58L38.75 72.41L37.68 71.58L36.56 70.58L35.42 69.34L34.61 68.25L33.49 66.42L32.68 64.58L32.25 63.36L31.99 62.42L31.81 61.42L31.65 60.08L31.57 58.92L31.57 57.75L31.66 56.58L31.86 55.08L32.17 53.58L33.14 50.92L33.75 49.91L34.08 49.18L34.58 48.54L35.25 47.48L35.8 46.92L36.28 46.25L36.75 45.88L37.25 45.27L37.92 44.78L38.41 44.25L39.08 43.84L39.92 43.2L40.85 42.75L41.53 42.25L42.97 41.75L43.93 41.25L44.56 41.08ZM48.06 48.08L49.08 48.06L49.92 48.1L50.92 48.24L51.73 48.42L52.58 48.71L53.25 49.01L54 49.42L54.92 50.01L56.25 51.14L57.08 52.08L57.75 53.05L58.15 53.75L58.58 54.69L58.83 55.42L59.06 56.42L59.21 57.42L59.26 58.25L59.21 59.25L59.06 60.25L58.73 61.75L57.75 63.73L57.25 64.24L56.91 64.75L56.34 65.25L55.91 65.75L55.13 66.25L54.58 66.74L53.3 67.25L52.58 67.63L51.75 67.87L50.75 67.99L49.58 68.05L47.42 67.91L46.42 67.68L45.58 67.25L44.26 66.75L43.75 66.27L42.92 65.75L42.08 64.96L41.66 64.42L41.08 63.83L40.75 63.21L40.23 62.58L39.75 61.16L39.41 60.42L39.22 59.75L39.11 58.75L39.08 57.58L39.14 56.42L39.27 55.58L40.23 53.08L40.75 52.38L41.35 51.42L41.92 50.92L42.42 50.33L44.08 49.2L46.25 48.3L46.92 48.18Z\"/>",
    "alpha-two": "<path fill=\"#00939d\" fill-rule=\"evenodd\" d=\"M131.07 25.08L132.08 25.11L132.57 25.25L132.71 25.42L132.75 25.58L132.62 25.92L132.36 26.25L131.92 27.03L131.25 27.78L130.65 28.58L130.14 29.08L129.66 29.75L129.25 30.1L128.75 30.82L128.25 31.27L127.92 31.79L127.3 32.42L126.92 32.97L126.08 33.73L125.75 33.94L125.25 34.11L124.25 34.29L123.42 34.34L121.42 34.33L120.75 34.17L120.38 33.92L120.22 33.58L120.24 33.25L120.68 32.25L121.25 31.26L121.72 30.58L122.11 29.75L122.75 28.79L123.17 27.92L123.75 27.11L124.16 26.42L124.75 25.88L125.25 25.31L125.58 25.16L126.08 25.11Z\"/><path fill=\"#00939d\" fill-rule=\"evenodd\" d=\"M120.54 40.42L121.75 40.33L122.92 40.37L126.86 41.08L127.49 41.25L128.42 41.74L129.82 42.25L130.42 42.69L131.53 43.25L132.08 43.75L132.75 44.13L133.35 44.75L133.83 45.08L134.39 45.75L134.81 46.08L135.28 46.75L135.75 47.17L136.17 47.92L136.63 48.42L136.91 48.92L137.25 49.71L137.75 50.39L138.25 51.91L138.58 52.6L138.8 53.25L139.05 54.75L139.25 56.92L139.3 73.08L139.26 73.42L139.13 73.75L138.92 74.01L138.58 74.26L137.58 74.72L136.75 74.9L133.75 74.94L133.08 74.87L132.58 74.73L132.25 74.5L131.95 74.08L131.58 73.31L131.42 73.14L131.08 73.06L130.25 73.19L128.95 73.92L128.02 74.25L126.58 74.86L125.58 75.09L123.42 75.46L121.75 75.62L120.58 75.6L119.25 75.47L117.08 75.12L116.25 74.89L114.25 74.16L112.58 73.32L111.08 72.33L109.75 71.26L108.42 69.95L107.3 68.58L106.61 67.58L106.13 66.75L105.33 65.08L104.68 63.25L104.12 60.75L103.99 59.58L103.95 58.42L104.05 56.42L104.35 54.75L105.08 52.17L106.11 49.92L106.75 48.97L107.14 48.25L107.62 47.75L108.08 47.03L108.93 46.08L109.94 45.08L110.58 44.58L110.92 44.24L111.75 43.72L112.27 43.25L113.25 42.75L114.08 42.21L115.42 41.75L116.42 41.24L117.08 41.07ZM120.49 48.08L121.42 48.05L122.42 48.1L123.42 48.25L124.16 48.42L125.58 48.93L126.75 49.59L127.47 50.08L128.25 50.73L128.95 51.42L130.11 52.92L130.98 54.58L131.29 55.42L131.58 56.43L131.76 57.92L131.75 59.08L131.67 59.92L131.48 60.75L130.82 62.58L130.65 62.92L129.58 64.51L128.55 65.58L126.75 66.88L125.76 67.25L124.92 67.68L124.42 67.82L123.25 67.98L122.08 68.05L120.92 68.02L119.75 67.9L118.92 67.71L118.04 67.25L117.25 66.98L116.78 66.75L116.08 66.2L115.25 65.7L114.89 65.25L114.25 64.75L113.82 64.08L113.31 63.58L112.65 62.25L112.25 61.59L111.97 60.58L111.71 58.92L111.63 58.08L111.64 57.25L111.81 55.92L111.98 54.92L112.16 54.25L112.75 53.2L113.2 52.25L113.66 51.75L114.25 50.98L115.08 50.21L115.78 49.75L116.38 49.25L117.58 48.78L118.58 48.32Z\"/>",
    "lambda": "<path fill=\"#000\" fill-rule=\"evenodd\" d=\"M157.21 29.25L160.42 29.25L162.42 29.46L166.25 30.23L166.58 30.36L167.26 30.75L168.58 31.24L169.25 31.75L170.08 32.17L171.46 33.25L172.08 33.94L172.61 34.42L173.39 35.58L173.81 36.08L174.24 37.08L174.75 37.91L175.25 39.7L175.68 40.92L175.83 41.58L176.44 45.92L176.55 47.92L176.57 73.08L176.44 73.58L176.17 73.92L175.58 74.35L174.92 74.66L174.25 74.85L173.58 74.91L169.58 74.92L168.75 74.73L168.42 74.52L168.2 74.25L167.99 73.75L167.91 73.25L167.91 57.58L167.82 55.92L167.58 54.81L167.08 53.49L166.31 52.25L165.75 51.54L164.92 50.75L163.75 49.97L162.75 49.53L161.58 49.25L160.42 49.16L158.92 49.18L158.08 49.29L157.42 49.5L156.25 50.09L155.42 50.93L155.17 51.25L154.97 51.75L154.5 53.42L154.31 54.42L154.25 55.58L154.27 72.92L154.22 73.42L154.09 73.75L153.92 73.97L153.58 74.22L152.58 74.7L152.08 74.84L151.25 74.92L147.75 74.93L147.08 74.87L146.62 74.75L146.32 74.58L146.08 74.34L145.87 73.92L145.74 73.08L145.75 56.58L145.85 53.75L146.02 52.25L146.29 51.08L147.11 48.75L147.75 47.75L148.08 47.08L149.42 45.47L150.92 44.19L151.75 43.74L152.42 43.24L153.8 42.75L154.58 42.37L155.25 42.17L156.25 42.02L158.25 41.87L159.58 41.85L160.92 41.9L163.58 42.18L164.37 42.42L165.09 42.75L166.42 43.06L167.25 43.11L167.4 42.92L167.37 42.25L166.87 41.08L166.18 39.92L165.28 38.92L164.6 38.42L163.45 37.75L162.5 37.42L161.25 37.11L159.25 36.85L157.92 36.78L156.08 36.88L153.75 37.17L152.43 37.42L151.58 37.81L150.19 38.25L149.08 38.89L148.25 39.24L147.58 39.68L147.25 39.73L146.92 39.69L146.58 39.55L146.28 39.25L146.11 38.92L145.97 38.42L145.47 34.58L145.51 34.08L145.65 33.42L145.9 32.58L146.08 32.24L146.42 31.99L146.99 31.75L147.82 31.25L149.48 30.75L150.62 30.25L154.92 29.46Z\"/>",
    "upsilon": "<path fill=\"#000\" fill-rule=\"evenodd\" d=\"M181.9 41.92L182.75 41.87L189.05 41.91L189.04 57.25L189.08 58.92L189.25 60.42L189.75 61.82L190.03 62.92L190.25 63.44L190.75 64.08L191.22 64.92L191.62 65.25L192.08 65.83L192.75 66.28L193.25 66.77L195.66 67.75L196.58 67.89L197.75 67.94L198.75 67.91L199.75 67.75L202.04 66.75L203.58 65.58L204.08 64.99L204.54 64.58L205.68 62.92L205.84 62.58L206.49 60.58L206.66 59.42L206.65 44.75L206.83 43.58L207.24 42.42L207.42 42.23L207.75 42.05L208.25 41.91L208.75 41.86L215.32 41.89L215.32 56.75L215.2 59.25L214.9 61.92L214.73 62.75L214.25 63.95L213.75 65.63L213.27 66.42L212.75 67.58L212.25 68.17L211.81 68.92L211.29 69.42L210.92 69.93L210.36 70.42L209.92 70.92L209.25 71.38L208.75 71.88L208.08 72.25L207.42 72.78L206.25 73.31L205.42 73.84L204.12 74.25L202.92 74.74L202.25 74.93L199.42 75.45L198.08 75.61L197.08 75.64L195.92 75.58L193.58 75.29L192.25 75.05L190.75 74.58L189.42 74.09L188.08 73.45L186.58 72.5L185.42 71.58L184.42 70.58L183.58 69.58L182.75 68.33L182.32 67.58L181.7 66.25L181.05 64.25L180.83 63.42L180.63 62.08L180.37 59.58L180.3 58.42L180.29 44.75L180.46 43.75L180.98 42.42L181.32 42.08Z\"/>",
    "sigma": "<path fill=\"#000\" fill-rule=\"evenodd\" d=\"M233.82 41.25L234.92 41.16L236.58 41.11L254.42 41.1L255.08 41.16L255.58 41.32L255.79 41.58L255.89 41.92L255.97 42.75L255.98 46.42L255.92 46.96L255.75 47.46L255.58 47.68L255.42 47.79L254.42 48.17L253.42 48.38L252.58 48.37L252.42 48.47L252.31 48.75L252.4 49.42L252.85 50.25L253.25 51.61L253.63 52.42L253.78 52.92L254.19 55.75L254.32 57.58L254.27 59.58L253.84 62.75L253.67 63.42L253.25 64.26L252.78 65.75L252.31 66.42L251.76 67.58L251.25 68.16L250.81 68.92L250.3 69.42L249.92 69.95L249.41 70.42L248.97 70.92L248.32 71.42L247.92 71.83L247.22 72.25L246.58 72.81L245.42 73.38L244.75 73.84L243.42 74.31L242.46 74.75L241.75 74.95L239.42 75.36L237.75 75.58L235.92 75.64L234.25 75.54L231.75 75.23L230.42 74.95L228.42 74.27L226.58 73.39L225.25 72.57L223.81 71.42L222.58 70.18L221.59 68.92L220.67 67.42L219.88 65.75L219.42 64.47L218.98 62.92L218.71 61.25L218.62 59.42L218.67 57.25L218.89 55.25L219.13 54.08L219.65 52.75L220.05 51.42L220.58 50.52L221.19 49.25L221.62 48.75L222.12 47.92L223.39 46.42L224.43 45.42L225.58 44.58L226.08 44.15L226.88 43.75L227.58 43.25L228.83 42.75L229.76 42.25L230.28 42.08ZM234.46 48.58L235.08 48.47L235.92 48.42L237.08 48.47L238.25 48.62L239.58 49.03L241.25 49.82L241.86 50.25L242.62 50.92L243.1 51.42L243.62 52.08L244.08 52.8L244.41 53.42L244.77 54.25L245.11 55.25L245.36 56.25L245.53 57.25L245.59 58.08L245.61 59.42L245.45 60.75L244.74 63.42L243.58 65.34L242.58 66.37L241.92 66.91L241.25 67.25L240.58 67.71L240.25 67.83L238.42 68.18L236.58 68.28L234.75 68.12L233.58 67.91L233.04 67.75L232.08 67.17L231.25 66.77L230.75 66.26L230.08 65.77L229.74 65.25L229.22 64.75L228.8 63.92L228.26 63.08L228.07 62.58L227.4 59.58L227.32 58.75L227.3 57.92L227.46 56.58L227.98 54.25L228.25 53.42L228.7 52.75L229.25 51.74L230.42 50.41L232.25 49.23Z\"/>",
    "epsilon": "<path fill=\"#000\" fill-rule=\"evenodd\" d=\"M284.89 25.08L285.75 25.08L286.42 25.22L286.64 25.42L286.68 25.58L286.58 25.87L285.92 26.99L285.42 27.54L284.61 28.58L284.12 29.08L283.75 29.63L283.25 30.08L282.75 30.79L282.25 31.23L281.92 31.75L281.26 32.42L280.92 32.93L280.01 33.75L279.58 34L279.08 34.14L278.25 34.29L277.42 34.34L275.75 34.35L275.25 34.31L274.75 34.18L274.35 33.92L274.2 33.58L274.2 33.25L274.53 32.42L275.25 31.19L275.69 30.58L276.25 29.42L276.75 28.76L277.15 27.92L277.75 27.09L278.13 26.42L278.75 25.85L279.25 25.27L279.58 25.14L279.92 25.1Z\"/><path fill=\"#000\" fill-rule=\"evenodd\" d=\"M276.39 41.08L278.92 41.13L280.34 41.25L280.92 41.38L282.03 41.75L283.53 42.08L284.03 42.25L284.88 42.75L285.92 43.19L287.58 44.36L288.08 44.92L288.75 45.5L289.23 46.25L289.3 46.42L289.28 46.75L288.88 47.75L288.3 48.42L287.78 49.25L287.21 49.92L286.71 50.75L285.75 51.66L285.42 51.81L285.08 51.84L284.75 51.8L284.16 51.58L282.25 50.02L281.58 49.6L280.92 49.27L279.42 48.72L277.92 48.45L276.08 48.38L275.08 48.52L272.82 49.25L272.49 49.42L272.06 49.75L271.25 50.24L270.81 50.75L270.23 51.25L269.84 51.92L269.41 52.42L269.08 52.92L268.94 53.25L268.89 53.58L268.94 53.92L269.15 54.25L269.42 54.43L269.75 54.49L270.58 54.41L279.42 54.42L280.25 54.37L280.75 54.47L281.08 54.66L281.42 54.95L281.63 55.25L281.73 55.58L281.73 60.42L281.57 60.75L281.08 61.11L279.92 61.69L279.25 61.88L278.25 61.93L270.75 61.93L269.75 61.86L269.42 61.91L269.08 62.12L268.93 62.42L268.92 62.92L269.08 63.77L269.25 64.08L269.75 64.69L270.29 65.58L271.75 66.8L273.58 67.79L274.58 68L276.42 68.2L277.58 68.22L278.75 68.15L280.42 67.94L281.23 67.75L281.64 67.58L282.21 67.25L283.58 66.71L284.13 66.25L284.92 65.84L285.42 65.4L286.25 64.82L286.75 64.67L287.25 64.74L287.58 64.92L287.8 65.25L288.24 66.92L288.75 67.91L289.24 69.58L289.58 70.17L289.66 70.42L289.57 70.75L288.75 71.79L288.09 72.25L287.58 72.75L286.42 73.3L285.75 73.77L285.42 73.93L284.25 74.27L283.08 74.75L281.92 75.03L278.42 75.48L275.92 75.57L273.08 75.34L271.58 75.13L270.42 74.82L268.75 74.26L267.25 73.55L265.63 72.58L264.42 71.63L263.5 70.75L262.46 69.58L261.67 68.42L260.68 66.58L260.03 64.92L259.68 63.58L259.25 61L259.15 59.92L259.13 58.58L259.21 57.08L259.34 56.08L259.99 53.08L260.19 52.42L260.63 51.58L261.13 50.25L261.61 49.58L262.23 48.42L262.75 47.85L263.12 47.25L263.66 46.75L264.17 46.08L264.61 45.75L265.08 45.22L265.78 44.75L266.25 44.25L267.18 43.75L267.92 43.22L269.06 42.75L269.95 42.25L273.58 41.26L274.75 41.14Z\"/>",
    "tau": "<path fill=\"#000\" fill-rule=\"evenodd\" d=\"M309.49 41.92L309.92 41.85L310.58 41.83L329.25 41.84L329.92 41.87L330.42 41.96L330.58 42.04L330.8 42.25L330.93 42.75L330.95 46.42L330.84 47.08L330.58 47.59L330.25 47.8L329.75 48L328.42 48.33L324.08 48.35L323.63 48.42L323.42 48.56L323.22 48.92L323.1 49.42L323.03 50.08L323.02 65.08L323.07 66.25L323.15 66.75L323.42 67.43L323.87 67.92L324.42 68.26L325.25 68.45L325.75 68.44L328.75 67.8L330.25 67.23L330.61 67.25L330.92 67.49L331.08 67.92L331.15 68.58L331.1 73.28L328.92 74.74L328.42 74.95L327.42 75.18L325.75 75.46L324.75 75.55L322.92 75.52L321.58 75.37L320.58 75.19L319.92 74.97L318.75 74.46L317.92 73.93L317.42 73.53L316.81 72.92L316.42 72.43L315.98 71.75L315.42 70.59L315.08 69.58L314.82 68.42L314.68 67.08L314.59 64.42L314.6 50.75L314.49 49.58L314.39 49.25L314.21 48.92L313.92 48.66L313.58 48.51L313.08 48.4L312.42 48.35L309.58 48.35L308.92 48.13L308.5 47.75L308.34 47.42L308.24 46.75L308.22 44.75L308.27 44.25L308.4 43.75L308.91 42.42L309.17 42.08Z\"/>",
    "omicron": "<path fill=\"#000\" fill-rule=\"evenodd\" d=\"M350.22 41.08L352.42 41.12L354 41.25L354.74 41.42L355.75 41.75L357.75 42.22L358.73 42.75L359.92 43.23L360.63 43.75L361.58 44.27L362.08 44.76L362.75 45.18L363.25 45.79L363.75 46.17L364.25 46.87L364.75 47.34L365.16 48.08L365.75 48.85L365.95 49.25L366.25 50.06L366.75 50.92L366.88 51.25L367.25 52.83L367.68 54.08L367.81 54.75L367.93 56.58L367.93 59.42L367.87 60.58L367.75 61.61L366.75 64.97L366.25 65.84L365.81 66.92L365.25 67.69L364.73 68.58L364.24 69.08L363.79 69.75L363.2 70.25L362.75 70.82L362.14 71.25L361.58 71.81L360.87 72.25L359.96 72.92L359.22 73.25L358.42 73.8L357.11 74.25L355.92 74.76L354.58 75.08L352.42 75.39L350.92 75.53L349.25 75.55L346.92 75.37L345.08 75.12L344.25 74.92L342.25 74.26L340.42 73.43L339.07 72.58L337.76 71.58L336.68 70.58L335.57 69.25L334.55 67.75L333.79 66.25L333.39 65.25L332.9 63.75L332.62 62.42L332.29 60.08L332.25 58.08L332.41 56.25L332.98 53.42L333.23 52.58L333.69 51.58L334.08 50.48L334.69 49.58L335.25 48.55L335.75 47.98L336.23 47.25L336.75 46.79L337.25 46.13L337.76 45.75L338.18 45.25L338.92 44.76L339.44 44.25L340.42 43.75L341.25 43.17L342.35 42.75L343.26 42.25L347.17 41.25L348.42 41.14ZM348.6 48.42L350.58 48.4L352.08 48.6L352.75 48.78L353.58 49.09L355.08 49.87L356.25 50.8L356.85 51.42L357.25 51.92L358.14 53.42L358.56 54.42L358.77 55.08L359.1 56.92L359.21 58.92L359.03 60.92L358.8 62.25L358.6 62.92L357.75 64.69L357.25 65.24L356.75 65.91L356.3 66.25L355.75 66.81L354.92 67.23L354.25 67.67L353.58 67.9L352.42 68.1L351.25 68.2L349.92 68.21L348.92 68.12L347.08 67.81L346.58 67.6L345.92 67.17L345.25 66.9L345.03 66.75L344.58 66.29L344.07 65.92L343.25 65.05L342.75 64.23L342.25 63.68L342.06 63.25L341.75 62.22L341.42 61.52L341.25 61.01L341.1 60.08L341.01 58.75L341.02 57.42L341.1 56.25L341.33 55.08L341.75 54.11L342.08 53.08L342.25 52.71L342.85 51.92L343.25 51.22L343.82 50.75L344.24 50.25L344.42 50.12L345.79 49.25L347.75 48.61Z\"/>",
    "tagline": "<g fill=\"none\" stroke=\"#000\" stroke-width=\".74\"><g clip-path=\"url(#tagline-band)\"><path d=\"M36.16 96.6L38.17 90.7L40.32 96.6M50.77 96.6V91.37H53.53M56.72 90.6V96.6M66.62 91.37H70.5M68.56 91.37V96.6M73.68 90.6V96.6M77.5 90.6V96.6M80.97 90.6L77.5 94.42M78.68 93.13L81.07 96.65M86.93 91.37H84.18V95.77H86.95M84.18 93.48H86.78M131.38 96.6V91.37H132.84A1.275 1.275 0 0 1 132.84 93.92H131.38M144.35 91.37H148.23M146.29 91.37V96.6M154.16 91.37H151.41V95.77H154.18M151.41 93.48H154.01M157.06 90.6L161.12 96.6M160.95 90.6L156.82 96.6M164.26 96.6V91.03L167.61 96.11V90.6M171.42 90.6V96.6M175.23 90.6V96.6M178.7 90.6L175.23 94.42M176.41 93.13L178.8 96.65M184.7 91.37H181.95V95.77H184.72M181.95 93.48H184.55M219.97 90.6L222 93.98L223.97 90.6M222 93.98V96.6M227.25 96.6V90.6M227.69 91.03L229.5 96.11L231.23 91.03M231.71 90.6V96.6M237.16 93.4H235.52V91.37H237.16A1.015 1.015 0 0 1 237.16 93.4H237.18A1.185 1.185 0 0 1 237.18 95.77H235.52V93.4M248.65 90.6L250.69 93.98L252.65 90.6M250.69 93.98V96.6M255.37 96.6L257.38 90.7L259.53 96.6M265.52 91.37H262.77V95.77H265.54M262.77 93.48H265.37M268.3 90.6L270.34 93.98L272.3 90.6M270.34 93.98V96.6M275 91.37H278.88M276.95 91.37V96.6M282.06 90.6V96.6M285.85 90.6V96.6M289.32 90.6L285.85 94.42M287.03 93.13L289.42 96.65M295.31 91.37H292.56V95.77H295.33M292.56 93.48H295.16M308.56 90.6L310.6 93.98L312.56 90.6M310.6 93.98V96.6M315.83 96.6V91.37H319.11V96.6M322.9 90.6V96.6M326.2 90.6V96.6M322.9 93.47H326.2M329.99 96.6V91.37H331.46A1.275 1.275 0 0 1 331.46 93.92H329.99M339.13 91.37H336.38V95.77H339.15M336.38 93.48H338.98M349.16 90.6V96.6M355.74 91.37H352.99V95.77H355.76M352.99 93.48H355.59\"/><path stroke-linejoin=\"bevel\" d=\"M63.93 91.37H60.39L62.45 93.47L60.12 95.77H63.95M93.63 91.37H90.09L92.15 93.47L89.82 95.77H93.65M191.4 91.37H187.86L189.92 93.47L187.58 95.77H191.42M217.21 91.37H213.67L215.73 93.47L213.4 95.77H217.23M302.01 91.37H298.47L300.53 93.47L298.2 95.77H302.03M345.86 91.37H342.32L344.38 93.47L342.04 95.77H345.88M362.45 91.37H358.91L360.97 93.47L358.64 95.77H362.47\"/></g><path d=\"M43.39 93.58a1.88 2.21 0 1 0 3.76 0a1.88 2.21 0 1 0 -3.76 0ZM115.91 93.51a2.3 2.19 0 1 0 4.6 0a2.3 2.19 0 1 0 -4.6 0ZM123.98 93.58a1.88 2.21 0 1 0 3.76 0a1.88 2.21 0 1 0 -3.76 0ZM137.58 93.58a1.88 2.21 0 1 0 3.76 0a1.88 2.21 0 1 0 -3.76 0ZM241.83 93.58a1.88 2.21 0 1 0 3.76 0a1.88 2.21 0 1 0 -3.76 0ZM118.2 90.84V96.35\"/><path fill=\"#000\" stroke=\"none\" d=\"M104.12 93.73a.51 .51 0 1 0 1.02 0a.51 .51 0 1 0 -1.02 0ZM201.84 93.73a.51 .51 0 1 0 1.02 0a.51 .51 0 1 0 -1.02 0Z\"/></g>"
  };
  const duration = 2700;
  const dockDuration = 1100;
  const styles = `
    :host { display:block; --intro-background:#fff; --intro-logo-width:540px; }
    :host(:not([inline])) { position:fixed; inset:0; z-index:10000; }
    :host([hidden]) { display:none !important; }
    .surface { position:relative; display:grid; place-items:center; width:100%; height:100%; min-height:240px; background:var(--intro-background); }
    :host(:not([inline])) .surface { min-height:100dvh; }
    .logo { width:min(var(--intro-logo-width),86%); display:block; overflow:visible; }
    .piece { opacity:0; }
    #trace { stroke-dasharray:1; stroke-dashoffset:1; }
    #finished { opacity:0; }
    .logo { transform-origin:0 0; }
    button { position:absolute; bottom:28px; right:32px; border:0; background:transparent; padding:12px; color:#587072; font:12px/1.5 Commissioner,"Segoe UI",Arial,sans-serif; cursor:pointer; }
    button:hover { color:#00939d; }
    button:focus-visible { outline:2px solid #00939d; outline-offset:3px; }
    :host([hold]) button { display:none; }`;
  class LogoIntro extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._animations = [];
      this._generation = 0;
      this._escape = e => { if (e.key === 'Escape') this.finish(); };
    }
    connectedCallback() {
      // intro-guard.js decides before first paint whether the intro plays at all.
      if (!document.documentElement.classList.contains('intro-pending')) {
        this.remove();
        return;
      }
      this.render();
      this._reduce = matchMedia('(prefers-reduced-motion: reduce)');
      this._motionChange = () => { if (this._reduce.matches) this.finish(); };
      this._reduce.addEventListener('change', this._motionChange);
      document.addEventListener('keydown', this._escape);
      this.shadowRoot.querySelector('button').addEventListener('click', () => this.finish());
      const seen = this.hasAttribute('once') && this.wasSeen();
      this.play({ immediate: seen || this._reduce.matches });
    }
    disconnectedCallback() {
      this._generation++;
      this._animations.forEach(a => a.cancel());
      this._reduce?.removeEventListener('change', this._motionChange);
      document.removeEventListener('keydown', this._escape);
    }
    wasSeen() { try { return sessionStorage.getItem('analyse-to-intro') === '1'; } catch { return false; } }
    remember() { if (this.hasAttribute('once')) { try { sessionStorage.setItem('analyse-to-intro', '1'); } catch {} } }
    render() {
      // [piece, delay ms, duration ms]: the original reveal timing.
      const pieces = [
        ['alpha-one', 520, 650],
        ['alpha-two', 690, 650],
        ['lambda', 1020, 620],
        ['upsilon', 1130, 620],
        ['sigma', 1240, 620],
        ['epsilon', 1350, 620],
        ['tau', 1460, 620],
        ['omicron', 1570, 620],
        ['monogram', 1580, 600],
        ['tagline', 1880, 650]
      ];
      // An adopted stylesheet applies at once and, unlike an inline style tag, passes a strict content security policy.
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(styles);
      this.shadowRoot.adoptedStyleSheets = [sheet];
      this.shadowRoot.innerHTML = `
      <div class="surface">
        <svg class="logo" viewBox="0 0 404 108" role="img" aria-labelledby="logo-title">
          <title id="logo-title">ΑΜ — ανάλυσέ το. Λογιστικές · Φοροτεχνικές · Συμβουλευτικές υπηρεσίες</title>
          <defs>
            ${taglineClip}
            ${Object.entries(art).map(([id, paths]) => `<g id="art-${id}">${paths}</g>`).join('')}
            <mask id="root-ink" maskUnits="userSpaceOnUse" x="0" y="0" width="404" height="108"><path id="trace" d="M72 41L86 69L112 14.5H292" pathLength="1" fill="none" stroke="white" stroke-width="19" stroke-linejoin="round" stroke-linecap="round"/></mask>
          </defs>
          <g id="construction">
            <g mask="url(#root-ink)"><use href="#art-root"/></g>
            ${pieces.map(([id, delay, ms]) => `<g class="piece" data-delay="${delay}" data-duration="${ms}" id="${id}"><use href="#art-${id}"/></g>`).join('')}
          </g>
          <g id="finished">${Object.keys(art).map(id => `<use href="#art-${id}"/>`).join('')}</g>
        </svg>
        <button type="button"></button>
      </div>`;
      const button = this.shadowRoot.querySelector('button');
      button.textContent = this.getAttribute('skip-label') || 'Skip intro';
      button.setAttribute('aria-label', this.getAttribute('skip-aria-label') || 'Skip logo animation');
    }
    async play({ speed = this.getAttribute('speed') || 1, immediate = false } = {}) {
      const run = ++this._generation;
      this._active = true;
      this._animations.forEach(a => a.cancel());
      this._animations = [];
      this.hidden = false;
      this.style.opacity = '1';
      const root = this.shadowRoot;
      root.querySelector('#construction').style.opacity = '1';
      root.querySelector('#finished').style.opacity = '0';
      const reduced = this._reduce?.matches || immediate;
      const animate = (element, frames, options) => {
        const a = element.animate(frames, { fill:'both', ...options });
        a.playbackRate = Math.max(.1, Number(speed) || 1);
        this._animations.push(a);
        return a;
      };
      if (reduced) { this.finish(); return; }
      this.dispatchEvent(new CustomEvent('intro-start', { bubbles:true, composed:true }));
      animate(root.querySelector('#trace'), [{strokeDashoffset:'1'}, {strokeDashoffset:'0'}], {delay:120,duration:1270,easing:'cubic-bezier(.45,0,.18,1)'});
      root.querySelectorAll('.piece').forEach(el => {
        const shift = el.id === 'tagline' ? 3 : el.id === 'monogram' ? 2 : 7;
        animate(el, [{opacity:0,transform:`translateY(${shift}px)`}, {opacity:1,transform:'translateY(0px)'}], {delay:+el.dataset.delay,duration:+el.dataset.duration,easing:'cubic-bezier(.16,1,.3,1)'});
      });
      // Each piece is its own vector glyph, so the completed construction is
      // already the finished logo and stays in place through the hold.
      const clock = animate(root.querySelector('.surface'), [{outlineOffset:'0px'},{outlineOffset:'0px'}], {duration});
      try { await clock.finished; } catch { return; }
      if (run !== this._generation) return;
      this.remember();
      let docked = false;
      if (!this.hasAttribute('hold')) {
        const target = this.dockTarget();
        docked = !!target && await this.dock(target, animate, run);
        if (run !== this._generation) return;
        if (!docked) {
          const fade = animate(this, [{opacity:1},{opacity:0}], {duration:380,easing:'ease-out'});
          try { await fade.finished; } catch { return; }
          if (run !== this._generation) return;
        }
        this.hidden = true;
      }
      this._active = false;
      this.dispatchEvent(new CustomEvent('intro-complete', {bubbles:true,composed:true,detail:{skipped:false,docked}}));
    }
    dockTarget() {
      const selector = this.getAttribute('dock');
      if (!selector) return null;
      try { return document.querySelector(selector); } catch { return null; }
    }
    // Exit used with dock="<selector>": the finished logo glides on a gentle arc
    // into the rendered destination (e.g. the header logo) while the backdrop
    // clears. The page shows its identical artwork on `intro-docked`, then this
    // layer fades out over it. Resolves false if it cannot dock, so the caller
    // falls back to the original fade.
    async dock(target, animate, run) {
      // On a slow connection, hold the finished logo until the destination image can take over.
      if (target instanceof HTMLImageElement && !target.complete) {
        await Promise.race([target.decode().catch(() => {}), new Promise(resolve => setTimeout(resolve, 1500))]);
        if (run !== this._generation) return false;
      }
      this.dispatchEvent(new CustomEvent('intro-dock', {bubbles:true,composed:true}));
      const root = this.shadowRoot;
      const logo = root.querySelector('.logo');
      const surface = root.querySelector('.surface');
      const from = logo.getBoundingClientRect();
      const place = rect => ({ x: rect.left - from.left, y: rect.top - from.top, s: rect.width / from.width });
      const rect = target.getBoundingClientRect();
      if (!from.width || !rect.width) return false;
      const end = place(rect);
      const frames = p => CSS.supports('translate', '1px 1px')
        ? { translate: `${p.x}px 0px`, transform: `translateY(${p.y}px) scale(${p.s})` }
        : { transform: `translate(${p.x}px,${p.y}px) scale(${p.s})` };
      const start = frames({ x: 0, y: 0, s: 1 });
      animate(root.querySelector('button'), [{opacity:1,visibility:'visible'},{opacity:0,visibility:'hidden'}], {duration:240,easing:'ease-out'});
      animate(surface, [{backgroundColor:getComputedStyle(surface).backgroundColor},{backgroundColor:'transparent'}], {delay:dockDuration*.18,duration:dockDuration*.62,easing:'cubic-bezier(.4,0,.2,1)'});
      // Horizontal and vertical travel use different easings, so the logo lifts
      // before it glides sideways instead of sliding along a straight line.
      const flight = 'translate' in start
        ? [animate(logo, [{translate:start.translate},{translate:frames(end).translate}], {duration:dockDuration,easing:'cubic-bezier(.65,0,.25,1)'}),
           animate(logo, [{transform:start.transform},{transform:frames(end).transform}], {duration:dockDuration,easing:'cubic-bezier(.45,0,.15,1)'})]
        : [animate(logo, [start, frames(end)], {duration:dockDuration,easing:'cubic-bezier(.6,0,.2,1)'})];
      try { await Promise.all(flight.map(a => a.finished)); } catch { return false; }
      if (run !== this._generation) return false;
      // Settle onto the final rect if the page moved during the flight (e.g. late web fonts).
      const settled = place(target.getBoundingClientRect());
      if (Math.abs(settled.x - end.x) > .5 || Math.abs(settled.y - end.y) > .5 || Math.abs(settled.s - end.s) > .002) {
        const settle = animate(logo, [frames(end), frames(settled)], {duration:160,easing:'ease-out'});
        try { await settle.finished; } catch { return false; }
        if (run !== this._generation) return false;
      }
      this.dispatchEvent(new CustomEvent('intro-docked', {bubbles:true,composed:true}));
      const handoff = animate(logo, [{opacity:1},{opacity:0}], {duration:180,easing:'linear'});
      try { await handoff.finished; } catch { return false; }
      return run === this._generation;
    }
    finish() {
      if (!this._active) return;
      this._active = false;
      this._generation++;
      this._animations.forEach(a => a.cancel());
      this._animations = [];
      this.shadowRoot.querySelector('#construction').style.opacity = '0';
      this.shadowRoot.querySelector('#finished').style.opacity = '1';
      this.remember();
      if (!this.hasAttribute('hold')) this.hidden = true;
      this.dispatchEvent(new CustomEvent('intro-complete', {bubbles:true,composed:true,detail:{skipped:true,docked:false}}));
    }
    pause() { this._animations.forEach(a => a.pause()); }
    seek(ms) { this._animations.forEach(a => { a.pause(); a.currentTime = ms; }); }
  }
  customElements.define('logo-intro', LogoIntro);
})();

