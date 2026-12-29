async function selectItem(i) {
  document.getElementById('p-title').textContent = i.name;
  var epBox = document.getElementById('ep-list');
  epBox.style.display = 'none';
  epBox.innerHTML = '';

  if (tab === 'live') return play(cfg.url + '/live/' + cfg.user + '/' + cfg.pass + '/' + i.stream_id + '.ts', true);
  if (tab === 'vod') return play(cfg.url + '/movie/' + cfg.user + '/' + cfg.pass + '/' + i.stream_id + '.' + (i.container_extension || 'mp4'), false);

  if (tab === 'series') {
    document.getElementById('p-desc').textContent = 'Buscando episódios...';
    try {
      var res = await fetch(cfg.url + '/player_api.php?username=' + encodeURIComponent(cfg.user) + '&password=' + encodeURIComponent(cfg.pass) + '&action=get_series_info&series_id=' + i.series_id);
      var data = await res.json();
      var rawEps = data.episodes;

      if (!rawEps) {
        document.getElementById('p-desc').textContent = 'Servidor não retornou episódios para esta série.';
        return;
      }

      epBox.style.display = 'block';
      var count = 0;

      // Extrai todos os episódios seja Array, Objeto por temporada ou lista aninhada
      var listToRender = [];
      if (Array.isArray(rawEps)) {
        rawEps.forEach(function(item) {
          if (Array.isArray(item)) listToRender = listToRender.concat(item);
          else if (item && item.id) listToRender.push(item);
        });
      } else if (typeof rawEps === 'object') {
        Object.keys(rawEps).forEach(function(seasonKey) {
          var seasonItems = rawEps[seasonKey];
          if (Array.isArray(seasonItems)) {
            seasonItems.forEach(function(ep) {
              ep._season = seasonKey;
              listToRender.push(ep);
            });
          } else if (seasonItems && typeof seasonItems === 'object') {
            Object.values(seasonItems).forEach(function(ep) {
              ep._season = seasonKey;
              listToRender.push(ep);
            });
          }
        });
      }

      listToRender.forEach(function(ep) {
        if (!ep || !ep.id) return;
        count++;
        var b = document.createElement('button');
        b.className = 'ep';
        var sNum = ep._season || ep.season || '1';
        var eNum = ep.episode_num || count;
        b.textContent = 'T' + sNum + ' E' + eNum + ' - ' + (ep.title || 'Episódio ' + eNum);
        b.onclick = function() {
          var ext = ep.container_extension || 'mp4';
          document.getElementById('p-title').textContent = i.name + ' - T' + sNum + 'E' + eNum;
          play(cfg.url + '/series/' + cfg.user + '/' + cfg.pass + '/' + ep.id + '.' + ext, false);
        };
        epBox.appendChild(b);
      });

      document.getElementById('p-desc').textContent = count > 0 ? 'Episódios (' + count + '):' : 'Nenhum episódio encontrado.';
    } catch (e) {
      document.getElementById('p-desc').textContent = 'Erro ao ler episódios: ' + e.message;
    }
  }
}

