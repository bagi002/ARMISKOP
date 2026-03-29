import cors from 'cors';
import express from 'express';
import simulationRoutes from './routes/simulationRoutes.js';

const app = express();

const allowedStaticOrigins = new Set(['http://localhost:5173', 'http://127.0.0.1:5173']);
const lanOriginPattern =
  /^http:\/\/(localhost|127\.0\.0\.1|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2})(:\d+)?$/;

const environmentOrigins = (process.env.FRONTEND_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

for (const origin of environmentOrigins) {
  allowedStaticOrigins.add(origin);
}

function isAllowedOrigin(origin) {
  if (!origin) {
    return true;
  }

  return allowedStaticOrigins.has(origin) || lanOriginPattern.test(origin);
}

const corsOptions = {
  origin(origin, callback) {
    callback(null, isAllowedOrigin(origin));
  },
  credentials: false
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json());

app.get('/api/health', (_request, response) => {
  response.status(200).json({
    status: 'ok',
    service: 'armiskop-backend'
  });
});

app.use('/api/simulations', simulationRoutes);

app.use((error, _request, response, _next) => {
  response.status(500).json({
    message: error.message ?? 'Neocekivana greska servera.'
  });
});

export default app;
