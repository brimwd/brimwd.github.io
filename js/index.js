$(document).ready(function() {
  var targetPage;
  var targetPageLoaded;

/*
  $('#sort-by').on('click', function(){
    var sortLink = $(this);

    // toggle string
    $($('#sort-by').find('span.'+sortLink.data('value'))).addClass('hidden').siblings('span').removeClass('hidden');

    if(sortLink.data('value') === 'phase') { // sort by date
      $(sortLink.find('i')).removeClass('fa-th').addClass('fa-stream');
      sortLink.data('value', 'date');
      $('.alert').hide();
    } else { // sort by phase
      $(sortLink.find('i')).removeClass('fa-stream').addClass('fa-th');
      sortLink.data('value', 'phase');
      $('.alert').fadeIn();
    }

    $('.flex-grid.phase, .flex-grid.date').removeClass().addClass('flex-grid '+sortLink.data('value'));
  });*/


  $('a.dynamicLoad').on('click', function(event){
    // if attempting to open in new tab with CMD key
    if (event.metaKey) {return;}

    // stop the link from firing
    event.preventDefault();
    // assign vars
    targetPage = $(event.target).closest('a').attr('href');

    /*if ($('.flex-grid').hasClass('phase')) {
      // get relative position of click
      var relativePosition = {
        left: event.pageX - $(document).scrollLeft() - $('.flex-grid a').offset().left,
        top : event.pageY - $(document).scrollTop() - $('.flex-grid a').offset().top
      };

      // console.log(relativePosition.left + ', ' + relativePosition.top);
    }*/

    // will come back from the ajax call as TRUE if succeeded or FALSE if failed
    getPage(targetPage, $(this).attr('aria-label') || $(this).attr('title'), 1);
  });

  // load deep-link content
  if (window.location.hash != '') { getPage(window.location.hash.slice(1), 1);}
});

function getPage (pageName, title, attempts) {
  // retrieve page from server
  $.ajax({
    url: pageName,
    success: function(response) {
      window.openPage = pageName;
      // renders the new content
      renderPage(response);

      // Support for deep-linking
      history.pushState(undefined, 'Leo Donahue\'s '+title, '#'+pageName);

    },
    error: function(xhr, status, error) {
      console.log(xhr, status, error);
      if (attempts === 1) getPage(pageName, 2); // try again
      else location.assign(pageName+'#dynamicLoadFailed'); // failed twice - redirect to selected page
    },
    type: 'GET'
  });
}

function renderPage (pageHTML) {
  // minimize nav
  // create content section
  // populate content section
  adjustOffset();

  $('body').addClass('dynamicLoad').prepend($('<section id="dynamicLoad" style="display:none;">').html(pageHTML));
  $('body').on('touchmove', function(e) {e.preventDefault();});
  $('#dynamicLoad script#case-study-page, #dynamicLoad title, #dynamicLoad meta').remove();
  $('#dynamicLoad').append($('<a id="dismiss"><span>Close Case Study</span></a>'));
  $('#dynamicLoad').fadeIn();
    window.scrollTo(10, 0);
  $('#dynamicLoad').on('click', function (el) {
    // short circuit if not clicking on overlay or (X)
    if ($(el.target).attr('id') != 'dynamicLoad' && $(el.target).attr('id') != 'dismiss' && $(el.target).parent().attr('id') != 'dismiss' ) { return; }

    // TODO: Fix this
    // remove history state
    window.history.replaceState(undefined, undefined, '/index.html');
    window.location.hash = '';

    // reset body and remove dynamic content
    $('body').removeAttr('style class');
    window.scrollTo(10, window.prevScrollPosition);
    $('#dynamicLoad').fadeOut(function(){
      $('#dynamicLoad').remove();
      $('body').off('touchmove', function(e) {e.preventDefault();});
    });
  });
}

var resize;

$(window).on('resize', function(){
  clearTimeout(resize);

  resize = setTimeout(function(){
    if ($(this).hasClass('dynamicLoad')) {
      adjustOffset();
    }
  }, 50);

  if (window.innerWidth < 670) {
    if ($('#sort-by').data('value') === 'phase') {
      $($('#sort-by').find('span.date')).removeClass('hidden').siblings('span').addClass('hidden');
      $($('#sort-by').find('i')).removeClass('fa-sort-shapes-down-alt').addClass('fa-sort-shapes-up-alt');
      $('#sort-by').data('value', 'date');
      $('.alert').hide();
      $('.flex-grid.phase').removeClass('phase').addClass('date');
    }
  }
});

function adjustOffset() {
  if (window.innerWidth >= 860) {
    window.prevScrollPosition = window.pageYOffset;
    $('body').attr('style', ('margin-top:' + -window.pageYOffset + 'px;max-height:calc(100vh + ' + window.pageYOffset + 'px)'));
  } else {
    $('body').removeAttr('style');
  }
}

(function() {
  var VT_KEY = 'portfolio-vt-href';

  function clearTransitionNames() {
    document.querySelectorAll('.flex-grid figure').forEach(function(fig) {
      if (fig.style.viewTransitionName === 'card-expand') {
        fig.style.viewTransitionName = '';
      }
    });
  }

  function findCardFigureByHref(href) {
    if (!href) return null;
    var links = document.querySelectorAll('.flex-grid a[href]');
    for (var i = 0; i < links.length; i++) {
      var link = links[i];
      if (link.getAttribute('href') === href || link.href === href) {
        return link.querySelector('figure');
      }
    }
    return null;
  }

  document.addEventListener('click', function(event) {
    var link = event.target.closest('.flex-grid a[href]');
    if (!link || link.classList.contains('dynamicLoad') || link.hasAttribute('disabled')) {
      return;
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    clearTransitionNames();
    var fig = link.querySelector('figure');
    if (fig) {
      fig.style.viewTransitionName = 'card-expand';
    }
    try {
      sessionStorage.setItem(VT_KEY, link.href);
    } catch (e) {}
  });

  window.addEventListener('pageswap', function(event) {
    if (!event.viewTransition) return;
    var targetUrl = event.activation && event.activation.entry && event.activation.entry.url;
    if (!targetUrl) return;
    clearTransitionNames();
    var fig = findCardFigureByHref(targetUrl);
    if (fig) {
      fig.style.viewTransitionName = 'card-expand';
      try {
        sessionStorage.setItem(VT_KEY, targetUrl);
      } catch (e) {}
    }
  });

  window.addEventListener('pagereveal', function(event) {
    if (!event.viewTransition) return;
    var fromUrl = null;
    if (window.navigation && navigation.activation && navigation.activation.from) {
      fromUrl = navigation.activation.from.url;
    }
    if (!fromUrl) {
      try {
        fromUrl = sessionStorage.getItem(VT_KEY);
      } catch (e) {}
    }
    if (!fromUrl) return;
    var fig = findCardFigureByHref(fromUrl);
    if (!fig) return;
    clearTransitionNames();
    fig.style.viewTransitionName = 'card-expand';
    event.viewTransition.finished.finally(function() {
      clearTransitionNames();
    });
  });
})();
