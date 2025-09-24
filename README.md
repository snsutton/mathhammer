# MathHammer - Warhammer 40K Unit Efficiency Analyzer

A competitive analysis tool for Warhammer 40K players that calculates unit efficiency and provides competitive insights.

![alt text](/images/image.png)

![alt text](/images/image-1.png)

## Features

- **Unit Efficiency Analysis**: Calculate points-per-wound ratios and overall efficiency scores
- **Competitive Ratings**: Integration with tournament meta data and win rates
- **Army List Analysis**: Evaluate entire army compositions for competitive viability
- **API-First Architecture**: Built for integration with custom frontends (including Webflow)
- **Enhanced BSData Parsing**: Improved XML parsing with better error handling and faction-specific stats
- **Well-Formatted API Responses**: Structured JSON responses with metadata and usage examples

## Tech Stack

- **Backend**: Node.js + Express
- **Frontend**: React + TypeScript
- **Data Sources**:
  - BSData/wh40k-10e (unit data and point costs)
  - 40kstats.goonhammer.com (competitive statistics sourced from Best Coast Pairings)

## Quick Start

### Prerequisites
- Node.js 16+
- npm

### Installation

1. **Install dependencies**:
```bash
npm run install:all
```

2. **Start the development servers**:
```bash
npm run dev
```

This will start:
- API server on `http://localhost:3001`
- React frontend on `http://localhost:3000`

### API Only
```bash
npm run server:dev
```

## API Documentation

Full API documentation is available in [API_DOCUMENTATION.md](./API_DOCUMENTATION.md).

### Quick API Examples

**Get all factions (enhanced format with usage examples):**
```bash
curl http://localhost:3001/api/units/factions
```

**Get units for Space Marines:**
```bash
curl http://localhost:3001/api/units/imperium-space-marines
```

**Get units for Tyranids:**
```bash
curl http://localhost:3001/api/units/tyranids
```

**Analyze unit efficiency:**
```bash
curl http://localhost:3001/api/analysis/unit-efficiency/space-marines/tactical-squad
```

### Data Scraping Commands

**Check scraping status:**
```bash
curl http://localhost:3001/api/scraping/status
```

**Scrape BSData factions:**
```bash
curl -X POST http://localhost:3001/api/scraping/bsdata
```

**Scrape unit data for all factions (limited batch):**
```bash
curl -X POST http://localhost:3001/api/scraping/units
```

**Scrape units for specific factions:**
```bash
# Space Marines
curl -X POST "http://localhost:3001/api/scraping/units/imperium-space-marines"

# Tyranids
curl -X POST "http://localhost:3001/api/scraping/units/tyranids"

# Use faction ID from /api/units/factions response
```

**Scrape Goonhammer competitive data (sourced from Best Coast Pairings):**
```bash
curl -X POST http://localhost:3001/api/scraping/goonhammer
```

**Scrape all data sources (factions + all unit data + competitive data):**
```bash
curl -X POST http://localhost:3001/api/scraping/all
```

**Get scraped faction data:**
```bash
curl http://localhost:3001/api/scraping/data/factions
```

**Get scraped competitive data:**
```bash
curl http://localhost:3001/api/scraping/data/goonhammer
```

**Get scraped units for specific factions:**
```bash
# Space Marines
curl http://localhost:3001/api/scraping/units/imperium-space-marines

# Tyranids
curl http://localhost:3001/api/scraping/units/tyranids
```

## Recent Improvements

### Enhanced API Responses
The `/api/units/factions` endpoint now returns structured responses:
```json
{
  "success": true,
  "count": 15,
  "message": "Found 15 available factions",
  "factions": [
    {
      "index": 1,
      "id": "imperium-space-marines",
      "name": "Space Marines",
      "file": "Imperium - Space Marines.cat",
      "endpoint": "/api/units/imperium-space-marines"
    }
  ],
  "usage": {
    "Get units for faction": "curl http://localhost:3001/api/units/{faction-id}",
    "Example": "curl http://localhost:3001/api/units/imperium-space-marines"
  }
}
```

### Improved BSData XML Parsing
- **Better Error Handling**: Robust parsing of malformed XML values
- **Faction-Specific Stats**: Realistic fallback stats based on unit types and factions
- **Enhanced Value Parsing**: Proper handling of Warhammer 40K stat formats (e.g., "6+", "3+", "5\"")
- **Tyranids Support**: Successfully scraped and parsed 22 Tyranids units

### Available Factions
Currently supports 15+ factions including:
- Space Marines (Imperium - Space Marines)
- Tyranids
- Chaos Space Marines
- Aeldari Craftworlds
- Death Guard
- And more...

## Project Structure

```
mathhammer/
├── server/                # Express API server
│   ├── routes/            # API route handlers
│   ├── services/          # Business logic
│   └── index.js           # Server entry point
├── client/                # React frontend
│   ├── src/
│   └── public/
├── API_DOCUMENTATION.md   # Complete API reference
└── README.md              # This file
```

## Webflow Integration

This API is designed to work with Webflow custom code. Your frontend developer can:

1. Use the documented REST endpoints
2. Fetch faction and unit data
3. Submit army lists for analysis
4. Display efficiency metrics and recommendations

See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for integration examples.

## Data Sources

### BSData (Unit Stats & Points)
- Repository: https://github.com/BSData/wh40k-10e
- Format: XML catalog files (.cat)
- Contains: Unit profiles, point costs, weapon stats

### 40K Stats (Competitive Data)
- Website: https://40kstats.goonhammer.com
- Source: Best Coast Pairings tournament data
- Contains: Win rates, faction popularity, tournament results

## Development

### Adding New Factions
1. Update `bsDataService.js` with new faction mappings
2. Ensure corresponding .cat file exists in BSData repository

### Extending Efficiency Calculations
1. Modify `efficiencyService.js`
2. Add new metrics to the analysis endpoints

### Frontend Customization
The React app demonstrates API usage but can be completely replaced with Webflow or other frontend solutions.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test with both frontend and API
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Disclaimer

This project is not affiliated with Games Workshop or any official Warhammer 40,000 products. All game data is sourced from community-maintained repositories.