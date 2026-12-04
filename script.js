const form = document.getElementById('form');
const search = document.getElementById('search');
const result = document.getElementById('result');
const more = document.getElementById('more');

const apiURL = 'https://api.lyrics.ovh';
let latestRequest = 0;

function showMessage(message) {
  const paragraph = document.createElement('p');
  paragraph.textContent = message;
  result.replaceChildren(paragraph);
  more.replaceChildren();
}

let songObserver;

async function getMoreSongs(url) {
  const request = ++latestRequest;
  songObserver?.disconnect();
  showMessage('Loading songs...');

  try {
    const response = await fetch(url.replace(/^http:/i, 'https:'));
    if (!response.ok) throw new Error();

    const data = await response.json();
    if (request === latestRequest) showDataSafe(data);
  } catch {
    if (request === latestRequest) {
      showMessage('Could not load songs. Please try again.');
    }
  }
}

function addPageButton(label, url) {
  if (!url) return;

  const button = document.createElement('button');
  button.className = 'btn';
  button.textContent = label;
  button.addEventListener('click', () => getMoreSongs(url));
  more.append(button);
}

// Fade each row in once, as it enters the viewport.
function watchSongs(list) {
  if (!('IntersectionObserver' in window)) return;

  songObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('song-appear');
        observer.unobserve(entry.target);
      }
    }
  });

  for (const item of list.children) {
    songObserver.observe(item);
  }
}

function makeSongRow(song, index) {
  const item = document.createElement('li');
  const label = document.createElement('span');
  const artist = document.createElement('strong');

  artist.textContent = song.artist.name;
  label.append(artist, ` - ${song.title}`);

  const panel = document.createElement('div');
  panel.className = 'lyrics-panel';
  panel.id = `lyrics-${index}`;
  panel.inert = true;

  const clip = document.createElement('div');
  clip.className = 'lyrics-clip';

  const lyrics = document.createElement('div');
  lyrics.className = 'lyrics';
  lyrics.setAttribute('aria-live', 'polite');

  clip.append(lyrics);
  panel.append(clip);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn';
  button.textContent = 'Get Lyrics';
  button.setAttribute('aria-controls', panel.id);
  button.setAttribute('aria-expanded', 'false');

  let loading = false;
  let loaded = false;

  button.addEventListener('click', async () => {
    const opening = button.getAttribute('aria-expanded') === 'false';

    button.setAttribute('aria-expanded', String(opening));
    button.textContent = opening ? 'Hide Lyrics' : 'Get Lyrics';
    panel.inert = !opening;

    if (!opening || loading || loaded) return;

    loading = true;
    lyrics.textContent = 'Loading lyrics...';

    try {
      const name = encodeURIComponent(song.artist.name);
      const title = encodeURIComponent(song.title);
      const response = await fetch(`${apiURL}/v1/${name}/${title}`);

      if (response.status === 404) {
        lyrics.textContent = 'No lyrics found for this song.';
      } else {
        if (!response.ok) throw new Error();

        const data = await response.json();
        lyrics.textContent = data.lyrics?.trim() || 'No lyrics found for this song.';
      }

      loaded = true;
    } catch {
      lyrics.textContent = 'Could not load lyrics. Close and reopen to try again.';
    } finally {
      loading = false;
    }
  });

  item.append(label, button, panel);
  return item;
}

function showDataSafe(data) {
  if (!data.data.length) {
    showMessage('No songs found.');
    return;
  }

  const list = document.createElement('ul');
  list.className = 'songs';

  data.data.forEach((song, index) => {
    list.append(makeSongRow(song, index));
  });

  result.replaceChildren(list);
  watchSongs(list);

  addPageButton('Prev', data.prev);
  addPageButton('Next', data.next);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const term = search.value.trim();

  if (!term) {
    alert('Please type in a search term');
    search.focus();
    return;
  }

  getMoreSongs(`${apiURL}/suggest/${encodeURIComponent(term)}`);
});