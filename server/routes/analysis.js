const express = require('express');
const router = express.Router();
const efficiencyService = require('../services/efficiencyService');

// POST /api/analysis/army-list - Analyze an army list
router.post('/army-list', async (req, res) => {
  try {
    const { armyList } = req.body;
    if (!armyList || !Array.isArray(armyList)) {
      return res.status(400).json({ error: 'Invalid army list format' });
    }

    const analysis = await efficiencyService.analyzeArmyList(armyList);
    res.json(analysis);
  } catch (error) {
    res.status(500).json({ error: 'Failed to analyze army list' });
  }
});

// GET /api/analysis/unit-efficiency/:faction/:unitId - Get unit efficiency metrics
router.get('/unit-efficiency/:faction/:unitId', async (req, res) => {
  try {
    const { faction, unitId } = req.params;
    const efficiency = await efficiencyService.getUnitEfficiency(faction, unitId);
    res.json(efficiency);
  } catch (error) {
    res.status(500).json({ error: 'Failed to calculate unit efficiency' });
  }
});

// GET /api/analysis/meta-comparison/:faction - Get faction meta performance
router.get('/meta-comparison/:faction', async (req, res) => {
  try {
    const { faction } = req.params;
    const metaData = await efficiencyService.getMetaComparison(faction);
    res.json(metaData);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch meta comparison data' });
  }
});

module.exports = router;