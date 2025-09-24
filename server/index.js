const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const unitRoutes = require('./routes/units');
const analysisRoutes = require('./routes/analysis');
const scrapingRoutes = require('./routes/scraping');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json());

app.use('/api/units', unitRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/scraping', scrapingRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'MathHammer API is running' });
});

app.listen(PORT, () => {
  console.log(`MathHammer API server running on port ${PORT}`);
});