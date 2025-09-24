# MathHammer API Documentation

## Base URL
```
http://localhost:3001/api
```

## Authentication
Currently no authentication required for this prototype.

## API Endpoints

### Health Check
**GET** `/health`
- **Description**: Check if the API is running
- **Response**: `{ "status": "OK", "message": "MathHammer API is running" }`

---

### Units API

#### Get All Factions
**GET** `/units/factions`
- **Description**: Retrieve all available Warhammer 40K factions
- **Response**:
```json
[
  {
    "id": "space-marines",
    "name": "Space Marines",
    "file": "Imperium - Space Marines.cat"
  },
  {
    "id": "chaos-space-marines",
    "name": "Chaos Space Marines",
    "file": "Chaos - Chaos Space Marines.cat"
  }
]
```

#### Get Units by Faction
**GET** `/units/{factionId}`
- **Description**: Get all units for a specific faction
- **Parameters**:
  - `factionId` (string): Faction identifier (e.g., "space-marines")
- **Response**:
```json
[
  {
    "id": "tactical-squad",
    "name": "Tactical Squad",
    "points": 90,
    "wounds": 10,
    "toughness": 4,
    "type": "unit",
    "stats": {
      "move": "6\"",
      "ws": "3+",
      "bs": "3+",
      "s": "4",
      "t": "4",
      "w": "2",
      "a": "2",
      "ld": "6+",
      "sv": "3+"
    }
  }
]
```

#### Get Specific Unit
**GET** `/units/{factionId}/{unitId}`
- **Description**: Get detailed information for a specific unit
- **Parameters**:
  - `factionId` (string): Faction identifier
  - `unitId` (string): Unit identifier
- **Response**: Single unit object (same structure as above)

---

### Analysis API

#### Analyze Army List
**POST** `/analysis/army-list`
- **Description**: Analyze an army list for efficiency and competitive viability
- **Body**:
```json
{
  "armyList": [
    {
      "faction": "space-marines",
      "unitId": "tactical-squad",
      "quantity": 2
    },
    {
      "faction": "space-marines",
      "unitId": "captain",
      "quantity": 1
    }
  ]
}
```
- **Response**:
```json
{
  "totalPoints": 260,
  "units": [
    {
      "id": "tactical-squad",
      "name": "Tactical Squad",
      "points": 90,
      "quantity": 2,
      "efficiency": {
        "pointsPerWound": 9.0,
        "totalEfficiency": "44.44",
        "competitiveRating": {
          "winRate": 0.52,
          "usage": 0.78,
          "tier": "B+"
        }
      }
    }
  ],
  "efficiency": {
    "overall": "42.50",
    "categories": {}
  },
  "recommendations": [
    {
      "type": "efficiency",
      "message": "Consider replacing low-efficiency units: Unit Name",
      "priority": "medium"
    }
  ]
}
```

#### Get Unit Efficiency
**GET** `/analysis/unit-efficiency/{factionId}/{unitId}`
- **Description**: Get detailed efficiency metrics for a specific unit
- **Parameters**:
  - `factionId` (string): Faction identifier
  - `unitId` (string): Unit identifier
- **Response**:
```json
{
  "unit": {
    "id": "tactical-squad",
    "name": "Tactical Squad",
    "points": 90,
    "wounds": 10,
    "toughness": 4
  },
  "metrics": {
    "pointsPerWound": 9.0,
    "totalEfficiency": "44.44",
    "competitiveRating": {
      "winRate": 0.52,
      "usage": 0.78,
      "tier": "B+"
    }
  }
}
```

#### Get Meta Comparison
**GET** `/analysis/meta-comparison/{factionId}`
- **Description**: Get current meta performance data for a faction
- **Parameters**:
  - `factionId` (string): Faction identifier
- **Response**:
```json
{
  "faction": "space-marines",
  "currentMeta": {
    "winRate": 0.52,
    "popularity": 0.15,
    "avgPlacement": 4.2
  },
  "trending": {
    "winRateChange": "+2.3%",
    "popularityChange": "-1.1%"
  },
  "topUnits": [
    {
      "name": "Captain",
      "usage": 0.89,
      "winRate": 0.61
    }
  ]
}
```

---

## Data Types

### Unit Object
```typescript
interface Unit {
  id: string;           // Unique unit identifier
  name: string;         // Display name
  points: number;       // Point cost
  wounds?: number;      // Wound characteristic
  toughness?: number;   // Toughness characteristic
  type: string;         // Unit type ("unit", "character", etc.)
  stats?: object;       // Full stat profile
}
```

### Efficiency Metrics
```typescript
interface EfficiencyMetrics {
  pointsPerWound: number;       // Points divided by wounds
  totalEfficiency: string;      // Overall efficiency score
  competitiveRating: {
    winRate: number;            // Win rate in competitive play (0-1)
    usage: number;              // Usage rate in tournaments (0-1)
    tier: string;               // Competitive tier (S, A, B+, B, C+, C, D)
  };
}
```

---

## Error Responses

### 400 Bad Request
```json
{
  "error": "Invalid army list format"
}
```

### 404 Not Found
```json
{
  "error": "Unit not found"
}
```

### 500 Internal Server Error
```json
{
  "error": "Failed to fetch unit details"
}
```

---

## Integration Notes for Webflow

### CORS Configuration
The API includes CORS headers to allow cross-origin requests from Webflow sites.

### Usage in Webflow
1. Use Webflow's custom code functionality to make API calls
2. Example JavaScript for fetching factions:
```javascript
fetch('http://localhost:3001/api/units/factions')
  .then(response => response.json())
  .then(factions => {
    // Populate dropdown or list elements
    console.log(factions);
  });
```

### Rate Limiting
Currently no rate limiting implemented - suitable for development/testing.

### Data Caching
BSData responses are cached for improved performance. Cache can be cleared by restarting the server.

### Future Enhancements
- Authentication/API keys
- Rate limiting
- Real-time competitive data integration
- Advanced filtering and search
- Army list validation against current rules