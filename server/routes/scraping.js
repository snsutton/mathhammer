const express = require('express');
const router = express.Router();
const dataScrapingService = require('../services/dataScrapingService');

// GET /api/scraping/status - Check last scrape times and data freshness
router.get('/status', async (req, res) => {
  try {
    const status = {
      bsDataFactions: null,
      goonhammerStats: null,
      dataDirectory: dataScrapingService.dataDir
    };

    // Check BSData faction data
    const factionData = await dataScrapingService.loadFromFile('bsdata-factions.json');
    if (factionData) {
      status.bsDataFactions = {
        lastUpdated: factionData.lastUpdated || factionData[0]?.lastUpdated,
        factionCount: Array.isArray(factionData) ? factionData.length : factionData.length,
        isFresh: factionData.lastUpdated ?
          dataScrapingService.isDataFresh(factionData.lastUpdated, 24) : false
      };
    }

    // Check Goonhammer data
    const goonhammerData = await dataScrapingService.loadFromFile('goonhammer-stats.json');
    if (goonhammerData) {
      status.goonhammerStats = {
        lastUpdated: goonhammerData.lastUpdated,
        hasData: !!goonhammerData.stats,
        isFresh: dataScrapingService.isDataFresh(goonhammerData.lastUpdated, 24)
      };
    }

    res.json(status);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/scraping/bsdata - Scrape BSData factions and units
router.post('/bsdata', async (req, res) => {
  try {
    const result = await dataScrapingService.scrapeBSDataFactions();

    res.json({
      success: true,
      message: `Scraped ${result.length} factions from BSData`,
      factions: result.length,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// POST /api/scraping/units - Scrape unit data for all factions
router.post('/units', async (req, res) => {
  try {
    const result = await dataScrapingService.scrapeAllUnits();

    res.json({
      success: true,
      message: result.message,
      factions: result.factions,
      errors: result.errors,
      total: result.total,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// POST /api/scraping/units/:factionId - Scrape unit data for a specific faction
router.post('/units/:factionId', async (req, res) => {
  try {
    const { factionId } = req.params;

    // Load factions to find the file name
    const factions = await dataScrapingService.loadFromFile('bsdata-factions.json');
    const faction = factions?.find(f => f.id === factionId);

    if (!faction) {
      return res.status(404).json({
        success: false,
        error: `Faction '${factionId}' not found. Use /api/units/factions to see available factions.`
      });
    }

    const units = await dataScrapingService.scrapeBSDataUnits(faction.file);

    res.json({
      success: true,
      message: `Successfully scraped ${units.length} units for ${faction.name}`,
      faction: faction.name,
      units: units.length,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// POST /api/scraping/goonhammer - Scrape Goonhammer competitive data (sourced from Best Coast Pairings)
router.post('/goonhammer', async (req, res) => {
  try {
    const result = await dataScrapingService.scrapeGoonhammerStats();

    res.json({
      success: true,
      message: 'Successfully scraped Goonhammer competitive data (sourced from Best Coast Pairings)',
      dataTypes: Object.keys(result),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// POST /api/scraping/all - Perform full data scrape
router.post('/all', async (req, res) => {
  try {
    const result = await dataScrapingService.scrapeAllData();

    res.json({
      success: true,
      message: 'Full data scrape completed successfully',
      result: result,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// GET /api/scraping/data/:type - Retrieve scraped data
router.get('/data/:type', async (req, res) => {
  try {
    const { type } = req.params;
    let filename;

    switch (type) {
      case 'factions':
        filename = 'bsdata-factions.json';
        break;
      case 'goonhammer':
        filename = 'goonhammer-stats.json';
        break;
      default:
        return res.status(400).json({ error: 'Invalid data type. Use: factions, goonhammer' });
    }

    const data = await dataScrapingService.loadFromFile(filename);
    if (!data) {
      return res.status(404).json({ error: 'Data not found. Try scraping first.' });
    }

    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/scraping/units/:factionId - Get scraped units for a faction
router.get('/units/:factionId', async (req, res) => {
  try {
    const { factionId } = req.params;
    const filename = `units-${factionId}.json`;

    const data = await dataScrapingService.loadFromFile(filename);
    if (!data) {
      return res.status(404).json({
        error: `No scraped unit data found for faction: ${factionId}`
      });
    }

    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;