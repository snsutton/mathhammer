const fs = require('fs');
const path = require('path');
const dataScrapingService = require('./server/services/dataScrapingService');

async function testParsing() {
    try {
        console.log('Testing BSData XML parsing...');

        // Read the sample file
        const xmlPath = path.join(__dirname, 'server/data/sample-space-marines.cat');
        const xmlData = fs.readFileSync(xmlPath, 'utf8');

        console.log('XML file size:', xmlData.length, 'characters');

        // Test basic XML parsing first
        const xml2js = require('xml2js');
        const parser = new xml2js.Parser();

        console.log('Testing basic XML structure...');
        const parsed = await parser.parseStringPromise(xmlData);

        console.log('Has catalogue:', !!parsed.catalogue);
        console.log('Has sharedSelectionEntries:', !!parsed.catalogue?.sharedSelectionEntries);

        if (parsed.catalogue?.sharedSelectionEntries) {
            const entries = parsed.catalogue.sharedSelectionEntries[0].selectionEntry || [];
            console.log('Total entries:', entries.length);

            // Look for unit entries specifically
            const unitEntries = entries.filter(entry => entry.$?.type === 'unit');
            console.log('Unit entries found:', unitEntries.length);

            unitEntries.slice(0, 3).forEach((entry, i) => {
                console.log(`Unit ${i}:`, {
                    id: entry.$.id,
                    name: entry.$.name,
                    type: entry.$.type
                });
            });

            // Look at first few entries of any type
            for (let i = 0; i < Math.min(5, entries.length); i++) {
                const entry = entries[i];
                console.log(`Entry ${i}:`, {
                    hasAttributes: !!entry.$,
                    type: entry.$?.type,
                    name: entry.$?.name
                });
            }
        }

        // Debug first unit structure
        if (parsed.catalogue?.sharedSelectionEntries) {
            const entries = parsed.catalogue.sharedSelectionEntries[0].selectionEntry || [];
            const firstUnit = entries.find(e => e.$?.type === 'unit');
            if (firstUnit) {
                console.log('First unit has selectionEntryGroups:', !!firstUnit.selectionEntryGroups);
                if (firstUnit.selectionEntryGroups) {
                    console.log('Number of groups:', firstUnit.selectionEntryGroups.length);
                    firstUnit.selectionEntryGroups.forEach((group, i) => {
                        console.log(`Group ${i} has selectionEntries:`, !!group.selectionEntries);
                        console.log(`Group ${i} has selectionEntry:`, !!group.selectionEntry);
                        console.log(`Group ${i} properties:`, Object.keys(group));
                        if (group.selectionEntry) {
                            console.log(`Group ${i} selectionEntry length:`, group.selectionEntry.length);
                        }
                    });
                }
            }
        }

        // Parse it
        const units = await dataScrapingService.parseBSDataXML(xmlData);

        console.log('Parsed units count:', units.length);

        if (units.length > 0) {
            console.log('First unit:', JSON.stringify(units[0], null, 2));
        }

        // Look for specific patterns in the XML
        const unitMatches = xmlData.match(/type="unit"/g);
        console.log('Found "type=unit" patterns:', unitMatches ? unitMatches.length : 0);

        const sharedEntriesMatch = xmlData.match(/<sharedSelectionEntries>/);
        console.log('Found sharedSelectionEntries:', !!sharedEntriesMatch);

    } catch (error) {
        console.error('Test failed:', error);
    }
}

testParsing();