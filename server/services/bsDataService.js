const fs = require('fs').promises;
const path = require('path');

class BSDataService {
  constructor() {
    this.dataDir = path.join(__dirname, '../data');
    this.cache = new Map();
  }

  async getFactions() {
    if (this.cache.has('factions')) {
      return this.cache.get('factions');
    }

    try {
      // Read scraped faction data
      const filePath = path.join(this.dataDir, 'bsdata-factions.json');
      const data = await fs.readFile(filePath, 'utf8');
      const allFactions = JSON.parse(data);

      // Prioritize Space Marines and other main factions
      const spaceMarines = allFactions.find(f => f.id === 'imperium-space-marines');
      const otherFactions = allFactions.filter(f => f.id !== 'imperium-space-marines').slice(0, 14);

      const prioritizedList = spaceMarines ? [spaceMarines, ...otherFactions] : otherFactions.slice(0, 15);

      const factions = prioritizedList.map(faction => ({
        id: faction.id,
        name: faction.name,
        file: faction.file
      }));

      this.cache.set('factions', factions);
      return factions;
    } catch (error) {
      console.error('Failed to load factions:', error.message);

      // Fallback to hardcoded list
      const factions = [
        { id: 'imperium-space-marines', name: 'Space Marines', file: 'Imperium - Space Marines.cat' }
      ];

      return factions;
    }
  }

