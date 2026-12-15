function mediaUrl(path) {
  return '/media/' + (path || '').split('/').map(encodeURIComponent).join('/');
}

function imageThumbUrl(path) {
  return '/api/media/thumb?path=' + encodeURIComponent(path || '');
}

function imageSourceHost(item) {
  try { return new URL(item.source_url).hostname; }
  catch { return item.source_url ? '来源链接' : '本地导入'; }
}

function watchImageLibrary(getState, onChange) {
  let pending = false;
  async function refresh() {
    const state = getState();
    if (!state || document.hidden || pending) return;
    pending = true;
    try {
      let status = await fetch('/api/images/sync_state').then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      });
      if (state.image_sync?.revision !== status.revision) {
        status = await fetch('/api/images/library').then(response => {
          if (!response.ok) throw new Error();
          return response.json();
        });
      }
      if (getState() !== state) return;
      if (status.images) state.inspirations = status.images;
      const {images, ...sync} = status;
      if (images || JSON.stringify(state.image_sync) !== JSON.stringify(sync)) {
        state.image_sync = sync;
        onChange(state, Boolean(images));
      }
    } catch {
      // The next poll handles a temporary server restart.
    } finally {
      pending = false;
    }
  }
  setInterval(refresh, 4000);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('focus', refresh);
}
