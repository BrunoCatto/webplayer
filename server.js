const express = require('express');
const http = require('http');
const https = require('https');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname)));

app.get('/proxy', (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl) return res.status(400).send('URL obrigatoria');

  function fetchStream(currentUrl, redirects) {
    if (redirects > 5) return res.status(502).send('Muitos redirecionamentos');

    let parsedUrl;
    try {
      parsedUrl = new URL(currentUrl);
    } catch (e) {
      return res.status(400).send('URL invalida');
    }

    const lib = parsedUrl.protocol === 'https:' ? https : http;
    const options = {
      headers: {
        'User-Agent': 'IPTVSmartersPro',
        'Accept': '*/*'
      }
    };

    lib.get(currentUrl, options, (proxyRes) => {
      const code = proxyRes.statusCode;
      if ((code === 301 || code === 302 || code === 307 || code === 308) && proxyRes.headers.location) {
        const nextUrl = new URL(proxyRes.headers.location, currentUrl).toString();
        return fetchStream(nextUrl, redirects + 1);
      }

      res.setHeader('Access-Control-Allow-Origin', '*');
      if (proxyRes.headers['content-type']) {
        res.setHeader('Content-Type', proxyRes.headers['content-type']);
      }

      res.status(code || 200);
      proxyRes.pipe(res);

      req.on('close', () => {
        proxyRes.destroy();
      });
    }).on('error', (err) => {
      if (!res.headersSent) res.status(500).send(err.message);
    });
  }

  fetchStream(targetUrl, 0);
});

app.listen(PORT, () => {
  console.log('Servidor IPTV ativo na porta ' + PORT);
});
