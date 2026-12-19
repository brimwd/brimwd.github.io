/**
 * Featured Work Showcases — Card Stack Implementation (jQuery)
 *
 * Autoplay mode (no link hovered):
 *   - Each card slowly enlarges from center (1.0 -> 1.07 over 4s), then quickly
 *     expands (1.38) while fading out and is REMOVED from the stack.
 *   - Once the full stack has finished, the next project's cards enter together
 *     (small zoom + fade-in) and the new top card starts expanding normally.
 *
 * Hover mode (user hovering/focusing a link):
 *   - Any used cards are restored to the bottom of the stack so the hovered set
 *     rotates continuously.
 *   - Switching to a different link quickly zooms/fades out all remaining cards
 *     of the current set in overlapping succession, then brings in the new set
 *     with the same small zoom + fade-in.
 */
(function ($) {
  'use strict';

  var CONFIG = {
    growDurationMs: 1900,       // Top card slow center expansion duration
    growScale: 1.1,            // Gentle peak scale before pop-out exit
    growEasing: 'cubic-bezier(0.45, 0.05, 0.55, 0.95)', // Smooth ease-in-out (no jump on start)
    exitDurationMs: 560,        // Single-card pop-out duration
    exitScale: 1.38,            // Pop-out scale on exit
    exitEasing: 'cubic-bezier(0.32, 0, 0.67, 0)',
    cascadeExitMs: 360,         // Per-card duration when flying out a set on hover change
    cascadeStaggerMs: 80,       // Overlap stagger between cards flying out
    cardsEnterDelayMs: 500,     // Delay after title appears before new cards start fading in behind it
    titleIntroInMs: 320,        // Text-only set title fade/zoom in
    titleIntroHoldMs: 1050,     // How long the set title stays readable
    titleIntroOutMs: 640,       // Slower exit so title scaling is clearly perceptible
    titleIntroExitScale: 1.32,  // Larger exit scale as the title zooms out
    stackEnterMs: 900,          // Slower zoom + fade-in duration for incoming set (hover switches)
    stackEnterScale: 0.2,       // Starting scale for incoming set
    stackIntroStartOpacity: 0,  // Starting opacity of new set while title intro is visible
    stackIntroMidOpacity: 0.4,  // Held opacity of new set while title intro is visible
    stackIntroMidScaleProgress: 0.82, // Fraction of scale completed when title begins exiting (never freezes)
    stackIntroBlurStartPx: 10,  // Starting blur on incoming cards behind title
    stackIntroBlurMidPx: 4,     // Held subtle blur while title is visible
    stackEnterEasing: 'cubic-bezier(0.42, 0, 0.58, 1)',
    stackIntroEnterEasing: 'cubic-bezier(0.42, 0, 0.58, 1)',    // Smooth ease-in-out while title is visible
    stackIntroFinishEasing: 'cubic-bezier(0.42, 0, 0.72, 0.5)',  // Continuous acceleration into full clarity & motion
    pillSwitchDelayMs: 150,     // Brief hold at 100% fill before switching to expand the next pill
    pillResumeDelayMs: 3000,    // Resume delay after user stops hovering a progress pill

    // Viewport "active band" as fractions of window height (0 = top, 1 = bottom).
    // Ordered largest minWidth first.
    activeBandBreakpoints: [
      { minWidth: 1200, top: 0.15, bottom: 0.85 }, // Wide desktop: middle 70%
      { minWidth: 900,  top: 0.14, bottom: 0.86 }, // Desktop:      middle 72%
      { minWidth: 600,  top: 0.12, bottom: 0.88 }, // Tablet:       middle 76%
      { minWidth: 0,    top: 0.08, bottom: 0.92 }  // Mobile:       middle 84%
    ]
  };

  var prefersReducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Shared global pause state controlled by the play/pause button on any showcase
  var globalPaused = false;
  var allInstances = [];

  function setGlobalPaused(nextPaused) {
    globalPaused = !!nextPaused;
    $.each(allInstances, function (_, inst) {
      inst.syncGlobalPause();
    });
  }

  var PROJECT_MEDIA = {
    'de-lms': [
      { src: 'images/design-externship/externship-curriculum.webp', alt: 'Three-column desktop learning workspace' },
      { src: 'images/design-externship/externship-home.webp', alt: 'Welcome & onboarding experience' },
      { src: 'images/design-externship/externship-share.webp', alt: 'Inline sharing for zero-ad-spend reach' },
      { src: 'images/design-externship/externship-auth.webp', alt: 'Single-form sign-in & account migration' }
    ],
    'de-app': [
      { src: 'images/design-externship/app-store/2732x2048bb%201.webp', alt: 'App Store showcase on iPad' },
      { src: 'images/design-externship/app-store/2732x2048bb%202.webp', alt: 'Split-pane reading & summaries' },
      { src: 'images/design-externship/app-store/2732x2048bb%203.webp', alt: 'Multi-language learning support' },
      { src: 'images/design-externship/app-store/2732x2048bb%204.webp', alt: 'Light & dark appearance parity' }
    ],
    'de-games': [
      { src: 'images/design-externship/externship-concept.webp', alt: 'Early workspace & practice concept' },
      { src: 'images/design-externship/externship-notes.webp', alt: 'Companion learning notes & feedback' },
      { src: 'images/design-externship/externship-support.webp', alt: 'Shared reader shell & theme tokens' }
    ],
    'wc-onboarding': [
      { src: 'images/woven/Screenshot%202023-07-19%20at%2011.02.22.png', alt: 'Physical service touchpoint aboard an e-Palette' },
      { src: 'images/woven/Screen%20Shot%202023-07-03%20at%2018.57.09.png', alt: 'Digital & physical onboarding exploration' },
      { src: 'images/woven/Screenshot%202023-09-13%20at%2013.22.56.png', alt: 'Data-category transparency concepts' }
    ],
    'wc-portal': [
      { src: 'images/woven/connected-my-products.webp', alt: 'My Products & incoming deliveries' },
      { src: 'images/woven/connected-family-sharing.webp', alt: 'Family & guest access permissions' },
      { src: 'images/woven/connected-product-registration.webp', alt: 'Unified IoT & prototype registration' }
    ],
    'wc-systems': [
      { src: 'images/woven/connected-ui-components.webp', alt: 'Shared UI component library' },
      { src: 'images/woven/connected-my-account.webp', alt: 'Account & support patterns' },
      { src: 'images/woven/infosec-ui-designs.webp', alt: 'High-density operational components' }
    ],
    'wc-infosec': [
      { src: 'images/woven/infosec-project-list.webp', alt: 'Project review status dashboard' },
      { src: 'images/woven/infosec-threat-model-view.webp', alt: 'Hierarchical risk & task view' },
      { src: 'images/woven/infosec-threat-model-DOM.webp', alt: 'Structural DOM & scrolling guidelines' }
    ],
    'ds-apple': [
      {
        type: 'brand',
        logo: 'images/apple-logo.svg',
        note: 'Extending the central Bridge component library across internal apps, HIG standards, and Apple.com'
      },
      {
        type: 'brand',
        logo: 'images/apple-logo.svg',
        note: 'Defining sticky vs. scrolling containment and multimodal mouse-to-keyboard input transitions'
      }
    ],
    'ds-bluetooth': [
      { src: 'images/bluetooth/uxsg1f.png', alt: 'System overview & documentation IA' },
      { src: 'images/bluetooth/uxsg2f.png', alt: 'Code-synced UI component library' },
      { src: 'images/bluetooth/uxsg3f.png', alt: 'Form & interaction patterns' },
      { src: 'images/bluetooth/problems_goals.jpg', alt: 'Audit mapping system problems to goals' }
    ],
    'ds-pnsn': [
      { src: 'images/pnsn/pnsn-minimal-ui-after.webp', alt: 'Reduced chrome maximizing seismic map space' },
      { src: 'images/pnsn/pnsn-events-panel-after.webp', alt: 'Sortable & filterable Recent Events list' },
      { src: 'images/pnsn/pnsn-control-panel-after.webp', alt: 'Control Panel with integrated legend' },
      { src: 'images/pnsn/pnsn-ui-designs.webp', alt: 'Modernized UI component library' }
    ]
  };

  function getActiveBand() {
    var vw = $(window).width();
    for (var i = 0; i < CONFIG.activeBandBreakpoints.length; i++) {
      if (vw >= CONFIG.activeBandBreakpoints[i].minWidth) {
        return CONFIG.activeBandBreakpoints[i];
      }
    }
    return CONFIG.activeBandBreakpoints[CONFIG.activeBandBreakpoints.length - 1];
  }

  function buildCard(item) {
    var $card = $('<div>', { 'class': 'stack-card' });

    if (item.type === 'brand') {
      $card.addClass('is-brand-card');
      var $logo = $('<img>', { 'class': 'brand-logo', src: item.logo, alt: '' });
      var $note = $('<p>', { 'class': 'brand-note' }).text(item.note || '');
      $card.append($logo, $note);
    } else {
      var $img = $('<img>', {
        'class': 'stack-media',
        src: item.src,
        alt: item.alt || '',
        decoding: 'async'
      });
      $card.append($img);
    }

    return $card;
  }

  function applyDepths(cards) {
    for (var i = 0; i < cards.length; i++) {
      var $c = cards[i];
      if (i <= 3) {
        $c.attr('data-depth', String(i)).removeClass('is-hidden-depth');
      } else {
        $c.removeAttr('data-depth').addClass('is-hidden-depth');
      }
    }
  }

  function createShowcase($root) {
    var $stage = $root.find('.showcase-stage');
    var $links = $root.find('.showcase-link');
    if (!$stage.length || !$links.length) return null;

    var activeIndex = -1;
    var isHovered = false;
    var isInBand = false;
    var isExiting = false;
    var isTransitioning = false;
    var pillPaused = false;
    var pillResumeTimer = null;
    var cards = [];
    var usedItems = [];
    var currentItems = [];
    var currentSlideIndex = 0;
    var currentStackEl = null;
    var topAnim = null;
    var generation = 0;
    var cascadeTimer = null;
    var pauseTimer = null;
    var introTimer = null;
    var pillSwitchTimer = null;

    // Build bottom-center progress pills + global play/pause button
    var $controls = $('<div>', { 'class': 'showcase-controls', 'role': 'group', 'aria-label': 'Slide controls' });
    var $pillsWrap = $('<div>', { 'class': 'showcase-pills' });
    var $playPauseBtn = $('<button>', {
      type: 'button',
      'class': 'showcase-play-pause',
      'aria-label': 'Pause all showcases',
      'aria-pressed': 'false'
    }).html(
      '<svg class="icon-pause" viewBox="0 0 12 12" aria-hidden="true">' +
        '<rect x="2" y="1.5" width="3" height="9" rx="0.8"></rect>' +
        '<rect x="7" y="1.5" width="3" height="9" rx="0.8"></rect>' +
      '</svg>' +
      '<svg class="icon-play" viewBox="0 0 12 12" aria-hidden="true">' +
        '<path d="M2.5 1.5L10.5 6L2.5 10.5V1.5Z"></path>' +
      '</svg>'
    );
    $controls.css('--pill-transition-duration', CONFIG.exitDurationMs + 'ms');
    $controls.append($pillsWrap, $playPauseBtn);
    var $stageWrap = $root.find('.showcase-stage-wrap');
    ($stageWrap.length ? $stageWrap : $root).append($controls);

    function shouldAnimate() {
      // Animate when in the center viewport band OR directly hovered (unless paused globally or via pill)
      return !prefersReducedMotion && !globalPaused && !pillPaused && (isInBand || isHovered);
    }

    function clearPillResumeTimer() {
      if (pillResumeTimer) {
        clearTimeout(pillResumeTimer);
        pillResumeTimer = null;
      }
    }

    function schedulePillResume() {
      clearPillResumeTimer();
      pillResumeTimer = setTimeout(function () {
        pillResumeTimer = null;
        pillPaused = false;
        syncRunState();
      }, CONFIG.pillResumeDelayMs);
    }

    function updatePills(activeSlideIdx, restartAnim) {
      var $pills = $pillsWrap.find('.showcase-pill');
      var perCardMs = CONFIG.growDurationMs;
      $pills.each(function (i) {
        var $p = $(this);
        var $fill = $p.find('.showcase-pill-fill');
        if (i < activeSlideIdx) {
          $p.addClass('is-done').removeClass('is-active').attr('aria-current', 'false');
          $fill.css('animation', 'none');
        } else if (i === activeSlideIdx) {
          $p.removeClass('is-done').addClass('is-active').attr('aria-current', 'true');
          if ($fill.length) {
            if (restartAnim) {
              $fill.css('animation', 'none');
              void $fill[0].offsetWidth;
              $fill.css('--pill-duration', perCardMs + 'ms');
              $fill.css('animation', '');
            } else {
              $fill.css('animation', 'none');
            }
          }
        } else {
          $p.removeClass('is-done is-active').attr('aria-current', 'false');
          $fill.css('animation', 'none');
        }
      });
    }

    function renderPills(items, deferExpand) {
      $pillsWrap.empty();
      if (!items || !items.length) return;
      $.each(items, function (i) {
        var $pill = $('<button>', {
          type: 'button',
          'class': 'showcase-pill',
          'aria-label': 'Show image ' + (i + 1) + ' of ' + items.length,
          'aria-current': (!deferExpand && i === 0) ? 'true' : 'false'
        }).append($('<span>', { 'class': 'showcase-pill-fill' }));

        $pill.on('mouseenter focus', function () {
          clearPillResumeTimer();
          jumpToSlide(i, true);
        }).on('mouseleave', function () {
          schedulePillResume();
        }).on('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          clearPillResumeTimer();
          jumpToSlide(i, true);
        });

        $pillsWrap.append($pill);
      });
      // Wait for startTopCard() to kick off the fill so it stays locked to topAnim.
      // When deferExpand is true, keep all pills compact so pill 0 can expand with the entrance animation.
      updatePills(deferExpand ? -1 : 0, false);
    }

    function jumpToSlide(targetIdx, pauseFromPill) {
      if (!currentItems.length || targetIdx < 0 || targetIdx >= currentItems.length) return;
      clearPillResumeTimer();
      clearTransitionTimers();
      cancelTopAnim();
      $controls.css('--pill-transition-duration', CONFIG.exitDurationMs + 'ms');

      generation += 1;
      var myGen = generation;
      isExiting = false;
      isTransitioning = false;
      pillPaused = !!pauseFromPill;
      currentSlideIndex = targetIdx;

      $stage.find('.card-stack').remove();
      var $newStack = $('<div>', { 'class': 'card-stack' });
      var newCards = [];
      usedItems = currentItems.slice(0, targetIdx);

      for (var i = targetIdx; i < currentItems.length; i++) {
        var item = currentItems[i];
        var $c = buildCard(item).data('media-item', item);
        newCards.push($c);
        $newStack.append($c);
      }
      applyDepths(newCards);
      cards = newCards;
      currentStackEl = $newStack;
      $stage.append($newStack);

      updatePills(targetIdx, true);
      syncRunState();
      startTopCard(myGen);
    }

    $playPauseBtn.on('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var nextPaused = !globalPaused;
      if (!nextPaused) {
        clearPillResumeTimer();
        pillPaused = false;
      }
      setGlobalPaused(nextPaused);
    });

    function cancelTopAnim() {
      if (topAnim) {
        try { topAnim.cancel(); } catch (e) {}
        topAnim = null;
      }
    }

    function clearTransitionTimers() {
      if (cascadeTimer) { clearTimeout(cascadeTimer); cascadeTimer = null; }
      if (pauseTimer) { clearTimeout(pauseTimer); pauseTimer = null; }
      if (introTimer) { clearTimeout(introTimer); introTimer = null; }
      if (pillSwitchTimer) { clearTimeout(pillSwitchTimer); pillSwitchTimer = null; }
      $stage.find('.stack-title-intro').remove();
    }

    function showTitleIntro(titleText, myGen, onComplete, onExitStart) {
      $stage.find('.stack-title-intro').remove();
      if (!titleText || prefersReducedMotion) {
        if (typeof onExitStart === 'function') onExitStart();
        onComplete();
        return;
      }

      var $intro = $('<div>', { 'class': 'stack-title-intro' }).text(titleText);
      $stage.append($intro);
      var el = $intro[0];

      if (typeof el.animate !== 'function') {
        $intro.css({ opacity: 0 }).fadeTo(CONFIG.titleIntroInMs, 1, function () {
          introTimer = setTimeout(function () {
            if (myGen !== generation) return;
            if (typeof onExitStart === 'function') onExitStart();
            $intro.fadeOut(CONFIG.titleIntroOutMs, function () {
              $intro.remove();
              if (myGen === generation) onComplete();
            });
          }, CONFIG.titleIntroHoldMs);
        });
        return;
      }

      var inAnim = el.animate(
        [
          { opacity: 0, transform: 'scale(0.95)' },
          { opacity: 1, transform: 'scale(1)' }
        ],
        { duration: CONFIG.titleIntroInMs, easing: CONFIG.stackEnterEasing, fill: 'forwards' }
      );

      inAnim.onfinish = function () {
        if (myGen !== generation) return;
        introTimer = setTimeout(function () {
          if (myGen !== generation) return;
          if (typeof onExitStart === 'function') onExitStart();
          var outAnim = el.animate(
            [
              { opacity: 1, transform: 'scale(1)' },
              { opacity: 0, transform: 'scale(' + CONFIG.titleIntroExitScale + ')' }
            ],
            { duration: CONFIG.titleIntroOutMs, easing: CONFIG.exitEasing, fill: 'forwards' }
          );
          outAnim.onfinish = function () {
            $intro.remove();
            if (myGen === generation) onComplete();
          };
        }, CONFIG.titleIntroHoldMs);
      };
    }

    /**
     * Restore any previously-removed cards to the bottom of the current stack
     * so hovering continuously loops through the full set.
     */
    function restoreUsedCards() {
      if (!usedItems.length || !currentStackEl) return;
      while (usedItems.length) {
        var item = usedItems.shift();
        var $c = buildCard(item).data('media-item', item);
        cards.push($c);
        currentStackEl.append($c);
      }
      applyDepths(cards);
    }

    /**
     * Quickly zoom/fade out all remaining cards of an outgoing stack in
     * overlapping succession, then call `onComplete`.
     */
    function cascadeOutCurrentStack(onComplete) {
      clearTransitionTimers();
      cancelTopAnim();

      var $oldStack = currentStackEl;
      if (!$oldStack || !$oldStack.length || prefersReducedMotion) {
        $stage.find('.card-stack').remove();
        currentStackEl = null;
        cards = [];
        onComplete();
        return;
      }

      // Immediately clean up any previously exiting stacks so sets never pile up
      $stage.find('.card-stack.is-exiting-stack').remove();

      $oldStack.addClass('is-exiting-stack');
      var remaining = cards.slice();
      cards = [];
      currentStackEl = null;

      if (!remaining.length) {
        $oldStack.remove();
        onComplete();
        return;
      }

      var maxDelay = 0;
      $.each(remaining, function (i, $c) {
        var el = $c[0];
        $c.addClass('is-animating').css('z-index', 100 - i);
        var delay = i * CONFIG.cascadeStaggerMs;
        if (delay > maxDelay) maxDelay = delay;

        var startTransform = window.getComputedStyle(el).transform;
        if (!startTransform || startTransform === 'none') {
          startTransform = 'scale(1)';
        }

        if (typeof el.animate === 'function') {
          el.animate(
            [
              { transform: startTransform, opacity: parseFloat(window.getComputedStyle(el).opacity) || 1 },
              { transform: 'translate(0px, 0px) rotate(0deg) scale(' + CONFIG.exitScale + ')', opacity: 0 }
            ],
            {
              duration: CONFIG.cascadeExitMs,
              delay: delay,
              easing: CONFIG.exitEasing,
              fill: 'forwards'
            }
          );
        }
      });

      var totalOutMs = maxDelay + CONFIG.cascadeExitMs;
      cascadeTimer = setTimeout(function () {
        cascadeTimer = null;
        $oldStack.remove();
        onComplete();
      }, totalOutMs);
    }

    /**
     * Phase 2: Pop the top card outward while fading to transparent.
     * - When hovering: move it to the bottom of the stack (continuous loop).
     * - When autoplaying: remove it from the stack; once empty, pause briefly,
     *   show the next set's text-only title intro, then bring in the new deck.
     */
    function popTopCard($card, myGen) {
      if (myGen !== generation || !cards.length) return;
      var el = $card[0];
      isExiting = true;
      $card.addClass('is-animating').css('z-index', 50);

      var poppedItem = $card.data('media-item');
      var remainingCards = cards.slice(1);

      // Pill just hit 100% as exit begins — hold briefly so full state is visible, then switch
      var nextPillIdx = null;
      if (isHovered && currentItems.length) {
        nextPillIdx = (currentSlideIndex + 1) % currentItems.length;
      } else if (remainingCards.length && currentItems.length) {
        nextPillIdx = Math.min(currentItems.length - 1, currentSlideIndex + 1);
      } else if (currentItems.length) {
        nextPillIdx = currentItems.length; // mark final pill done as last card exits
      }
      if (pillSwitchTimer) { clearTimeout(pillSwitchTimer); pillSwitchTimer = null; }
      if (nextPillIdx !== null) {
        pillSwitchTimer = setTimeout(function () {
          pillSwitchTimer = null;
          if (myGen !== generation) return;
          updatePills(nextPillIdx, false);
        }, CONFIG.pillSwitchDelayMs);
      }

      if (isHovered) {
        // Hover mode: rotate card back to bottom of deck
        var rotated = remainingCards.concat([$card]);
        for (var j = 0; j < rotated.length - 1; j++) {
          rotated[j].attr('data-depth', String(Math.min(j, 3))).removeClass('is-hidden-depth');
        }

        var finishRotate = function () {
          if (myGen !== generation) return;
          if (topAnim) { try { topAnim.cancel(); } catch (e) {} topAnim = null; }
          $card.css('z-index', '').removeClass('is-animating');
          cards = rotated;
          applyDepths(cards);
          isExiting = false;
          if (currentItems.length) {
            currentSlideIndex = (currentSlideIndex + 1) % currentItems.length;
          }
          startTopCard(myGen);
        };

        if (typeof el.animate !== 'function') {
          finishRotate();
          return;
        }

        topAnim = el.animate(
          [
            { transform: 'translate(0px, 0px) rotate(0deg) scale(' + CONFIG.growScale + ')', opacity: 1 },
            { transform: 'translate(0px, 0px) rotate(0deg) scale(' + CONFIG.exitScale + ')', opacity: 0 }
          ],
          { duration: CONFIG.exitDurationMs, easing: CONFIG.exitEasing, fill: 'forwards' }
        );
        topAnim.onfinish = finishRotate;
      } else {
        // Autoplay mode: promote remaining cards, remove this card after exit
        for (var k = 0; k < remainingCards.length; k++) {
          remainingCards[k].attr('data-depth', String(Math.min(k, 3))).removeClass('is-hidden-depth');
        }

        var finishRemove = function () {
          if (myGen !== generation) return;
          if (topAnim) { try { topAnim.cancel(); } catch (e) {} topAnim = null; }
          $card.remove();
          if (poppedItem) usedItems.push(poppedItem);
          cards = remainingCards;
          applyDepths(cards);
          isExiting = false;

          if (!cards.length) {
            if (globalPaused || pillPaused) return;
            // Stack finished — advance to next set with title intro immediately
            var nextIdx = (activeIndex + 1) % $links.length;
            switchToProject(nextIdx, 'auto-intro');
          } else {
            if (currentItems.length) {
              currentSlideIndex = Math.min(currentItems.length - 1, currentSlideIndex + 1);
            }
            startTopCard(myGen);
          }
        };

        if (typeof el.animate !== 'function') {
          finishRemove();
          return;
        }

        topAnim = el.animate(
          [
            { transform: 'translate(0px, 0px) rotate(0deg) scale(' + CONFIG.growScale + ')', opacity: 1 },
            { transform: 'translate(0px, 0px) rotate(0deg) scale(' + CONFIG.exitScale + ')', opacity: 0 }
          ],
          { duration: CONFIG.exitDurationMs, easing: CONFIG.exitEasing, fill: 'forwards' }
        );
        topAnim.onfinish = finishRemove;
      }
    }

    /**
     * Phase 1: Slowly enlarge the current top card from the center for 4s.
     */
    function startTopCard(myGen) {
      cancelTopAnim();
      if (myGen !== generation || !cards.length || prefersReducedMotion || isTransitioning) return;

      var $top = cards[0];
      var el = $top[0];
      if (typeof el.animate !== 'function') return;

      $top.addClass('is-animating');
      updatePills(currentSlideIndex, true);
      topAnim = el.animate(
        [
          { transform: 'translate(0px, 0px) rotate(0deg) scale(1)' },
          { transform: 'translate(0px, 0px) rotate(0deg) scale(' + CONFIG.growScale + ')' }
        ],
        {
          duration: CONFIG.growDurationMs,
          easing: CONFIG.growEasing,
          fill: 'forwards'
        }
      );

      if (!shouldAnimate()) {
        topAnim.pause();
      }

      topAnim.onfinish = function () {
        if (myGen !== generation) return;
        popTopCard($top, myGen);
      };
    }

    /**
     * Mount a fresh card stack for `index` with a subtle zoom + fade-in entrance.
     * When `deferStart` is true (autoplay title intro), starts at ~10% opacity,
     * fades to ~40% while the title is visible, and leaves the final fade to 100%
     * for when the title exits.
     */
    function mountNewStack(index, animateEntrance, myGen, deferStart) {
      var $link = $links.eq(index);
      var key = $link.data('project');
      var items = PROJECT_MEDIA[key];
      if (!items || !items.length) return null;

      // Safety guarantee: no duplicate stacks left behind
      $stage.find('.card-stack').remove();

      var $newStack = $('<div>', { 'class': 'card-stack' });
      var newCards = [];
      $.each(items, function (_, item) {
        var $c = buildCard(item).data('media-item', item);
        newCards.push($c);
        $newStack.append($c);
      });
      applyDepths(newCards);
      cards = newCards;
      usedItems = [];
      currentItems = items.slice();
      currentSlideIndex = 0;
      currentStackEl = $newStack;
      $stage.append($newStack);
      renderPills(currentItems, animateEntrance && !prefersReducedMotion);

      if (animateEntrance && !prefersReducedMotion && typeof $newStack[0].animate === 'function') {
        isTransitioning = true;
        // Commit the compact pill state before expanding pill 0 on the next frame
        if ($pillsWrap.length) { void $pillsWrap[0].offsetWidth; }

        if (deferStart) {
          // Single continuous multi-keyframe animation so the deck NEVER stops growing
          // while waiting for the title to exit (zero cancel/restart stutter).
          var holdPhaseMs = Math.max(200, CONFIG.titleIntroInMs + CONFIG.titleIntroHoldMs - CONFIG.cardsEnterDelayMs);
          var exitPhaseMs = CONFIG.titleIntroOutMs;
          var totalIntroMs = holdPhaseMs + exitPhaseMs;
          var midOffset = holdPhaseMs / totalIntroMs;
          var midScale = CONFIG.stackEnterScale + (1 - CONFIG.stackEnterScale) * CONFIG.stackIntroMidScaleProgress;

          $newStack.css({
            opacity: CONFIG.stackIntroStartOpacity,
            transform: 'scale(' + CONFIG.stackEnterScale + ')',
            filter: 'blur(' + CONFIG.stackIntroBlurStartPx + 'px)'
          });

          window.requestAnimationFrame(function () {
            if (myGen !== generation) return;
            $controls.css('--pill-transition-duration', totalIntroMs + 'ms');
            updatePills(0, false);
          });

          var continuousAnim = $newStack[0].animate(
            [
              {
                offset: 0,
                opacity: CONFIG.stackIntroStartOpacity,
                transform: 'scale(' + CONFIG.stackEnterScale + ')',
                filter: 'blur(' + CONFIG.stackIntroBlurStartPx + 'px)',
                easing: CONFIG.stackIntroEnterEasing
              },
              {
                offset: midOffset,
                opacity: CONFIG.stackIntroMidOpacity,
                transform: 'scale(' + midScale.toFixed(4) + ')',
                filter: 'blur(' + CONFIG.stackIntroBlurMidPx + 'px)',
                easing: CONFIG.stackIntroFinishEasing
              },
              {
                offset: 1,
                opacity: 1,
                transform: 'scale(1)',
                filter: 'blur(0px)'
              }
            ],
            {
              duration: totalIntroMs,
              easing: 'linear',
              fill: 'forwards'
            }
          );
          $newStack.data('intro-anim', continuousAnim);
          continuousAnim.onfinish = function () {
            if (myGen !== generation) return;
            $controls.css('--pill-transition-duration', CONFIG.exitDurationMs + 'ms');
            $newStack.css({ opacity: 1, transform: '', filter: '' });
            $newStack.removeData('intro-anim');
            continuousAnim.cancel();
            isTransitioning = false;
            startTopCard(myGen);
          };
        } else {
          window.requestAnimationFrame(function () {
            if (myGen !== generation) return;
            $controls.css('--pill-transition-duration', CONFIG.stackEnterMs + 'ms');
            updatePills(0, false);
          });

          var enterAnim = $newStack[0].animate(
            [
              { opacity: 0, transform: 'scale(' + CONFIG.stackEnterScale + ')' },
              { opacity: 1, transform: 'scale(1)' }
            ],
            {
              duration: CONFIG.stackEnterMs,
              easing: CONFIG.stackEnterEasing,
              fill: 'forwards'
            }
          );
          $newStack.data('intro-anim', enterAnim);
          enterAnim.onfinish = function () {
            if (myGen !== generation) return;
            $controls.css('--pill-transition-duration', CONFIG.exitDurationMs + 'ms');
            $newStack.css({ opacity: 1, transform: '', filter: '' });
            $newStack.removeData('intro-anim');
            enterAnim.cancel();
            isTransitioning = false;
            startTopCard(myGen);
          };
        }
      } else {
        $newStack.css({ opacity: 1, transform: '', filter: '' });
        if (!deferStart) {
          isTransitioning = false;
          startTopCard(myGen);
        }
      }

      return $newStack;
    }

    /**
     * Switch active project link & transition the card stack.
     * mode:
     *   - 'instant'    : initial render
     *   - 'auto-intro' : autoplay after previous stack finished (title intro immediately -> continuous card growth/fade/unblur behind text)
     *   - 'cascade'    : user hovered a different link (fly out remaining cards, then enter new set)
     */
    function switchToProject(index, mode) {
      if (index === activeIndex && mode !== 'instant') return;
      var $link = $links.eq(index);
      if (!$link.length) return;

      activeIndex = index;
      generation += 1;
      var myGen = generation;
      isExiting = false;
      clearTransitionTimers();
      cancelTopAnim();
      $controls.css('--pill-transition-duration', CONFIG.exitDurationMs + 'ms');

      $links.removeClass('is-active').attr('aria-current', 'false');
      $link.addClass('is-active').attr('aria-current', 'true');

      if (mode === 'instant') {
        mountNewStack(index, false, myGen);
      } else if (mode === 'auto-intro') {
        isTransitioning = true;
        $stage.find('.card-stack').remove();
        currentStackEl = null;
        cards = [];
        var titleText = $.trim($link.find('.showcase-link-name').text());
        var $enteringStack = null;

        showTitleIntro(
          titleText,
          myGen,
          function () {
            if (myGen !== generation) return;
            // Fallback release only if the continuous card animation didn't run (e.g. reduced motion)
            if (!$enteringStack || !$enteringStack.data('intro-anim')) {
              if ($enteringStack && $enteringStack.length) {
                $enteringStack.css({ opacity: 1, transform: '', filter: '' });
              }
              isTransitioning = false;
              startTopCard(myGen);
            }
          }
        );

        pauseTimer = setTimeout(function () {
          pauseTimer = null;
          if (myGen !== generation) return;
          $enteringStack = mountNewStack(index, true, myGen, true);
        }, CONFIG.cardsEnterDelayMs);
      } else {
        isTransitioning = true;
        cascadeOutCurrentStack(function () {
          if (myGen !== generation) return;
          mountNewStack(index, true, myGen);
        });
      }
    }

    function syncPlayPauseButton() {
      $root.toggleClass('is-paused-global', globalPaused);
      $playPauseBtn
        .attr('aria-label', globalPaused ? 'Play all showcases' : 'Pause all showcases')
        .attr('aria-pressed', globalPaused ? 'true' : 'false');
    }

    function syncRunState() {
      var active = shouldAnimate();
      $root.toggleClass('is-paused', isHovered || pillPaused || globalPaused);
      $root.toggleClass('is-cards-paused', pillPaused || globalPaused);
      $root.toggleClass('is-inactive', !isInBand && !isHovered && !globalPaused);
      syncPlayPauseButton();

      if (active) {
        if (!topAnim && !isExiting && !isTransitioning && cards.length) {
          startTopCard(generation);
        } else if (topAnim && topAnim.playState === 'paused') {
          topAnim.play();
        }
      } else {
        if (topAnim && topAnim.playState === 'running' && !isExiting) {
          topAnim.pause();
        }
      }
    }

    // Hover / focus ONLY on individual project links (not the whole section)
    $links.each(function (i) {
      $(this).on('mouseenter focus', function () {
        isHovered = true;
        if (i === activeIndex) {
          restoreUsedCards();
          syncRunState();
        } else {
          switchToProject(i, 'cascade');
          syncRunState();
        }
      }).on('mouseleave', function () {
        isHovered = false;
        syncRunState();
      }).on('blur', function (e) {
        if (!$links.is(e.relatedTarget)) {
          isHovered = false;
          syncRunState();
        }
      });
    });

    switchToProject(0, 'instant');

    return {
      $root: $root,
      setInBand: function (nextInBand) {
        if (nextInBand === isInBand) return;
        isInBand = nextInBand;
        syncRunState();
      },
      syncGlobalPause: function () {
        if (globalPaused) {
          clearPillResumeTimer();
        }
        syncRunState();
      }
    };
  }

  /**
   * Smooth requestAnimationFrame-driven 3D shadowbox / portal parallax cards
   * for bottom `.flex-grid` sections.
   *
   * Depth stack:
   *   - Back  : `.card-portal-bg` starts zoomed IN (1.18) and shrinks OUT (1.0)
   *             while shifting opposite the tilt so the interior opens like a portal.
   *   - Plane : Text stays inline with the card plane (tiny Z lift for crispness).
   *   - Front : Logo / image floats forward (translateZ + matching XY parallax
   *             + reactive drop shadow) to create a layered shadowbox feel.
   */
  function initTiltCards() {
    if (prefersReducedMotion) return;

    var REST = {
      rx: 0, ry: 0, cs: 1,
      sx: 0, sy: 12, shadowA: 0.16,
      bs: 1.18, bx: 0, by: 0,
      lx: 0, ly: 0, lz: 0, ls: 1,
      lshX: 0, lshY: 4, lshA: 0,
      tx: 0, ty: 0, tz: 0,
      gx: 50, gy: 50, glareO: 0, vigA: 0
    };

    var KEYS = Object.keys(REST);

    $('#overflow .flex-grid a').each(function () {
      var $card = $(this);
      if ($card.is('[disabled]')) return;
      var $fig = $card.find('figure');
      if (!$fig.length) return;
      var figEl = $fig[0];

      $card.addClass('is-tilt-card');

      // Inject clipped portal background layer once
      if (!$fig.children('.card-portal').length) {
        $fig.prepend(
          '<div class="card-portal" aria-hidden="true">' +
            '<div class="card-portal-bg"></div>' +
            '<div class="card-portal-glare"></div>' +
            '<div class="card-portal-vignette"></div>' +
          '</div>'
        );
      }

      var cur = $.extend({}, REST);
      var tgt = $.extend({}, REST);
      var rafId = null;
      var isHovering = false;
      var lastTs = 0;

      function applyVars() {
        var s = figEl.style;
        s.setProperty('--rx', cur.rx.toFixed(2) + 'deg');
        s.setProperty('--ry', cur.ry.toFixed(2) + 'deg');
        s.setProperty('--cs', cur.cs.toFixed(4));
        s.setProperty('--sx', cur.sx.toFixed(1) + 'px');
        s.setProperty('--sy', cur.sy.toFixed(1) + 'px');
        s.setProperty('--shadow-a', cur.shadowA.toFixed(3));
        s.setProperty('--bs', cur.bs.toFixed(4));
        s.setProperty('--bx', cur.bx.toFixed(2) + 'px');
        s.setProperty('--by', cur.by.toFixed(2) + 'px');
        s.setProperty('--lx', cur.lx.toFixed(2) + 'px');
        s.setProperty('--ly', cur.ly.toFixed(2) + 'px');
        s.setProperty('--lz', cur.lz.toFixed(2) + 'px');
        s.setProperty('--ls', cur.ls.toFixed(4));
        s.setProperty('--lsh-x', cur.lshX.toFixed(1) + 'px');
        s.setProperty('--lsh-y', cur.lshY.toFixed(1) + 'px');
        s.setProperty('--lsh-a', cur.lshA.toFixed(3));
        s.setProperty('--tx', cur.tx.toFixed(2) + 'px');
        s.setProperty('--ty', cur.ty.toFixed(2) + 'px');
        s.setProperty('--tz', cur.tz.toFixed(2) + 'px');
        s.setProperty('--gx', cur.gx.toFixed(1) + '%');
        s.setProperty('--gy', cur.gy.toFixed(1) + '%');
        s.setProperty('--glare-o', cur.glareO.toFixed(3));
        s.setProperty('--vig-a', cur.vigA.toFixed(3));
      }

      function tick(ts) {
        if (!lastTs) lastTs = ts;
        var dt = Math.min(48, ts - lastTs);
        lastTs = ts;

        // Exponential damping — responsive while hovering, soft settle on leave
        var rate = isHovering ? 0.011 : 0.0065;
        var alpha = 1 - Math.exp(-rate * dt);
        var settled = true;

        for (var i = 0; i < KEYS.length; i++) {
          var k = KEYS[i];
          var diff = tgt[k] - cur[k];
          if (Math.abs(diff) > 0.001) {
            cur[k] += diff * alpha;
            settled = false;
          } else {
            cur[k] = tgt[k];
          }
        }

        applyVars();

        if (!settled) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          rafId = null;
          lastTs = 0;
          if (!isHovering) {
            $card.removeClass('is-active-tilt');
          }
        }
      }

      function ensureLoop() {
        if (rafId === null) {
          lastTs = 0;
          rafId = window.requestAnimationFrame(tick);
        }
      }

      function setTargetFromPoint(normX, normY) {
        // normX, normY in [-0.5, 0.5]
        var nx = Math.max(-0.5, Math.min(0.5, normX));
        var ny = Math.max(-0.5, Math.min(0.5, normY));

        tgt.rx = -ny * 17;           // subtle tilt X (-8.5deg .. +8.5deg)
        tgt.ry = nx * 19;            // subtle tilt Y (-9.5deg .. +9.5deg)
        tgt.cs = 1.035;              // gentle hover lift

        // Outer shadow shifts opposite light source
        tgt.sx = -nx * 24;
        tgt.sy = 16 - ny * 16;
        tgt.shadowA = 0.28;

        // Background portal: shrinks (zooms out) & drifts opposite the tilt
        tgt.bs = 1.0;
        tgt.bx = -nx * 26;
        tgt.by = -ny * 20;

        // Front-most logo/image: floats forward & shifts with card rotation
        tgt.lz = 26;
        tgt.ls = 1.02;
        tgt.lx = nx * 14;
        tgt.ly = ny * 10;
        tgt.lshX = -nx * 14;
        tgt.lshY = 8 - ny * 10;
        tgt.lshA = 0.26;

        // Text layer: stays inline with the card plane (minimal micro-depth)
        tgt.tz = 5;
        tgt.tx = nx * 3;
        tgt.ty = ny * 2;

        // Glare & recessed portal vignette
        tgt.gx = (nx + 0.5) * 100;
        tgt.gy = (ny + 0.5) * 100;
        tgt.glareO = 1;
        tgt.vigA = 0.22;

        ensureLoop();
      }

      function resetTarget() {
        isHovering = false;
        for (var i = 0; i < KEYS.length; i++) {
          var k = KEYS[i];
          tgt[k] = REST[k];
        }
        ensureLoop();
      }

      $card.on('mouseenter', function (e) {
        isHovering = true;
        $card.addClass('is-active-tilt');
        var rect = figEl.getBoundingClientRect();
        var nx = (e.clientX - rect.left) / rect.width - 0.5;
        var ny = (e.clientY - rect.top) / rect.height - 0.5;
        setTargetFromPoint(nx, ny);
      }).on('mousemove', function (e) {
        isHovering = true;
        var rect = figEl.getBoundingClientRect();
        var nx = (e.clientX - rect.left) / rect.width - 0.5;
        var ny = (e.clientY - rect.top) / rect.height - 0.5;
        setTargetFromPoint(nx, ny);
      }).on('mouseleave', function () {
        resetTarget();
      }).on('focusin', function () {
        isHovering = true;
        $card.addClass('is-active-tilt');
        setTargetFromPoint(0, 0);
      }).on('focusout', function () {
        resetTarget();
      });
    });
  }

  $(function () {
    var instances = [];
    $('.work-showcase').each(function () {
      var inst = createShowcase($(this));
      if (inst) instances.push(inst);
    });
    allInstances = instances;

    function updateActiveShowcases() {
      var vh = window.innerHeight || $(window).height();
      var band = getActiveBand();
      var bandTop = vh * band.top;
      var bandBottom = vh * band.bottom;
      var vpCenter = vh / 2;

      var bestInst = null;
      var bestDist = Infinity;

      $.each(instances, function (_, inst) {
        var rect = inst.$root[0].getBoundingClientRect();
        var overlapsBand = Math.min(rect.bottom, bandBottom) > Math.max(rect.top, bandTop);
        if (!overlapsBand) return;
        var center = rect.top + rect.height / 2;
        var dist = Math.abs(center - vpCenter);
        if (dist < bestDist) {
          bestDist = dist;
          bestInst = inst;
        }
      });

      $.each(instances, function (_, inst) {
        inst.setInBand(inst === bestInst);
      });
    }

    var rafPending = false;
    $(window).on('scroll resize', function () {
      if (rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(function () {
        rafPending = false;
        updateActiveShowcases();
      });
    });

    updateActiveShowcases();
    setTimeout(updateActiveShowcases, 250);
    $(window).on('load', updateActiveShowcases);

    initTiltCards();
  });
})(jQuery);
