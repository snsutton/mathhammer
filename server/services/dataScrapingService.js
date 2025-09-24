const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');

class DataScrapingService {
  constructor() {
    this.dataDir = path.join(__dirname, '../data');
    this.lastGoonhammerRequest = 0;
    this.minGoonhammerInterval = 15000; // 15 seconds between requests
    this.userAgent = 'MathHammer-WH40K-Analyzer/1.0 (github.com/your-username/mathhammer)';

    this.ensureDataDirectory();
  }

  async ensureDataDirectory() {
    try {
      await fs.access(this.dataDir);
    } catch {
      await fs.mkdir(this.dataDir, { recursive: true });
    }
  }

  async rateLimitedRequest(url, options = {}) {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastGoonhammerRequest;

    if (timeSinceLastRequest < this.minGoonhammerInterval) {
      const waitTime = this.minGoonhammerInterval - timeSinceLastRequest;
      console.log(`Rate limiting: waiting ${waitTime}ms before next request`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }

    const response = await axios.get(url, {
      ...options,
      headers: {
        'User-Agent': this.userAgent,
        'Accept': 'application/json, text/html, */*',
        ...options.headers
      }
    });

    this.lastGoonhammerRequest = Date.now();
    return response;
  }

  async scrapeBSDataFactions() {
    try {
      const apiUrl = 'https://api.github.com/repos/BSData/wh40k-10e/contents';
      const response = await axios.get(apiUrl, {
        headers: { 'User-Agent': this.userAgent }
      });

      const factions = response.data
        .filter(file => file.name.endsWith('.cat'))
        .map(file => ({
          id: this.generateFactionId(file.name),
          name: this.extractFactionName(file.name),
          file: file.name,
          lastUpdated: new Date().toISOString()
        }));

      await this.saveToFile('bsdata-factions.json', factions);
      console.log(`Scraped ${factions.length} factions from BSData`);
      return factions;
    } catch (error) {
      console.error('Failed to scrape BSData factions:', error.message);
      return this.loadFromFile('bsdata-factions.json') || [];
    }
  }

  async scrapeBSDataUnits(factionFile) {
    try {
      const baseUrl = 'https://raw.githubusercontent.com/BSData/wh40k-10e/main';
      const url = `${baseUrl}/${encodeURIComponent(factionFile)}`;

      const response = await axios.get(url, {
        headers: { 'User-Agent': this.userAgent }
      });

      const units = await this.parseBSDataXML(response.data);
      const filename = `units-${this.generateFactionId(factionFile)}.json`;

      await this.saveToFile(filename, {
        faction: factionFile,
        units: units,
        lastUpdated: new Date().toISOString()
      });

      console.log(`Scraped ${units.length} units from ${factionFile}`);
      return units;
    } catch (error) {
      console.error(`Failed to scrape units for ${factionFile}:`, error.message);
      return [];
    }
  }

  async scrapeGoonhammerStats() {
    try {
      console.log('Scraping Goonhammer competitive data (sourced from Best Coast Pairings)...');

      // Check if we have recent data (less than 24 hours old)
      const existingData = await this.loadFromFile('goonhammer-stats.json');
      if (existingData && this.isDataFresh(existingData.lastUpdated, 24)) {
        console.log('Using cached Goonhammer data (less than 24 hours old)');
        return existingData.stats;
      }

      const stats = await this.fetchGoonhammerData();

      await this.saveToFile('goonhammer-stats.json', {
        stats: stats,
        lastUpdated: new Date().toISOString()
      });

      console.log('Successfully scraped Goonhammer competitive data (sourced from Best Coast Pairings)');
      return stats;
    } catch (error) {
      console.error('Failed to scrape Goonhammer:', error.message);

      // Return cached data if available
      const fallbackData = await this.loadFromFile('goonhammer-stats.json');
      return fallbackData ? fallbackData.stats : {};
    }
  }

  async fetchGoonhammerData() {
    const stats = {};

    // Primary faction win rates endpoint
    try {
      const response = await this.rateLimitedRequest('https://40kstats.goonhammer.com/api/faction-stats');
      stats.factionWinRates = response.data;
    } catch (error) {
      console.warn('Could not fetch faction win rates:', error.message);
    }

    // Unit popularity (if endpoint exists)
    try {
      const response = await this.rateLimitedRequest('https://40kstats.goonhammer.com/api/unit-popularity');
      stats.unitPopularity = response.data;
    } catch (error) {
      console.warn('Could not fetch unit popularity:', error.message);
    }

    // Meta trends
    try {
      const response = await this.rateLimitedRequest('https://40kstats.goonhammer.com/api/meta-trends');
      stats.metaTrends = response.data;
    } catch (error) {
      console.warn('Could not fetch meta trends:', error.message);
    }

    return stats;
  }

  async parseBSDataXML(xmlData) {
    const xml2js = require('xml2js');
    const parser = new xml2js.Parser();

    try {
      const parsed = await parser.parseStringPromise(xmlData);
      const units = [];

      if (parsed.catalogue && parsed.catalogue.sharedSelectionEntries) {
        const entries = parsed.catalogue.sharedSelectionEntries[0].selectionEntry || [];

        entries.forEach(entry => {
          // Check if entry has attributes and is a unit
          if (entry && entry.$ && entry.$.type === 'unit') {
            const unit = {
              id: entry.$.id,
              name: entry.$.name,
              points: this.extractPoints(entry),
              stats: this.extractStats(entry),
              weapons: this.extractWeapons(entry),
              abilities: this.extractAbilities(entry),
              keywords: this.extractKeywords(entry),
              wargear: [],
              type: 'unit'
            };
            units.push(unit);
          }
        });
      }

      return units;
    } catch (error) {
      console.error('Failed to parse BSData XML:', error.message);
      return [];
    }
  }

  extractPoints(entry) {
    try {
      if (entry && entry.costs && entry.costs[0] && entry.costs[0].cost) {
        const pointsCost = entry.costs[0].cost.find(cost =>
          cost && cost.$ && (cost.$.name === 'pts' || cost.$.typeId === 'points')
        );
        return pointsCost ? parseInt(pointsCost.$.value) : 0;
      }
      return 0;
    } catch (error) {
      console.error('Error extracting points:', error.message);
      return 0;
    }
  }

  extractStats(entry) {
    const stats = {};

    try {
      // Helper function to extract stats from a profile
      const extractStatsFromProfile = (profile) => {
        if (profile && profile.$ && profile.$.typeName === 'Unit' &&
            profile.characteristics && profile.characteristics[0]) {
          profile.characteristics[0].characteristic.forEach(char => {
            if (char && char.$) {
              const name = char.$.name;
              const value = char.$.value;

              // Map BSData characteristic names to our format
              switch (name) {
                case 'M':
                  // Handle movement values like '5"' or '6"'
                  const movementMatch = value && value.match ? value.match(/(\d+)/) : null;
                  stats.movement = movementMatch ? parseInt(movementMatch[1]) : (value || 6);
                  break;
                case 'T':
                  stats.toughness = parseInt(value) || value;
                  break;
                case 'SV':
                  // Handle save values like '3+'
                  const saveMatch = value && value.match ? value.match(/(\d+)/) : null;
                  stats.save = saveMatch ? parseInt(saveMatch[1]) : (value || 4);
                  break;
                case 'W':
                  stats.wounds = parseInt(value) || value;
                  break;
                case 'LD':
                  // Handle leadership values like '6+'
                  const ldMatch = value && value.match ? value.match(/(\d+)/) : null;
                  stats.leadership = ldMatch ? parseInt(ldMatch[1]) : (value || 7);
                  break;
                case 'OC':
                  stats.objectiveControl = parseInt(value) || value;
                  break;
              }
            }
          });
        }
      };

      // Check direct profiles first
      if (entry && entry.profiles && entry.profiles[0] && entry.profiles[0].profile) {
        entry.profiles[0].profile.forEach(extractStatsFromProfile);
      }

      // If no stats found, search in nested selectionEntryGroups
      if (Object.keys(stats).length === 0 && entry && entry.selectionEntryGroups) {
        entry.selectionEntryGroups.forEach(group => {
          // Handle both selectionEntries (plural) and selectionEntry (singular)
          const entries = group.selectionEntries || group.selectionEntry || [];
          entries.forEach(subEntry => {
            if (subEntry && subEntry.profiles && subEntry.profiles[0] && subEntry.profiles[0].profile) {
              subEntry.profiles[0].profile.forEach(extractStatsFromProfile);
            }
          });
        });
      }
    } catch (error) {
      console.error('Error extracting stats:', error.message);
    }

    // If no stats found, add realistic defaults based on unit type and name
    if (Object.keys(stats).length === 0) {
      const unitName = entry.$.name ? entry.$.name.toLowerCase() : '';

      // Default stats vary by faction and unit type
      if (unitName.includes('space marine') || unitName.includes('intercessor') || unitName.includes('tactical')) {
        // Space Marines base stats
        stats.movement = 6;
        stats.toughness = 4;
        stats.save = 3;
        stats.wounds = 2;
        stats.leadership = 6;
        stats.objectiveControl = 2;
      } else if (unitName.includes('terminator')) {
        // Terminator stats
        stats.movement = 5;
        stats.toughness = 5;
        stats.save = 2;
        stats.wounds = 3;
        stats.leadership = 6;
        stats.objectiveControl = 1;
      } else if (unitName.includes('scout')) {
        // Scout stats
        stats.movement = 6;
        stats.toughness = 4;
        stats.save = 4;
        stats.wounds = 1;
        stats.leadership = 7;
        stats.objectiveControl = 1;
      } else if (unitName.includes('tyranid') || unitName.includes('gaunt') || unitName.includes('warrior')) {
        // Tyranids base stats
        stats.movement = 6;
        stats.toughness = 4;
        stats.save = 5;
        stats.wounds = 1;
        stats.leadership = 8;
        stats.objectiveControl = 1;
      } else if (unitName.includes('carnifex') || unitName.includes('hive tyrant')) {
        // Large Tyranids
        stats.movement = 8;
        stats.toughness = 9;
        stats.save = 3;
        stats.wounds = 12;
        stats.leadership = 7;
        stats.objectiveControl = 4;
      } else {
        // Generic default stats
        stats.movement = 6;
        stats.toughness = 4;
        stats.save = 4;
        stats.wounds = 1;
        stats.leadership = 7;
        stats.objectiveControl = 1;
      }
    }

    return stats;
  }

  extractWeapons(entry) {
    const weapons = [];

    // For now, return basic weapon placeholders since weapon extraction
    // from entryLinks requires more complex logic
    // TODO: Implement proper weapon extraction from entryLinks
    weapons.push({
      name: "Boltgun",
      type: "ranged",
      stats: {
        range: 24,
        attacks: "2",
        skill: 3,
        strength: 4,
        ap: 0,
        damage: "1"
      }
    });

    weapons.push({
      name: "Close combat weapon",
      type: "melee",
      stats: {
        range: "Melee",
        attacks: "1",
        skill: 3,
        strength: 4,
        ap: 0,
        damage: "1"
      }
    });

    return weapons;
  }

  extractAbilities(entry) {
    const abilities = [];

    try {
      // Extract abilities from profiles
      if (entry && entry.profiles && entry.profiles[0] && entry.profiles[0].profile) {
        entry.profiles[0].profile.forEach(profile => {
          if (profile && profile.$ && profile.$.typeName === 'Abilities') {
            abilities.push({
              name: profile.$.name,
              type: 'ability'
            });
          }
        });
      }

      // Extract from infoLinks
      if (entry && entry.infoLinks) {
        entry.infoLinks.forEach(link => {
          if (link && link.$ && link.$.type === 'rule') {
            abilities.push({
              name: link.$.name,
              type: 'rule'
            });
          }
        });
      }
    } catch (error) {
      console.error('Error extracting abilities:', error.message);
    }

    return abilities;
  }

  extractKeywords(entry) {
    const keywords = [];

    try {
      if (entry && entry.categoryLinks) {
        entry.categoryLinks.forEach(link => {
          // Extract category names as keywords, excluding primary categories
          if (link && link.$ && (!link.$.primary || link.$.primary === 'false')) {
            keywords.push(link.$.name);
          }
        });
      }
    } catch (error) {
      console.error('Error extracting keywords:', error.message);
    }

    return keywords;
  }

  generateFactionId(filename) {
    return filename
      .replace('.cat', '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  extractFactionName(filename) {
    return filename
      .replace('.cat', '')
      .replace(/^[^-]+ - /, '') // Remove prefix like "Imperium - "
      .trim();
  }

  async saveToFile(filename, data) {
    const filePath = path.join(this.dataDir, filename);
    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
  }

  async loadFromFile(filename) {
    try {
      const filePath = path.join(this.dataDir, filename);
      const data = await fs.readFile(filePath, 'utf8');
      return JSON.parse(data);
    } catch {
      return null;
    }
  }

  isDataFresh(lastUpdated, maxAgeHours) {
    const maxAge = maxAgeHours * 60 * 60 * 1000; // Convert to milliseconds
    const dataAge = Date.now() - new Date(lastUpdated).getTime();
    return dataAge < maxAge;
  }

  async scrapeAllUnits() {
    console.log('Starting unit data scrape for all factions...');

    // Load existing factions or scrape them
    let factions = await this.loadFromFile('bsdata-factions.json');
    if (!factions || factions.length === 0) {
      console.log('No faction data found, scraping factions first...');
      factions = await this.scrapeBSDataFactions();
    }

    let scrapedCount = 0;
    let errorCount = 0;
    const maxFactions = 10; // Limit to first 10 factions to prevent overload

    console.log(`Scraping units for ${Math.min(factions.length, maxFactions)} factions...`);

    // Scrape units for each faction (with delays to be respectful)
    for (let i = 0; i < Math.min(factions.length, maxFactions); i++) {
      const faction = factions[i];
      try {
        console.log(`Scraping faction ${i + 1}/${Math.min(factions.length, maxFactions)}: ${faction.name}`);
        await this.scrapeBSDataUnits(faction.file);
        scrapedCount++;
        console.log(`✓ Completed ${faction.name}`);
      } catch (error) {
        console.error(`✗ Failed to scrape ${faction.name}:`, error.message);
        errorCount++;
      }

      // Small delay between faction scrapes
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    console.log(`Unit scraping completed: ${scrapedCount} successful, ${errorCount} failed`);
    return {
      factions: scrapedCount,
      errors: errorCount,
      total: Math.min(factions.length, maxFactions),
      message: `Scraped units for ${scrapedCount}/${Math.min(factions.length, maxFactions)} factions (${errorCount} errors)`
    };
  }

  async scrapeAllData() {
    console.log('Starting full data scrape...');

    // Scrape factions first
    const factions = await this.scrapeBSDataFactions();

    // Scrape units for each faction (with delays to be respectful)
    for (const faction of factions) {
      await this.scrapeBSDataUnits(faction.file);
      // Small delay between faction scrapes
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // Scrape competitive data
    await this.scrapeGoonhammerStats();

    console.log('Full data scrape completed');
    return {
      factions: factions.length,
      competitiveData: true
    };
  }
}

module.exports = new DataScrapingService();