// index/app.js
const express = require('express');
const fs = require('fs');
const path = require('path');
const set = require('./setup/settings');
const chalk = require('chalk');

(async () => {
  const app = express();
  const PORT = process.env.PORT || 5000;
  const HOST = '0.0.0.0';

  const logger = {
    info: (message) => console.log(chalk.dim.blue('•') + chalk.dim(' info  - ') + message),
    ready: (message) => console.log(chalk.dim.green('•') + chalk.dim(' ready - ') + message),
    warn: (message) => console.log(chalk.dim.yellow('•') + chalk.dim(' warn  - ') + message),
    error: (message) => console.log(chalk.dim.red('•') + chalk.dim(' error - ') + message),
    event: (message) => console.log(chalk.dim.cyan('•') + chalk.dim(' event - ') + message),
  };

  app.set('trust proxy', true);
  app.set('json spaces', 2);

  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use('/', express.static(path.join(__dirname, 'docs')));

  // API Key validation middleware
  const getApiKeys = () => {
    const keysPath = path.join(__dirname, 'setup', 'keys.json');
    try {
      if (fs.existsSync(keysPath)) {
        return JSON.parse(fs.readFileSync(keysPath, 'utf8'));
      }
    } catch (err) {
      logger.warn(`Failed to load API keys: ${err.message}`);
    }
    return [];
  };

  const validateApiKey = (req, res, next) => {
    const apiKey = req.headers['x-api-key'] || req.query.api_key;
    
    if (!apiKey) {
      return res.status(401).json({
        success: false,
        error: 'ต้องการ API Key - ใช้ header x-api-key หรือ query parameter api_key'
      });
    }

    const keys = getApiKeys();
    const keyExists = keys.some(k => k.key === apiKey);

    if (!keyExists) {
      return res.status(403).json({
        success: false,
        error: 'API Key ไม่ถูกต้อง - สร้างคีย์ใหม่ที่ /generatekey'
      });
    }

    next();
  };

  // Middleware to record request start time
  app.use((req, res, next) => {
    req.startTime = Date.now();
    next();
  });

  logger.info('Starting server initialization...');

  // Middleware to automatically attach creator info, timestamp, and responseTime to all JSON responses
  app.use((req, res, next) => {
    const originalJson = res.json;
    res.json = function (data) {
      const now = new Date();
      const timestamp = now.toISOString();
      const responseTime = (Date.now() - req.startTime) + 'ms';

      if (data && typeof data === 'object') {
        const responseData = {
          operator: set.operator || '',
          timestamp: timestamp,
          responseTime: responseTime,
          ...data,
        };
        return originalJson.call(this, responseData);
      }
      return originalJson.call(this, data);
    };
    next();
  });

  String.prototype.capitalize = function () {
    return this.charAt(0).toUpperCase() + this.slice(1);
  };

  function loadEndpointsFromDirectory(directory, categoryPath = '') {
    let endpoints = [];
    const fullPath = path.join(__dirname, directory);

    if (!fs.existsSync(fullPath)) {
      logger.warn(`Directory not found: ${fullPath}`);
      return endpoints;
    }

    logger.info(`Scanning directory: ${directory}...`);
    for (const item of fs.readdirSync(fullPath)) {
      const itemPath = path.join(fullPath, item);
      const stats = fs.statSync(itemPath);

      if (stats.isDirectory()) {
        const subCategory = categoryPath ? `${categoryPath}/${item}` : item;
        logger.info(`Found subdirectory: ${item}`);
        endpoints = endpoints.concat(
          loadEndpointsFromDirectory(path.join(directory, item), subCategory)
        );
      } else if (stats.isFile() && item.endsWith('.js')) {
        try {
          const mod = require(itemPath);
          if (mod && typeof mod.onStart === 'function') {
            const name = item.replace('.js', '');
            const cat = mod.meta.category || (categoryPath || 'other');
            const catSlug = cat.toLowerCase().replace(/[\ /]/g, '-');
            const route = `/${catSlug}/${name}`;

            app.all(route, validateApiKey, async (req, res, next) => {
              try {
                await mod.onStart({ req, res });
              } catch (err) {
                next(err);
              }
            });

            let displayPath = route;
            if (mod.meta.params && Array.isArray(mod.meta.params)) {
              displayPath += '?' + mod.meta.params.map(p => `${p.name}=`).join('&');
            }

            let bucket = endpoints.find(e => e.name === cat);
            if (!bucket) {
              bucket = { name: cat, items: [] };
              endpoints.push(bucket);
            }

            const methods = Array.isArray(mod.meta.method)
              ? mod.meta.method.map(m => m.toUpperCase())
              : [mod.meta.method?.toUpperCase() || 'GET'];

            bucket.items.push({
              ...mod.meta,
              path: displayPath,
              methods: methods
            });

            logger.ready(
              `${chalk.green(route)} ${chalk.dim('(')}${chalk.cyan(cat)}${chalk.dim(')')}`
            );
          }
        } catch (error) {
          logger.error(`Failed to load module ${itemPath}: ${error.message}`);
        }
      }
    }
    return endpoints;
  }

  app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'docs', 'intro.html'));
  });

  app.get('/generatekey', (req, res) => {
    res.sendFile(path.join(__dirname, 'docs', 'generatekey.html'));
  });

  app.post('/api/generate-key', (req, res) => {
    const { name } = req.body;
    const keysPath = path.join(__dirname, 'setup', 'keys.json');
    
    let keys = getApiKeys();
    
    // Get client IP
    const clientIp = req.ip || req.connection.remoteAddress || 'unknown';
    
    // Generate random API key with APICODECS prefix
    const randomString = require('crypto').randomBytes(16).toString('hex').toUpperCase().substring(0, 20);
    const apiKey = 'APICODECS-' + randomString;
    
    const newKey = {
      id: Date.now(),
      name: name || 'Unnamed Key',
      key: apiKey,
      createdAt: new Date().toISOString(),
      lastUsed: null,
      ip: clientIp
    };
    
    keys.push(newKey);
    
    try {
      fs.writeFileSync(keysPath, JSON.stringify(keys, null, 2));
      logger.ready(`New API key generated: ${name || 'Unnamed'} (IP: ${clientIp})`);
      res.json({
        success: true,
        key: apiKey,
        name: newKey.name,
        createdAt: newKey.createdAt,
        ip: clientIp
      });
    } catch (err) {
      logger.error(`Failed to save API key: ${err.message}`);
      res.status(500).json({
        success: false,
        error: 'ไม่สามารถบันทึกคีย์ได้'
      });
    }
  });

  app.post('/api/retrieve-keys-by-ip', (req, res) => {
    const clientIp = req.ip || req.connection.remoteAddress || 'unknown';
    let keys = getApiKeys();
    const userKeys = keys.filter(k => k.ip === clientIp);
    
    res.json({
      success: true,
      ip: clientIp,
      keys: userKeys.map(k => ({
        name: k.name,
        key: k.key,
        createdAt: k.createdAt
      }))
    });
  });

  app.get('/api/health', (req, res) => {
    res.json({
      success: true,
      status: 'healthy',
      timestamp: new Date().toISOString()
    });
  });

  app.get('/docs', (req, res) => {
    res.sendFile(path.join(__dirname, 'docs', 'docs.html'));
  });

  logger.info('Loading API endpoints...');
  const allEndpoints = loadEndpointsFromDirectory('api');
  logger.ready(
    `Loaded ${allEndpoints.reduce((t, c) => t + c.items.length, 0)} endpoints`
  );

  app.get('/endpoints', (req, res) => {
    const total = allEndpoints.reduce((t, c) => t + c.items.length, 0);
    res.json({ status: true, count: total, endpoints: allEndpoints });
  });

  app.get('/category/:category', (req, res) => {
    res.sendFile(path.join(__dirname, 'docs', 'category.html'));
  });

  app.get('/set', (req, res) => {
    const notifPath = path.join(__dirname, 'setup', 'notif.json');
    let notifications = [];
    try {
      notifications = JSON.parse(fs.readFileSync(notifPath, 'utf8'));
    } catch (err) {
      logger.error(`Failed to load notifications: ${err.message}`);
    }
    res.json({ status: true, ...set, notification: notifications });
  });

  app.get('/notifications', (req, res) => {
    const notifPath = path.join(__dirname, 'setup', 'notif.json');
    let notifications = [];
    try {
      notifications = JSON.parse(fs.readFileSync(notifPath, 'utf8'));
    } catch (err) {
      logger.error(`Failed to load notifications: ${err.message}`);
      notifications = [];
    }
    res.json({ notifications });
  });

  app.post('/api/notification', async (req, res) => {
    if (req.headers.authorization !== `${set.key}`) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { message, clear, firstName } = req.body;

    const notifPath = path.join(__dirname, 'setup', 'notif.json');
    let notifications = [];
    if (fs.existsSync(notifPath)) {
      try {
        notifications = JSON.parse(fs.readFileSync(notifPath, 'utf8'));
      } catch (err) {
        // Invalid JSON, start fresh
      }
    }

    if (clear) {
      notifications = [];
      fs.writeFileSync(notifPath, JSON.stringify(notifications, null, 2));
      return res.json({ success: true, cleared: true });
    }

    if (!message) {
      return res.status(400).json({ error: 'Missing message' });
    }

    const newNotif = {
      id: Date.now(),
      title: `From Developer ${firstName || ''}`.trim(),
      message: message.trim(),
      createdAt: Date.now()
    };

    notifications.push(newNotif);
    fs.writeFileSync(notifPath, JSON.stringify(notifications, null, 2));

    res.json({ success: true });
  });

  app.use((req, res) => {
    logger.info(`404: ${req.method} ${req.path}`);
    res.status(404).sendFile(path.join(__dirname, 'docs', 'err', '404.html'));
  });

  app.use((err, req, res, next) => {
    logger.error(`500: ${err.message}`);
    res.status(500).sendFile(path.join(__dirname, 'docs', 'err', '500.html'));
  });

  app.listen(PORT, HOST, () => {
    logger.ready(`Server started successfully`);
    logger.info(`Local:   ${chalk.cyan(`http://localhost:${PORT}`)}`);

    try {
      const { networkInterfaces } = require('os');
      const nets = networkInterfaces();
      for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
          if (net.family === 'IPv4' && !net.internal) {
            logger.info(
              `Network: ${chalk.cyan(`http://${net.address}:${PORT}`)}`
            );
          }
        }
      }
    } catch (error) {
      logger.warn(`Cannot detect network interfaces: ${error.message}`);
    }

    logger.info(`${chalk.dim('Ready for connections')}`);
  });

  module.exports = app;
})();