  async fetchCatalogData(factionFile) {
    const cacheKey = `catalog_${factionFile}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    try {
      const url = `${this.baseUrl}/${encodeURIComponent(factionFile)}`;
      const response = await axios.get(url);
      const parsed = await this.parser.parseStringPromise(response.data);

      this.cache.set(cacheKey, parsed);
      return parsed;
    } catch (error) {
      console.error(`Failed to fetch catalog for ${factionFile}:`, error.message);
      throw new Error(`Unable to fetch faction data for ${factionFile}`);
    }
  }

  async getUnitsForFaction(factionId) {
    try {
      // Read scraped unit data
      const filename = `units-${factionId}.json`;
      const filePath = path.join(this.dataDir, filename);
      const data = await fs.readFile(filePath, 'utf8');
      const unitData = JSON.parse(data);

      return unitData.units || [];
    } catch (error) {
      console.error(`Failed to load units for ${factionId}:`, error.message);

      // Return mock data if scraped data doesn't exist
      return this.getMockUnits(factionId);
    }
  }

  parseUnitsFromCatalog(catalogData) {
    const units = [];

    // Extract units from catalog structure
    if (catalogData.catalogue && catalogData.catalogue.sharedSelectionEntries) {
      const entries = catalogData.catalogue.sharedSelectionEntries[0].selectionEntry || [];

      entries.forEach(entry => {
        if (entry.$.type === 'unit') {
          const unit = {
            id: entry.$.id,
            name: entry.$.name,
            points: this.extractPoints(entry),
            type: 'unit',
            stats: this.extractStats(entry),
            weapons: this.extractWeapons(entry),
            abilities: this.extractAbilities(entry),
            keywords: this.extractKeywords(entry),
            wargear: this.extractWargear(entry)
          };
          units.push(unit);
        }
      });
    }

    return units;
  }

  extractPoints(entry) {
    // Look for cost entries with points
    if (entry.costs && entry.costs[0] && entry.costs[0].cost) {
      const pointsCost = entry.costs[0].cost.find(cost =>
        cost.$.name === 'pts' || cost.$.typeId === 'points'
      );
      return pointsCost ? parseInt(pointsCost.$.value) : 0;
    }
    return 0;
  }

  extractStats(entry) {
    const stats = {};

    if (entry.profiles && entry.profiles[0] && entry.profiles[0].profile) {
      entry.profiles[0].profile.forEach(profile => {
        if (profile.$.typeName === 'Unit' && profile.characteristics && profile.characteristics[0]) {
          profile.characteristics[0].characteristic.forEach(char => {
            const name = char.$.name.toLowerCase();
            const value = char.$.value;

            // Convert numeric stats and handle special cases
            switch (name) {
              case 'movement':
              case 'm':
                stats.movement = this.parseMovement(value);
                break;
              case 'toughness':
              case 't':
                stats.toughness = parseInt(value) || value;
                break;
              case 'armour save':
              case 'save':
              case 'sv':
                stats.save = this.parseSave(value);
                break;
              case 'wounds':
              case 'w':
                stats.wounds = parseInt(value) || value;
                break;
              case 'leadership':
              case 'ld':
                stats.leadership = parseInt(value) || value;
                break;
              case 'objective control':
              case 'oc':
                stats.objectiveControl = parseInt(value) || value;
                break;
              case 'invulnerable save':
              case 'invuln':
                stats.invulnerableSave = this.parseSave(value);
                break;
              default:
                stats[name] = value;
            }
          });
        }
      });
    }

    return stats;
  }

  parseMovement(value) {
    // Handle movement like "6\"" or "12\""
    const match = value.match(/(\d+)/);
    return match ? parseInt(match[1]) : value;
  }

  parseSave(value) {
    // Handle saves like "3+" or "4++"
    const match = value.match(/(\d+)\+/);
    return match ? parseInt(match[1]) : value;
  }

  extractWeapons(entry) {
    const weapons = [];

    // Check for weapon profiles in the unit
    if (entry.profiles && entry.profiles[0] && entry.profiles[0].profile) {
      entry.profiles[0].profile.forEach(profile => {
        if (profile.$.typeName === 'Ranged Weapons' || profile.$.typeName === 'Melee Weapons') {
          const weapon = {
            name: profile.$.name,
            type: profile.$.typeName === 'Ranged Weapons' ? 'ranged' : 'melee',
            stats: {}
          };

          if (profile.characteristics && profile.characteristics[0]) {
            profile.characteristics[0].characteristic.forEach(char => {
              const name = char.$.name.toLowerCase();
              const value = char.$.value;

              switch (name) {
                case 'range':
                  weapon.stats.range = this.parseRange(value);
                  break;
                case 'attacks':
                case 'a':
                  weapon.stats.attacks = value;
                  break;
                case 'ballistic skill':
                case 'weapon skill':
                case 'bs':
                case 'ws':
                  weapon.stats.skill = this.parseSave(value);
                  break;
                case 'strength':
                case 's':
                  weapon.stats.strength = parseInt(value) || value;
                  break;
                case 'armour penetration':
                case 'ap':
                  weapon.stats.ap = parseInt(value) || value;
                  break;
                case 'damage':
                case 'd':
                  weapon.stats.damage = value;
                  break;
                default:
                  weapon.stats[name] = value;
              }
            });
          }

          weapons.push(weapon);
        }
      });
    }

    // Check for weapon selection entries
    if (entry.selectionEntryGroups) {
      entry.selectionEntryGroups.forEach(group => {
        if (group.selectionEntry) {
          group.selectionEntry.forEach(weapon => {
            if (weapon.profiles && weapon.profiles[0] && weapon.profiles[0].profile) {
              weapon.profiles[0].profile.forEach(profile => {
                if (profile.$.typeName === 'Ranged Weapons' || profile.$.typeName === 'Melee Weapons') {
                  weapons.push({
                    name: profile.$.name,
                    type: profile.$.typeName === 'Ranged Weapons' ? 'ranged' : 'melee',
                    stats: this.extractWeaponStats(profile)
                  });
                }
              });
            }
          });
        }
      });
    }

    return weapons;
  }

  parseRange(value) {
    if (value === 'Melee') return 'Melee';
    const match = value.match(/(\d+)/);
    return match ? parseInt(match[1]) : value;
  }

  extractWeaponStats(profile) {
    const stats = {};
    if (profile.characteristics && profile.characteristics[0]) {
      profile.characteristics[0].characteristic.forEach(char => {
        const name = char.$.name.toLowerCase();
        stats[name] = char.$.value;
      });
    }
    return stats;
  }

  extractAbilities(entry) {
    const abilities = [];

    // Extract abilities from rules/infoLinks
    if (entry.infoLinks) {
      entry.infoLinks.forEach(link => {
        if (link.$.type === 'rule') {
          abilities.push({
            name: link.$.name,
            id: link.$.targetId,
            type: 'rule'
          });
        }
      });
    }

    // Extract abilities from profiles
    if (entry.profiles && entry.profiles[0] && entry.profiles[0].profile) {
      entry.profiles[0].profile.forEach(profile => {
        if (profile.$.typeName === 'Abilities') {
          abilities.push({
            name: profile.$.name,
            type: 'ability',
            description: this.extractAbilityDescription(profile)
          });
        }
      });
    }

    return abilities;
  }

  extractAbilityDescription(profile) {
    if (profile.characteristics && profile.characteristics[0]) {
      const desc = profile.characteristics[0].characteristic.find(char =>
        char.$.name.toLowerCase() === 'description'
      );
      return desc ? desc.$.value : '';
    }
    return '';
  }

  extractKeywords(entry) {
    const keywords = [];

    if (entry.categoryLinks) {
      entry.categoryLinks.forEach(link => {
        if (link.$.name && !link.$.name.includes('Configuration')) {
          keywords.push(link.$.name);
        }
      });
    }

    return keywords;
  }

  extractWargear(entry) {
    const wargear = [];

    if (entry.selectionEntryGroups) {
      entry.selectionEntryGroups.forEach(group => {
        if (group.$.name && group.$.name.toLowerCase().includes('wargear')) {
          if (group.selectionEntry) {
            group.selectionEntry.forEach(gear => {
              wargear.push({
                name: gear.$.name,
                type: gear.$.type || 'wargear'
              });
            });
          }
        }
      });
    }

    return wargear;
  }

  getMockUnits(factionId) {
    // Enhanced mock data showing full unit structure
    const mockUnits = {
      'space-marines': [
        {
          id: 'tactical-squad',
          name: 'Tactical Squad',
          points: 90,
          type: 'unit',
          stats: {
            movement: 6,
            toughness: 4,
            save: 3,
            wounds: 10,
            leadership: 6,
            objectiveControl: 2
          },
          weapons: [
            {
              name: 'Boltgun',
              type: 'ranged',
              stats: { range: 24, attacks: '2', skill: 3, strength: 4, ap: 0, damage: '1' }
            },
            {
              name: 'Close combat weapon',
              type: 'melee',
              stats: { range: 'Melee', attacks: '1', skill: 3, strength: 4, ap: 0, damage: '1' }
            }
          ],
          abilities: [
            { name: 'Oath of Moment', type: 'ability' },
            { name: 'And They Shall Know No Fear', type: 'rule' }
          ],
          keywords: ['Infantry', 'Battleline', 'Grenades', 'Imperium', 'Tacticus'],
          wargear: []
        },
        {
          id: 'captain',
          name: 'Captain',
          points: 80,
          type: 'unit',
          stats: {
            movement: 6,
            toughness: 4,
            save: 3,
            wounds: 5,
            leadership: 6,
            objectiveControl: 1,
            invulnerableSave: 4
          },
          weapons: [
            {
              name: 'Master-crafted boltgun',
              type: 'ranged',
              stats: { range: 24, attacks: '2', skill: 2, strength: 4, ap: 0, damage: '2' }
            },
            {
              name: 'Master-crafted power weapon',
              type: 'melee',
              stats: { range: 'Melee', attacks: '5', skill: 2, strength: 5, ap: 2, damage: '2' }
            }
          ],
          abilities: [
            { name: 'Rites of Battle', type: 'ability' },
            { name: 'Oath of Moment', type: 'ability' }
          ],
          keywords: ['Infantry', 'Character', 'Grenades', 'Imperium', 'Tacticus', 'Captain'],
          wargear: []
        }
      ],
      'chaos-space-marines': [
        {
          id: 'chaos-marines',
          name: 'Chaos Space Marines',
          points: 95,
          type: 'unit',
          stats: {
            movement: 6,
            toughness: 4,
            save: 3,
            wounds: 10,
            leadership: 6,
            objectiveControl: 2
          },
          weapons: [
            {
              name: 'Boltgun',
              type: 'ranged',
              stats: { range: 24, attacks: '2', skill: 3, strength: 4, ap: 0, damage: '1' }
            }
          ],
          abilities: [
            { name: 'Dark Pacts', type: 'ability' }
          ],
          keywords: ['Infantry', 'Battleline', 'Chaos', 'Heretic Astartes'],
          wargear: []
        }
      ]
    };

    return mockUnits[factionId] || [];
  }

  async getUnit(factionId, unitId) {
    const units = await this.getUnitsForFaction(factionId);
    return units.find(unit => unit.id === unitId);
  }
}

module.exports = new BSDataService();