(function () {
  'use strict';

  var CDN = 'https://cdn.jsdelivr.net/gh/JustinRijsdijk/modern-fin-theme@main';
  var ACCENTS = {
    violet: '#B57BD6',
    blue: '#00A4DC',
    coral: '#FF8A65',
    green: '#4ADE80'
  };

  var snippet = document.getElementById('snippet');
  var lite = document.getElementById('lite');
  var copyBtn = document.getElementById('copy');
  var status = document.getElementById('copy-status');

  function selectedAccent() {
    var checked = document.querySelector('input[name="accent"]:checked');
    return checked ? checked.value : 'violet';
  }

  function buildSnippet(accent, useLite) {
    var lines = ['@import url("' + CDN + '/modern-fin.css");'];
    if (accent !== 'violet') {
      lines.push('@import url("' + CDN + '/styles/modern-fin-' + accent + '.css");');
    }
    if (useLite) {
      lines.push('@import url("' + CDN + '/styles/modern-fin-lite.css");');
    }
    return lines.join('\n');
  }

  function render() {
    var accent = selectedAccent();
    snippet.textContent = buildSnippet(accent, lite.checked);
    document.documentElement.style.setProperty('--accent', ACCENTS[accent] || ACCENTS.violet);
    status.textContent = '';
  }

  function copy() {
    var text = snippet.textContent;
    var done = function () { status.textContent = 'Copied to clipboard.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        status.textContent = 'Copy failed. Select the text and copy it manually.';
      });
      return;
    }
    var range = document.createRange();
    range.selectNodeContents(snippet);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    try { document.execCommand('copy'); done(); } catch (e) { status.textContent = 'Press Ctrl+C to copy.'; }
  }

  document.querySelectorAll('input[name="accent"]').forEach(function (input) {
    input.addEventListener('change', render);
  });
  lite.addEventListener('change', render);
  copyBtn.addEventListener('click', copy);

  render();

  if (typeof module !== 'undefined') {
    module.exports = { buildSnippet: buildSnippet };
  }
})();
