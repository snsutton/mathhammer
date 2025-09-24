const express = require('express');
const router = express.Router();
const bsDataService = require('../services/bsDataService');

// GET /api/units/factions - Get all available factions
router.get('/factions', async (req, res) => {
  try {
    const factions = await bsDataService.getFactions();

    // Format the response with additional metadata
    const response = {
      success: true,
      count: factions.length,
      message: `Found ${factions.length} available factions`,
      factions: factions.map((faction, index) => ({
        index: index + 1,
        id: faction.id,
        name: faction.name,
        file: faction.file,
        endpoint: `/api/units/${faction.id}`
      })),
      usage: {
        "Get units for faction": "curl http://localhost:3001/api/units/{faction-id}",
        "Example": "curl http://localhost:3001/api/units/imperium-space-marines"
      }
    };

    res.json(response);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch factions',
      message: error.message
    });
  }
});

// GET /api/units/:faction - Get all units for a faction
router.get('/:faction', async (req, res) => {
  try {
    const { faction } = req.params;
    const units = await bsDataService.getUnitsForFaction(faction);
    res.json(units);
  } catch (error) {
    res.status(500).json({ error: `Failed to fetch units for faction: ${req.params.faction}` });
  }
});

// GET /api/units/:faction/:unitId - Get specific unit details
router.get('/:faction/:unitId', async (req, res) => {
  try {
    const { faction, unitId } = req.params;
    const unit = await bsDataService.getUnit(faction, unitId);
    if (!unit) {
      return res.status(404).json({ error: 'Unit not found' });
    }
    res.json(unit);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch unit details' });
  }
});

module.exports = router;