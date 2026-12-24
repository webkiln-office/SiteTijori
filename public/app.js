const $ = (id) => document.getElementById(id);
const socket = io();
const token = Math.random().toString(36).slice(2) + Date.now().toString(36);
let files = 0;

function finish(text, failed) {
  $('vault').classList.remove('busy');
  $('go').disabled = false;
  $('cancel').hidden = true;
  $('message').textContent = text;
  $('message').classList.toggle('error', !!failed);
  $('log').textContent = '';
}

function recent() {
  try { return JSON.parse(localStorage.getItem('recent')) || []; } catch (err) { return []; }
}

function showRecent() {
  const names = recent();
  $('history').hidden = !names.length;
  $('list').replaceChildren(...names.map((name) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = '/sites/' + encodeURIComponent(name) + '.zip';
    a.download = '';
    a.textContent = name + '.zip';
    li.append(a);
    return li;
  }));
}

function remember(name) {
  try { localStorage.setItem('recent', JSON.stringify([name, ...recent()].slice(0, 5))); } catch (err) {}
  showRecent();
}

showRecent();

socket.on(token, (event) => {
  if (!$('go').disabled) return;
  if (event.error) return finish(event.error, true);
  if (event.progress === 'Completed') {
    finish('Your website is ready. Script files found: ' + (event.scripts || 0));
    remember(event.file);
    $('save').href = '/sites/' + encodeURIComponent(event.file) + '.zip';
    $('save').hidden = false;
  } else if (event.progress === 'Converting') {
    $('message').textContent = 'Packing your ZIP…';
  } else {
    files += (event.progress.match(/200 OK/g) || []).length;
    $('count').textContent = files;
    // textContent keeps text from the remote site from running as HTML.
    $('log').textContent = event.progress.trim().split('\n').pop();
  }
});

socket.on('disconnect', () => {
  if ($('go').disabled) finish('Connection lost. Please try again.', true);
});

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const website = $('website').value.trim();
  if (!website) return;
  if (!socket.connected) return finish('Not connected to the server yet. Try again in a moment.', true);
  files = 0;
  $('count').textContent = '0';
  $('save').hidden = true;
  finish('Saving the website…');
  $('go').disabled = true;
  $('cancel').hidden = false;
  $('vault').classList.add('busy');
  socket.emit('request', { token, website, single: $('single').checked });
});

$('cancel').addEventListener('click', () => {
  socket.emit('cancel');
  finish('Download cancelled.');
});

$('clear').addEventListener('click', () => {
  try { localStorage.removeItem('recent'); } catch (err) {}
  showRecent();
});
