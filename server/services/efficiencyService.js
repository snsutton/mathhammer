const bsDataService = require('./bsDataService');
const axios = require('axios');

class EfficiencyService {
  constructor() {
    this.metaCache = new Map();
  }

  async getUnitEfficiency(factionId, unitId) {
    const unit = await bsDataService.getUnit(factionId, unitId);
    if (!unit) {
      throw new Error('Unit not found');
    }

    // Calculate basic efficiency metrics
    const efficiency = {
      unit: unit,
      metrics: {
        pointsPerWound: unit.points / (unit.wounds || 1),
        totalEfficiency: this.calculateTotalEfficiency(unit),
        competitiveRating: await this.getCompetitiveRating(factionId, unitId)
      }
    };

    return efficiency;
  }

  calculateTotalEfficiency(unit) {
    // Basic efficiency calculation - can be expanded with more complex math
    const wounds = parseInt(unit.wounds) || 1;
    const toughness = parseInt(unit.toughness) || 1;
    const points = unit.points || 1;

    // Simple efficiency score: (wounds * toughness) / points
    return ((wounds * toughness) / points * 100).toFixed(2);
  }

  async getCompetitiveRating(factionId, unitId) {
    try {
      // Mock competitive data - in production, would scrape or use API from 40kstats
      const mockRatings = {
        'tactical-squad': { winRate: 0.52, usage: 0.78, tier: 'B+' },
        'captain': { winRate: 0.61, usage: 0.85, tier: 'A' },
        'dreadnought': { winRate: 0.48, usage: 0.45, tier: 'C+' }
      };

      return mockRatings[unitId] || { winRate: 0.5, usage: 0.3, tier: 'C' };
    } catch (error) {
      return { winRate: 0.5, usage: 0.3, tier: 'Unknown' };
    }
  }

  async analyzeArmyList(armyList) {
    const analysis = {
      totalPoints: 0,
      units: [],
      efficiency: {
        overall: 0,
        categories: {}
      },
      recommendations: []
    };

    for (const armyUnit of armyList) {
      const unit = await bsDataService.getUnit(armyUnit.faction, armyUnit.unitId);
      if (unit) {
        const efficiency = await this.getUnitEfficiency(armyUnit.faction, armyUnit.unitId);
        analysis.totalPoints += unit.points * (armyUnit.quantity || 1);
        analysis.units.push({
          ...unit,
          quantity: armyUnit.quantity || 1,
          efficiency: efficiency.metrics
        });
      }
    }

    // Calculate overall efficiency
    analysis.efficiency.overall = this.calculateArmyEfficiency(analysis.units);

    // Generate recommendations
    analysis.recommendations = this.generateRecommendations(analysis);

    return analysis;
  }

  calculateArmyEfficiency(units) {
    if (units.length === 0) return 0;

    const totalEfficiency = units.reduce((sum, unit) => {
      return sum + (parseFloat(unit.efficiency.totalEfficiency) * unit.quantity);
    }, 0);

    return (totalEfficiency / units.length).toFixed(2);
  }

  generateRecommendations(analysis) {
    const recommendations = [];

    // Check for low-efficiency units
    const lowEfficiencyUnits = analysis.units.filter(unit =>
      parseFloat(unit.efficiency.totalEfficiency) < 15
    );

    if (lowEfficiencyUnits.length > 0) {
      recommendations.push({
        type: 'efficiency',
        message: `Consider replacing low-efficiency units: ${lowEfficiencyUnits.map(u => u.name).join(', ')}`,
        priority: 'medium'
      });
    }

    // Check point distribution
    if (analysis.totalPoints > 2000) {
      recommendations.push({
        type: 'points',
        message: 'Army exceeds standard 2000pt limit',
        priority: 'high'
      });
    }

    return recommendations;
  }

  async getMetaComparison(factionId) {
    // Mock meta data - would integrate with 40kstats API in production
    const metaData = {
      faction: factionId,
      currentMeta: {
        winRate: 0.52,
        popularity: 0.15,
        avgPlacement: 4.2
      },
      trending: {
        winRateChange: '+2.3%',
        popularityChange: '-1.1%'
      },
      topUnits: [
        { name: 'Captain', usage: 0.89, winRate: 0.61 },
        { name: 'Tactical Squad', usage: 0.78, winRate: 0.52 }
      ]
    };

    return metaData;
  }
}

module.exports = new EfficiencyService();